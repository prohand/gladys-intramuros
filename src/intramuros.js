// -----------------------------------------------------------------------------
// IntraMuros client.
//
// IntraMuros publishes no documented open API: these are the public, keyless
// endpoints the official embeddable widget (widget.intramuros.org) reads for a
// town website. Unofficial: the service may change them without notice, so
// every field is read defensively and normalized here, and the rest of the
// code only sees the normalized items.
//
//   GET /news/?city-id=<id>&agglo-id=<id>     news of a town (+ its intercommunality)
//   GET /events/?city-id=<id>&agglo-id=<id>   agenda of a town
//   GET /locations/collectivites/             every town using IntraMuros
// -----------------------------------------------------------------------------

export const API_ROOT = 'https://api.appli-intramuros.com/_public';

// Every request is aborted past this delay: a hung API must not block a poll.
const REQUEST_TIMEOUT_MS = 15_000;

// Bounds of the texts kept from an item: the scene event `data` caps a string
// at 1000 characters, and nobody reads a whole article on a dashboard.
const MAX_TEXT_LENGTH = 1000;
const MAX_TITLE_LENGTH = 200;

const USER_AGENT = 'gladys-intramuros (Gladys Assistant integration)';

export class IntraMurosError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'IntraMurosError';
    this.status = status;
  }
}

const HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  laquo: '«',
  raquo: '»',
  hellip: '…',
  euro: '€',
};

/**
 * Plain text of an HTML fragment (IntraMuros descriptions are rich text):
 * block tags become line breaks, the other tags are dropped, entities decoded.
 */
export function htmlToText(html) {
  if (typeof html !== 'string' || html === '') {
    return '';
  }
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
      if (entity[0] === '#') {
        const code =
          entity[1].toLowerCase() === 'x'
            ? parseInt(entity.slice(2), 16)
            : parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code < 0x110000
          ? String.fromCodePoint(code)
          : match;
      }
      return HTML_ENTITIES[entity.toLowerCase()] ?? match;
    })
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function cleanText(value, max) {
  return truncate(htmlToText(typeof value === 'string' ? value : ''), max);
}

// ISO string of a date the API returns ("2026-11-30", "2026-11-30T08:00:00Z"…),
// or null when it cannot be read.
function toIsoDate(value) {
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// Only https links are kept: the widget card-list refuses any other scheme.
function httpsUrl(value) {
  if (typeof value !== 'string') {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Normalize one news item. An item published on an alert channel (the
 * "alert categories" a resident subscribes to in the app: roadworks, water
 * cut…) was pushed as a notification: it is an ALERT.
 */
export function normalizeNews(raw) {
  if (!raw || typeof raw !== 'object' || raw.id === undefined || raw.id === null) {
    return null;
  }
  const channel =
    typeof raw.channel_notification_name === 'string' && raw.channel_notification_name.trim()
      ? raw.channel_notification_name.trim()
      : null;
  return {
    id: String(raw.id),
    title: cleanText(raw.title, MAX_TITLE_LENGTH) || '—',
    text: cleanText(raw.description, MAX_TEXT_LENGTH),
    publishedAt: toIsoDate(raw.published_at),
    author: typeof raw.author === 'string' ? raw.author.trim() : '',
    channel,
    isAlert: Boolean(channel || raw.channel_notification),
    pinned: raw.pinned === true,
    url: httpsUrl(raw.url) ?? httpsUrl(raw.link) ?? httpsUrl(raw.attachment),
  };
}

/** Normalize one agenda event. */
export function normalizeEvent(raw) {
  if (!raw || typeof raw !== 'object' || raw.id === undefined || raw.id === null) {
    return null;
  }
  const startDate = toIsoDate(raw.start_date ?? raw.date);
  return {
    id: String(raw.id),
    title: cleanText(raw.title, MAX_TITLE_LENGTH) || '—',
    text: cleanText(raw.description, MAX_TEXT_LENGTH),
    startDate,
    endDate: toIsoDate(raw.end_date) ?? startDate,
    address: cleanText(raw.address_label, MAX_TITLE_LENGTH),
    city: typeof raw.city_name === 'string' ? raw.city_name.trim() : '',
    url: httpsUrl(raw.url) ?? httpsUrl(raw.link),
  };
}

/** Normalize one town of the IntraMuros directory. */
export function normalizeTown(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') {
    return null;
  }
  const cityId = Number(raw.city_id);
  const aggloId = Number(raw.agglo_id);
  return {
    name: raw.name.trim(),
    cityId: Number.isInteger(cityId) && cityId > 0 ? cityId : null,
    aggloId: Number.isInteger(aggloId) && aggloId > 0 ? aggloId : null,
  };
}

// Lowercase, accents removed: "Saint-Étienne" matches "saint etienne".
export function searchKey(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Newest first; an undated item last.
function byPublicationDesc(a, b) {
  return (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '');
}

/**
 * Create the client. `fetch` is injectable so the tests never touch the
 * network.
 */
export function createIntraMurosClient({ fetch = globalThis.fetch, apiRoot = API_ROOT } = {}) {
  async function get(path, query = {}) {
    const url = new URL(`${apiRoot}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
    // The query parameter the official widget sends: the public endpoints are
    // the widget's.
    url.searchParams.set('source', 'widget');

    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new IntraMurosError(`IntraMuros unreachable: ${err.message}`);
    }
    if (!response.ok) {
      throw new IntraMurosError(`IntraMuros answered HTTP ${response.status}`, response.status);
    }
    let body;
    try {
      body = await response.json();
    } catch {
      throw new IntraMurosError('IntraMuros answered an invalid JSON body');
    }
    if (!Array.isArray(body)) {
      throw new IntraMurosError('IntraMuros answered an unexpected format');
    }
    return body;
  }

  function placeQuery({ cityId, aggloId }) {
    return { 'city-id': cityId, 'agglo-id': aggloId };
  }

  return {
    /** News of a town (and its intercommunality), newest first. */
    async getNews(place) {
      const raw = await get('/news/', { ...placeQuery(place), 'exclude-actors': '0' });
      return raw.map(normalizeNews).filter(Boolean).sort(byPublicationDesc);
    },

    /** Agenda of a town, soonest first. */
    async getEvents(place) {
      const raw = await get('/events/', placeQuery(place));
      return raw
        .map(normalizeEvent)
        .filter(Boolean)
        .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
    },

    /** Towns whose name contains `name` (accents and case ignored). */
    async findTowns(name) {
      const wanted = searchKey(name);
      const raw = await get('/locations/collectivites/');
      return raw
        .map(normalizeTown)
        .filter(
          (town) =>
            town &&
            (town.cityId !== null || town.aggloId !== null) &&
            searchKey(town.name).includes(wanted),
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },
  };
}
