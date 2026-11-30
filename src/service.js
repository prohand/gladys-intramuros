// -----------------------------------------------------------------------------
// IntraMuros service: reads the feeds of the configured town, keeps the last
// snapshot (for the widgets and the scene actions), publishes the device
// states and fires the scene triggers for the items not seen before.
//
// New items are detected against the ids already seen, persisted under /data
// (src/storage.js): the very first read of a town only learns its current
// items, so installing the integration does not fire a trigger per old news.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { isConfigured } from './config.js';
import { town } from './devices/town.js';

const logger = createLogger({ name: 'intramuros' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
// Keys are forever: scenes store them.
export const SCENE_TRIGGERS = {
  NEW_NEWS: 'new_news',
  NEW_ALERT: 'new_alert',
  NEW_EVENT: 'new_event',
};

// Items kept per list in the snapshot: more than any widget shows.
const SNAPSHOT_SIZE = 20;
// Scene events fired per list and per read, at most: a town hall that
// re-publishes its whole feed must not flood the scenes (the core admits 300
// events a minute).
const MAX_EVENTS_PER_READ = 5;
// Ids remembered per list: the feeds return a few dozen items.
const MAX_KNOWN_IDS = 500;
// A failed read is retried after this delay, or the refresh interval when it
// is shorter: an API down must not be hammered every minute.
const RETRY_DELAY_MS = 5 * 60 * 1000;
// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 1800 s interval does not slip to 1860 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

function placeKey(config) {
  return `${config.city_id}:${config.agglo_id ?? ''}`;
}

// The flat `data` of a scene event: primitives only, null when unknown.
function newsData(device, item) {
  return {
    device,
    title: item.title,
    text: item.text,
    published_at: item.publishedAt,
    author: item.author || null,
    channel: item.channel,
    url: item.url,
    is_alert: item.isAlert,
  };
}

function eventData(device, item) {
  return {
    device,
    title: item.title,
    text: item.text,
    start_date: item.startDate,
    end_date: item.endDate,
    address: item.address || null,
    url: item.url,
  };
}

// A fingerprint of what the widgets show: nudge them only when it changes.
function fingerprint(snapshot) {
  return JSON.stringify([
    snapshot.news.map((item) => [item.id, item.title]),
    snapshot.events.map((item) => [item.id, item.title, item.startDate]),
  ]);
}

/**
 * @param {object} deps
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} deps.gladys
 * @param {ReturnType<import('./intramuros.js').createIntraMurosClient>} deps.client
 * @param {{ load(): Promise<object>, save(data: object): Promise<void> }} deps.storage
 * @param {() => object} deps.getConfig the current normalized config
 * @param {() => void} [deps.onSnapshotChanged] called when the widgets content changed
 * @param {() => number} [deps.now]
 * @param {string} [deps.timeZone] time zone of the dates written in the text states
 */
export function createIntraMurosService({
  gladys,
  client,
  storage,
  getConfig,
  onSnapshotChanged = () => {},
  now = Date.now,
  timeZone = 'Europe/Paris',
}) {
  let snapshot = null;
  let lastFingerprint = null;
  let lastSuccessAt;
  let lastFailureAt;
  let connected;
  let inFlight = null;
  let known = null;

  async function loadKnown() {
    if (known === null) {
      known = await storage.load();
    }
    return known;
  }

  async function setConnected(value, message) {
    if (connected === value) {
      return;
    }
    connected = value;
    await gladys.setConnectionStatus(value, message).catch((err) => {
      logger.warn(`Cannot report the connection status: ${err.message}`);
    });
  }

  // Ids not seen before, then remember the current ones. The first read of a
  // town (or of a new town) only learns: no event for the existing items.
  async function takeNewItems(config, list, items) {
    const state = await loadKnown();
    const place = placeKey(config);
    if (state.place !== place) {
      known = { place };
    }
    const seen = known[list];
    const fresh = seen ? items.filter((item) => !seen.includes(item.id)) : [];
    const ids = items.map((item) => item.id);
    known[list] = [...ids, ...(seen ?? []).filter((id) => !ids.includes(id))].slice(
      0,
      MAX_KNOWN_IDS,
    );
    return fresh;
  }

  async function fireEvents(key, items, toData) {
    for (const item of items) {
      try {
        await gladys.publishSceneEvent(key, toData(item));
      } catch (err) {
        logger.error(`Cannot fire ${key} for item ${item.id}`, err);
      }
    }
  }

  async function read({ emitEvents }) {
    const config = getConfig();
    if (!isConfigured(config)) {
      throw new Error('No IntraMuros town configured');
    }
    const place = { cityId: config.city_id, aggloId: config.agglo_id };
    let news;
    let allEvents;
    try {
      [news, allEvents] = await Promise.all([client.getNews(place), client.getEvents(place)]);
    } catch (err) {
      lastFailureAt = now();
      await setConnected(false, {
        en: `IntraMuros unreachable: ${err.message}`,
        fr: `IntraMuros injoignable : ${err.message}`,
        de: `IntraMuros nicht erreichbar: ${err.message}`,
        es: `IntraMuros no disponible: ${err.message}`,
      });
      throw err;
    }
    lastSuccessAt = now();
    lastFailureAt = undefined;
    await setConnected(true);

    const nowIso = new Date(lastSuccessAt).toISOString();
    const upcoming = allEvents.filter(
      (event) => (event.endDate ?? event.startDate ?? '') >= nowIso,
    );
    snapshot = {
      townExternalId: town.deviceExternalId(gladys, config),
      news: news.slice(0, SNAPSHOT_SIZE),
      alerts: news.filter((item) => item.isAlert).slice(0, SNAPSHOT_SIZE),
      events: upcoming.slice(0, SNAPSHOT_SIZE),
      fetchedAt: nowIso,
    };

    // Text states: only the changed ones reach Gladys.
    await gladys.publishChangedStates(town.buildStates(gladys, config, snapshot, { timeZone }));

    let newCount = 0;
    if (emitEvents) {
      const device = snapshot.townExternalId;
      // Oldest first, so the scenes see them in publication order.
      const freshNews = (await takeNewItems(config, 'news', news))
        .slice(0, MAX_EVENTS_PER_READ)
        .reverse();
      const freshEvents = (await takeNewItems(config, 'events', upcoming)).slice(
        0,
        MAX_EVENTS_PER_READ,
      );
      await storage.save(known);
      newCount = freshNews.length + freshEvents.length;
      if (newCount > 0) {
        logger.info(`${freshNews.length} new news, ${freshEvents.length} new events`);
      }
      await fireEvents(SCENE_TRIGGERS.NEW_NEWS, freshNews, (item) => newsData(device, item));
      await fireEvents(
        SCENE_TRIGGERS.NEW_ALERT,
        freshNews.filter((item) => item.isAlert),
        (item) => {
          const { is_alert: _isAlert, author: _author, ...data } = newsData(device, item);
          return data;
        },
      );
      await fireEvents(SCENE_TRIGGERS.NEW_EVENT, freshEvents, (item) => eventData(device, item));
    }

    const print = fingerprint(snapshot);
    if (print !== lastFingerprint) {
      lastFingerprint = print;
      onSnapshotChanged();
    }

    return {
      news_count: snapshot.news.length,
      alert_count: snapshot.alerts.length,
      event_count: snapshot.events.length,
      new_count: newCount,
    };
  }

  return {
    /**
     * Read the feeds now. `emitEvents: false` (the scene action, the widget
     * button) updates the states and the snapshot but leaves the new items
     * to the next scheduled read: an action never fires a scene event, or a
     * scene bound to it would loop through the integration.
     * Concurrent calls share the same read.
     */
    refresh({ emitEvents = true } = {}) {
      if (!inFlight) {
        inFlight = read({ emitEvents }).finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    },

    /** True when the scheduled read is due (refresh interval elapsed). */
    isDue() {
      const config = getConfig();
      const time = now();
      if (lastFailureAt !== undefined) {
        const retry = Math.min(RETRY_DELAY_MS, config.poll_frequency * 1000);
        return time - lastFailureAt >= retry - POLL_TOLERANCE_MS;
      }
      return (
        lastSuccessAt === undefined ||
        time - lastSuccessAt >= config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      );
    },

    /** Re-send the states of the last snapshot (a device just created). */
    async republishStates() {
      const config = getConfig();
      if (snapshot && isConfigured(config)) {
        await gladys.publishChangedStates(town.buildStates(gladys, config, snapshot, { timeZone }));
      }
    },

    /** Forget the snapshot (the town changed): the next read starts over. */
    reset() {
      snapshot = null;
      lastFingerprint = null;
      lastSuccessAt = undefined;
      lastFailureAt = undefined;
      connected = undefined;
    },

    /** Last snapshot, or null before the first successful read. */
    get snapshot() {
      return snapshot;
    },
  };
}
