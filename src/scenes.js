// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by src/app.js with
// `gladys.onSceneAction(key, ...)`.
//
//   - refresh     : read the IntraMuros feeds now, outputs the counts;
//   - get_latest  : the latest news, alert or upcoming event, as outputs a
//                   following action can use ("send a message: {{title}}").
//
// The scene TRIGGERS (new_news, new_alert, new_event) are fired by the
// scheduled read, see src/service.js. Neither action fires one: a scene bound
// to a trigger would otherwise loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const LATEST_KINDS = {
  NEWS: 'news',
  ALERT: 'alert',
  EVENT: 'event',
};

// The `get_latest` outputs of an item, every declared key present.
function latestOutputs(kind, item) {
  if (!item) {
    return { found: false, title: '', text: '', date: '', url: '' };
  }
  return {
    found: true,
    title: item.title,
    text: item.text,
    date: (kind === LATEST_KINDS.EVENT ? item.startDate : item.publishedAt) ?? '',
    url: item.url ?? '',
  };
}

function pick(snapshot, kind) {
  if (kind === LATEST_KINDS.ALERT) {
    return snapshot.alerts[0];
  }
  if (kind === LATEST_KINDS.EVENT) {
    return snapshot.events[0];
  }
  return snapshot.news[0];
}

export const SCENE_ACTIONS = {
  async refresh(service) {
    logger.info('Scene action refresh');
    const { news_count, alert_count, event_count } = await service.refresh({
      emitEvents: false,
    });
    return { news_count, alert_count, event_count };
  },

  async get_latest(service, { fields }) {
    const kind = Object.values(LATEST_KINDS).includes(fields.kind) ? fields.kind : 'news';
    logger.info(`Scene action get_latest <- ${kind}`);
    // The last snapshot is at most one refresh interval old; read the feeds
    // only when there is none yet (right after a restart).
    if (!service.snapshot) {
      await service.refresh({ emitEvents: false });
    }
    return latestOutputs(kind, pick(service.snapshot, kind));
  },
};
