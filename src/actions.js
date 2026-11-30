// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen (manifest `actions`),
// registered by src/app.js with `gladys.onAction(key, ...)`. The resolved
// multi-language message is shown under the button; a thrown error too.
//
//   - find_town       : search the IntraMuros directory by name, to find the
//                       town and intercommunality ids the config asks for;
//   - test_connection : read the configured town's feeds now.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { isConfigured, townLabel } from './config.js';

const logger = createLogger({ name: 'actions' });

// Matches listed under the button, at most: the message stays readable.
const MAX_MATCHES = 8;
const MIN_QUERY_LENGTH = 2;

function townLine(town) {
  const ids = [`city_id ${town.cityId ?? '—'}`];
  if (town.aggloId !== null) {
    ids.push(`agglo_id ${town.aggloId}`);
  }
  return `${town.name} (${ids.join(', ')})`;
}

export const ACTIONS = {
  async find_town({ client }, { fields }) {
    const name = typeof fields.name === 'string' ? fields.name.trim() : '';
    if (name.length < MIN_QUERY_LENGTH) {
      return {
        en: 'Type at least 2 letters of the town name.',
        fr: 'Saisissez au moins 2 lettres du nom de la commune.',
        de: 'Geben Sie mindestens 2 Buchstaben des Gemeindenamens ein.',
        es: 'Escriba al menos 2 letras del nombre del municipio.',
      };
    }
    logger.info(`Action find_town <- "${name}"`);
    const towns = await client.findTowns(name);
    if (towns.length === 0) {
      return {
        en: `No IntraMuros town matches "${name}".`,
        fr: `Aucune commune IntraMuros ne correspond à « ${name} ».`,
        de: `Keine IntraMuros-Gemeinde entspricht „${name}“.`,
        es: `Ningún municipio de IntraMuros coincide con «${name}».`,
      };
    }
    const list = towns.slice(0, MAX_MATCHES).map(townLine).join(' · ');
    const more = towns.length > MAX_MATCHES ? ` (+${towns.length - MAX_MATCHES})` : '';
    return {
      en: `${list}${more}`,
      fr: `${list}${more}`,
      de: `${list}${more}`,
      es: `${list}${more}`,
    };
  },

  async test_connection({ service, getConfig }) {
    const config = getConfig();
    if (!isConfigured(config)) {
      return {
        en: 'Fill in the IntraMuros town id first (use "Find my town").',
        fr: "Renseignez d'abord l'identifiant IntraMuros de la commune (bouton « Trouver ma commune »).",
        de: 'Tragen Sie zuerst die IntraMuros-ID der Gemeinde ein („Meine Gemeinde finden“).',
        es: 'Indique primero el identificador IntraMuros del municipio («Buscar mi municipio»).',
      };
    }
    logger.info('Action test_connection');
    const { news_count, alert_count, event_count } = await service.refresh({ emitEvents: false });
    const town = townLabel(config);
    return {
      en: `${town}: ${news_count} news, ${alert_count} alerts, ${event_count} upcoming events.`,
      fr: `${town} : ${news_count} actualités, ${alert_count} alertes, ${event_count} événements à venir.`,
      de: `${town}: ${news_count} Neuigkeiten, ${alert_count} Warnungen, ${event_count} anstehende Termine.`,
      es: `${town}: ${news_count} noticias, ${alert_count} alertas, ${event_count} eventos próximos.`,
    };
  },
};
