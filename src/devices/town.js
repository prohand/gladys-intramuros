// -----------------------------------------------------------------------------
// Device type: TOWN
//
// One device per configured town, carrying the essentials of its IntraMuros
// feeds as read-only text features: the latest news, the latest alert and the
// next event of the agenda. Text states are what a dashboard "device" card and
// a scene "send a message" action can show.
//
// The events themselves ("a new alert was published") are scene triggers,
// fired by the service (src/service.js): a state says what IS, an event what
// HAPPENED.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { townLabel } from '../config.js';
import { dateFormatter } from '../dateFormatter.js';

const DEVICE_TYPE = 'town';

// Feature keys: part of the external ids, so they are forever.
export const FEATURE = {
  LAST_NEWS: 'last-news',
  LAST_ALERT: 'last-alert',
  NEXT_EVENT: 'next-event',
};

// Shown when a feed is empty, so the text feature never stays stale.
const NONE = '—';

// The IntraMuros town id is the platform id: stable, unique, never a label.
function ids(gladys, config) {
  return gladys.externalIds(DEVICE_TYPE, `city-${config.city_id}`);
}

function textFeature(name, externalId) {
  return {
    name,
    external_id: externalId,
    category: DEVICE_FEATURE_CATEGORIES.TEXT,
    type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
    // A text has no range: 0/0, but the columns are NOT NULL in Gladys.
    min: 0,
    max: 0,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

// "1 déc. 18:30 — Concert de Noël": the date first, a text state has no other
// place to carry it.
function formatEvent(event, timeZone) {
  if (!event) {
    return NONE;
  }
  if (!event.startDate) {
    return event.title;
  }
  const when = dateFormatter('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(event.startDate));
  return `${when} — ${event.title}`;
}

export const town = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys, config) {
    return ids(gladys, config).device;
  },

  buildDevice(gladys, config) {
    const { device, feature } = ids(gladys, config);
    return {
      name: townLabel(config),
      external_id: device,
      // Gladys polls at most once a minute (DEVICE_POLL_FREQUENCIES); the
      // user's refresh interval is applied by createPoller (./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        textFeature('Latest news', feature(FEATURE.LAST_NEWS)),
        textFeature('Latest alert', feature(FEATURE.LAST_ALERT)),
        textFeature('Next event', feature(FEATURE.NEXT_EVENT)),
      ],
    };
  },

  /**
   * The text states of a feeds snapshot (see src/service.js), in the
   * publishStates format.
   */
  buildStates(gladys, config, snapshot, { timeZone } = {}) {
    const { feature } = ids(gladys, config);
    return [
      {
        device_feature_external_id: feature(FEATURE.LAST_NEWS),
        text: snapshot.news[0]?.title ?? NONE,
      },
      {
        device_feature_external_id: feature(FEATURE.LAST_ALERT),
        text: snapshot.alerts[0]?.title ?? NONE,
      },
      {
        device_feature_external_id: feature(FEATURE.NEXT_EVENT),
        text: formatEvent(snapshot.events[0], timeZone),
      },
    ];
  },
};
