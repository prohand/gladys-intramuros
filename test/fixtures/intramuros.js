// Fixtures shaped like the public IntraMuros API answers (fields read by the
// official widget), and a fake client built on the real normalization: the
// tests never touch the network.

import { normalizeEvent, normalizeNews, normalizeTown } from '../../src/intramuros.js';

export const NOW = Date.parse('2026-11-30T10:00:00Z');

export function rawNews(overrides = {}) {
  return {
    id: 101,
    title: 'Marché de Noël',
    description: '<p>Le marché de Noël ouvre <strong>samedi</strong> place de la Mairie.</p>',
    published_at: '2026-11-29T08:00:00Z',
    author: 'Mairie',
    channel_notification: null,
    channel_notification_name: null,
    pinned: false,
    city: 1234,
    ...overrides,
  };
}

export function rawAlert(overrides = {}) {
  return rawNews({
    id: 202,
    title: "Coupure d'eau rue des Lilas",
    description: 'Coupure de 9h à 12h pour travaux.',
    published_at: '2026-11-30T07:00:00Z',
    channel_notification: 7,
    channel_notification_name: 'Travaux',
    ...overrides,
  });
}

export function rawEvent(overrides = {}) {
  return {
    id: 303,
    title: 'Concert de la chorale',
    description: 'Église Saint-Martin, entrée libre.',
    start_date: '2026-12-05T18:30:00Z',
    end_date: '2026-12-05T20:00:00Z',
    address_label: 'Place de l’Église',
    city_name: 'Exempleville',
    ...overrides,
  };
}

export const RAW_TOWNS = [
  { id: 1, name: 'Exempleville', city_id: 1234, agglo_id: 56 },
  { id: 2, name: 'Saint-Étienne-du-Bois', city_id: 4321, agglo_id: null },
  { id: 3, name: 'CC du Val Exemple', city_id: null, agglo_id: 56 },
];

/**
 * A fake IntraMuros client: the same methods as createIntraMurosClient, fed
 * by editable raw lists. `fail = true` makes every call throw.
 */
export function createFakeClient({ news = [rawNews(), rawAlert()], events = [rawEvent()] } = {}) {
  const fake = {
    news,
    events,
    towns: RAW_TOWNS,
    fail: false,
    calls: [],
    async getNews(place) {
      fake.calls.push(['news', place]);
      if (fake.fail) throw new Error('HTTP 503');
      return fake.news
        .map(normalizeNews)
        .filter(Boolean)
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
    },
    async getEvents(place) {
      fake.calls.push(['events', place]);
      if (fake.fail) throw new Error('HTTP 503');
      return fake.events
        .map(normalizeEvent)
        .filter(Boolean)
        .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
    },
    async findTowns(name) {
      fake.calls.push(['towns', name]);
      if (fake.fail) throw new Error('HTTP 503');
      return fake.towns
        .map(normalizeTown)
        .filter((town) => town.name.toLowerCase().includes(name.toLowerCase()));
    },
  };
  return fake;
}
