import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_ROOT,
  IntraMurosError,
  createIntraMurosClient,
  htmlToText,
  normalizeEvent,
  normalizeNews,
  searchKey,
} from '../src/intramuros.js';
import { RAW_TOWNS, rawAlert, rawEvent, rawNews } from './fixtures/intramuros.js';

// A fetch stand-in: records the requested URLs, answers the given body.
function fakeFetch(body, { status = 200 } = {}) {
  const urls = [];
  const fetch = async (url) => {
    urls.push(new URL(url));
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (body instanceof Error) throw body;
        return body;
      },
    };
  };
  return { fetch, urls };
}

test('htmlToText turns the rich text into plain text', () => {
  assert.equal(
    htmlToText(
      '<p>Bonjour&nbsp;à <b>tous</b></p><p>Rendez-vous&#8239;!<br>L&#039;équipe &amp; co</p>',
    ),
    "Bonjour à tous\nRendez-vous !\nL'équipe & co",
  );
  assert.equal(htmlToText(undefined), '');
});

test('normalizeNews reads a news item and flags the alerts', () => {
  const news = normalizeNews(rawNews());
  assert.equal(news.id, '101');
  assert.equal(news.text, 'Le marché de Noël ouvre samedi place de la Mairie.');
  assert.equal(news.publishedAt, '2026-11-29T08:00:00.000Z');
  assert.equal(news.isAlert, false);
  const alert = normalizeNews(rawAlert());
  assert.equal(alert.isAlert, true);
  assert.equal(alert.channel, 'Travaux');
});

test('normalizeNews keeps https links only and bounds the texts', () => {
  assert.equal(normalizeNews(rawNews({ url: 'http://example.org' })).url, null);
  assert.equal(
    normalizeNews(rawNews({ attachment: 'https://example.org/a.pdf' })).url,
    'https://example.org/a.pdf',
  );
  assert.ok(normalizeNews(rawNews({ description: 'x'.repeat(5000) })).text.length <= 1000);
  assert.equal(normalizeNews({ title: 'no id' }), null);
  assert.equal(normalizeNews(null), null);
});

test('normalizeEvent reads the dates and the address', () => {
  const event = normalizeEvent(rawEvent({ end_date: null }));
  assert.equal(event.startDate, '2026-12-05T18:30:00.000Z');
  assert.equal(event.endDate, event.startDate, 'no end date: the event ends when it starts');
  assert.equal(event.address, 'Place de l’Église');
});

test('searchKey ignores accents, case and punctuation', () => {
  assert.equal(searchKey('Saint-Étienne-du-Bois'), 'saint etienne du bois');
});

test('getNews queries the public endpoint of the town, newest first', async () => {
  const { fetch, urls } = fakeFetch([rawNews(), rawAlert(), { broken: true }]);
  const client = createIntraMurosClient({ fetch });
  const news = await client.getNews({ cityId: 1234, aggloId: null });
  assert.deepEqual(
    news.map((item) => item.id),
    ['202', '101'],
  );
  assert.equal(urls[0].origin + urls[0].pathname, `${API_ROOT}/news/`);
  assert.equal(urls[0].searchParams.get('city-id'), '1234');
  assert.equal(urls[0].searchParams.has('agglo-id'), false, 'an empty id is not sent');
});

test('getEvents sorts the agenda, soonest first', async () => {
  const { fetch, urls } = fakeFetch([
    rawEvent({ id: 2, start_date: '2026-12-10T10:00:00Z' }),
    rawEvent({ id: 1, start_date: '2026-12-01T10:00:00Z' }),
  ]);
  const events = await createIntraMurosClient({ fetch }).getEvents({ cityId: 1, aggloId: 9 });
  assert.deepEqual(
    events.map((item) => item.id),
    ['1', '2'],
  );
  assert.equal(urls[0].searchParams.get('agglo-id'), '9');
});

test('findTowns matches the name without accents', async () => {
  const { fetch } = fakeFetch(RAW_TOWNS);
  const towns = await createIntraMurosClient({ fetch }).findTowns('saint etienne');
  assert.deepEqual(towns, [{ name: 'Saint-Étienne-du-Bois', cityId: 4321, aggloId: null }]);
});

test('an HTTP error, a bad body or a network failure throws an IntraMurosError', async () => {
  await assert.rejects(
    createIntraMurosClient(fakeFetch([], { status: 403 })).getNews({ cityId: 1 }),
    (err) => err instanceof IntraMurosError && err.status === 403,
  );
  await assert.rejects(
    createIntraMurosClient(fakeFetch({ error: 'nope' })).getNews({ cityId: 1 }),
    IntraMurosError,
  );
  await assert.rejects(
    createIntraMurosClient(fakeFetch(new SyntaxError('bad'))).getNews({ cityId: 1 }),
    IntraMurosError,
  );
  const failing = async () => {
    throw new Error('ECONNRESET');
  };
  await assert.rejects(
    createIntraMurosClient({ fetch: failing }).getNews({ cityId: 1 }),
    /unreachable/,
  );
});
