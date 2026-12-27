// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`), registered by src/app.js with
// `gladys.onWidgetGet` / `gladys.onWidgetAction`.
//
//   - town_news   : the latest news of the town, alerts badged, with a
//                   per-instance "alerts only" setting;
//   - town_events : the upcoming events of the town agenda.
//
// Both show the last snapshot of the service (src/service.js), read at the
// refresh interval; the service nudges them when it changes, and their
// "Refresh" button reads the feeds now.
// -----------------------------------------------------------------------------

import {
  createLogger,
  WIDGET_BUTTON_STYLES,
  WIDGET_CARD_LIST_DISPLAYS,
  WIDGET_COLORS,
  WIDGET_TEXT_VARIANTS,
} from '@gladysassistant/integration-sdk';
import { isConfigured, townLabel } from './config.js';
import { dateFormatter } from './dateFormatter.js';

const logger = createLogger({ name: 'widgets' });

export const WIDGET_KEYS = {
  NEWS: 'town_news',
  EVENTS: 'town_events',
};

const ACTIONS = { REFRESH: 'refresh' };

// A card-list in `list` display holds 8 items at most.
const MAX_ITEMS = 6;
const TITLE_MAX = 60;
const SUBTITLE_MAX = 60;

const TEXTS = {
  alert: { en: 'Alert', fr: 'Alerte', de: 'Warnung', es: 'Alerta' },
  pinned: { en: 'Pinned', fr: 'Épinglé', de: 'Angeheftet', es: 'Fijado' },
  readMore: { en: 'Read more', fr: 'Lire la suite', de: 'Weiterlesen', es: 'Leer más' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  updated: { en: 'Updated', fr: 'Mis à jour', de: 'Aktualisiert', es: 'Actualizado' },
  alerts: { en: 'Alerts', fr: 'Alertes', de: 'Warnungen', es: 'Alertas' },
  nextEvent: {
    en: 'Next event',
    fr: 'Prochain événement',
    de: 'Nächster Termin',
    es: 'Próximo evento',
  },
  refreshed: {
    en: 'News refreshed.',
    fr: 'Actualités mises à jour.',
    de: 'Neuigkeiten aktualisiert.',
    es: 'Noticias actualizadas.',
  },
  notConfigured: {
    en: 'Choose your town in the IntraMuros integration settings.',
    fr: "Choisissez votre commune dans la configuration de l'intégration IntraMuros.",
    de: 'Wählen Sie Ihre Gemeinde in den Einstellungen der IntraMuros-Integration.',
    es: 'Elija su municipio en la configuración de la integración IntraMuros.',
  },
  unavailable: {
    en: 'IntraMuros is unreachable for now.',
    fr: 'IntraMuros est injoignable pour le moment.',
    de: 'IntraMuros ist derzeit nicht erreichbar.',
    es: 'IntraMuros no está disponible por ahora.',
  },
  noNews: {
    en: 'No news from the town hall.',
    fr: 'Aucune actualité de la mairie.',
    de: 'Keine Neuigkeiten aus dem Rathaus.',
    es: 'No hay noticias del ayuntamiento.',
  },
  noAlerts: {
    en: 'No alert from the town hall.',
    fr: 'Aucune alerte de la mairie.',
    de: 'Keine Warnung aus dem Rathaus.',
    es: 'No hay alertas del ayuntamiento.',
  },
  noEvents: {
    en: 'No upcoming event.',
    fr: 'Aucun événement à venir.',
    de: 'Keine anstehenden Termine.',
    es: 'No hay eventos próximos.',
  },
};

const LOCALES = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function formatDate(iso, language, timeZone, withTime = true) {
  if (!iso) {
    return '';
  }
  return dateFormatter(LOCALES[language] ?? LOCALES.en, {
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone,
  }).format(new Date(iso));
}

function links(item) {
  return item.url ? [{ url: item.url, label: TEXTS.readMore }] : undefined;
}

function heading(config) {
  return {
    type: 'text',
    variant: WIDGET_TEXT_VARIANTS.HEADING,
    text: truncate(townLabel(config), 40),
  };
}

function message(text) {
  return { type: 'text', variant: WIDGET_TEXT_VARIANTS.BODY, text };
}

function refreshButton() {
  return {
    type: 'button',
    label: TEXTS.refresh,
    icon: 'refresh-cw',
    style: WIDGET_BUTTON_STYLES.SECONDARY,
    action: { key: ACTIONS.REFRESH },
  };
}

function newsCard(item) {
  const badge = item.isAlert
    ? { text: TEXTS.alert, color: WIDGET_COLORS.WARNING }
    : item.pinned
      ? { text: TEXTS.pinned, color: WIDGET_COLORS.INFO }
      : undefined;
  return {
    title: truncate(item.title, TITLE_MAX),
    ...(item.channel || item.author
      ? { subtitle: truncate(item.channel || item.author, SUBTITLE_MAX) }
      : {}),
    ...(item.publishedAt ? { date: item.publishedAt } : {}),
    ...(badge ? { badge } : {}),
    ...(item.text ? { description: item.text } : {}),
    ...(links(item) ? { links: links(item) } : {}),
  };
}

function eventCard(item, language, timeZone) {
  const subtitle = [formatDate(item.startDate, language, timeZone), item.address]
    .filter(Boolean)
    .join(' · ');
  return {
    title: truncate(item.title, TITLE_MAX),
    ...(subtitle ? { subtitle: truncate(subtitle, SUBTITLE_MAX) } : {}),
    ...(item.startDate ? { date: item.startDate } : {}),
    ...(item.text ? { description: item.text } : {}),
    ...(links(item) ? { links: links(item) } : {}),
  };
}

function updatedStatus(snapshot, language, timeZone) {
  return {
    label: TEXTS.updated,
    icon: 'clock',
    value: formatDate(snapshot.fetchedAt, language, timeZone),
    color: WIDGET_COLORS.NEUTRAL,
  };
}

// The snapshot to show: read the feeds once when there is none yet (right
// after a restart). null when the town is not configured or unreachable.
async function currentSnapshot(service) {
  if (service.snapshot) {
    return service.snapshot;
  }
  try {
    await service.refresh({ emitEvents: false });
  } catch (err) {
    logger.warn(`No snapshot for the widget: ${err.message}`);
  }
  return service.snapshot;
}

async function frame(service, config, build) {
  if (!isConfigured(config)) {
    return { ttl_seconds: 300, components: [message(TEXTS.notConfigured)] };
  }
  const snapshot = await currentSnapshot(service);
  if (!snapshot) {
    return {
      ttl_seconds: 60,
      components: [heading(config), message(TEXTS.unavailable), refreshButton()],
    };
  }
  return {
    // The service nudges the widgets when the feeds change; the TTL is a
    // safety net, aligned on the refresh interval.
    ttl_seconds: Math.min(3600, config.poll_frequency),
    components: [heading(config), ...build(snapshot), refreshButton()],
  };
}

async function refreshAction(service, actionKey) {
  if (actionKey !== ACTIONS.REFRESH) {
    // Throwing acks the action as failed: the message reaches the user.
    throw new Error(`Unknown widget action: ${actionKey}`);
  }
  // No scene event from a tap: the next scheduled read fires them.
  await service.refresh({ emitEvents: false });
  return TEXTS.refreshed;
}

export const WIDGETS = {
  [WIDGET_KEYS.NEWS]: {
    async get(service, { settings = {}, language, config, timeZone }) {
      const alertsOnly = settings.alerts_only === true;
      return frame(service, config, (snapshot) => {
        const items = (alertsOnly ? snapshot.alerts : snapshot.news).slice(0, MAX_ITEMS);
        return [
          items.length > 0
            ? {
                type: 'card-list',
                display: WIDGET_CARD_LIST_DISPLAYS.LIST,
                items: items.map(newsCard),
              }
            : message(alertsOnly ? TEXTS.noAlerts : TEXTS.noNews),
          {
            type: 'status',
            items: [
              {
                label: TEXTS.alerts,
                icon: 'alert-triangle',
                value: snapshot.alerts.length,
                color: snapshot.alerts.length > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
              },
              updatedStatus(snapshot, language, timeZone),
            ],
          },
        ];
      });
    },
    action: (service, { actionKey }) => refreshAction(service, actionKey),
  },

  [WIDGET_KEYS.EVENTS]: {
    async get(service, { language, config, timeZone }) {
      return frame(service, config, (snapshot) => {
        const items = snapshot.events.slice(0, MAX_ITEMS);
        if (items.length === 0) {
          return [
            message(TEXTS.noEvents),
            { type: 'status', items: [updatedStatus(snapshot, language, timeZone)] },
          ];
        }
        return [
          {
            type: 'card-list',
            display: WIDGET_CARD_LIST_DISPLAYS.LIST,
            items: items.map((item) => eventCard(item, language, timeZone)),
          },
          {
            type: 'status',
            items: [
              {
                label: TEXTS.nextEvent,
                icon: 'calendar',
                value: formatDate(items[0].startDate, language, timeZone) || '—',
                color: WIDGET_COLORS.PRIMARY,
              },
              updatedStatus(snapshot, language, timeZone),
            ],
          },
        ];
      });
    },
    action: (service, { actionKey }) => refreshAction(service, actionKey),
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now instead of
 * waiting for the content TTL (rate-limited core-side, dropped while
 * disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.values(WIDGET_KEYS)) {
    gladys.requestWidgetRefresh(key);
  }
}
