import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rawAlert, rawNews } from './fixtures/intramuros.js';
import { setup, townDevice } from './helpers.js';

test('refresh reads the feeds now and outputs the counts', async () => {
  const { gladys, client } = await setup();
  client.news.push(rawNews({ id: 150, published_at: '2026-11-30T09:00:00Z' }));
  const ack = await gladys.fake.sceneAction('refresh', {});
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, { news_count: 3, alert_count: 1, event_count: 1 });
});

test('refresh never fires a scene event: the scheduled read does', async () => {
  const { gladys, client, clock } = await setup();
  client.news.push(rawAlert({ id: 250, published_at: '2026-11-30T09:45:00Z' }));
  await gladys.fake.sceneAction('refresh', {});
  assert.deepEqual(gladys.fake.sceneEvents, [], 'a scene bound to the trigger would loop');

  clock.now += 31 * 60_000;
  await gladys.fake.poll(townDevice(gladys));
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['new_news', 'new_alert'],
  );
});

test('get_latest outputs the latest news, alert or next event', async () => {
  const { gladys } = await setup();
  const news = await gladys.fake.sceneAction('get_latest', { kind: 'news' });
  assert.equal(news.data.outputs.title, "Coupure d'eau rue des Lilas");
  assert.equal(news.data.outputs.found, true);

  const alert = await gladys.fake.sceneAction('get_latest', { kind: 'alert' });
  assert.equal(alert.data.outputs.date, '2026-11-30T07:00:00.000Z');

  const event = await gladys.fake.sceneAction('get_latest', { kind: 'event' });
  assert.deepEqual(event.data.outputs, {
    found: true,
    title: 'Concert de la chorale',
    text: 'Église Saint-Martin, entrée libre.',
    date: '2026-12-05T18:30:00.000Z',
    url: '',
  });
});

test('get_latest says when there is nothing', async () => {
  const { gladys, client } = await setup({ connect: false });
  client.news = [rawNews()];
  await gladys.connect();
  const ack = await gladys.fake.sceneAction('get_latest', { kind: 'alert' });
  assert.deepEqual(ack.data.outputs, { found: false, title: '', text: '', date: '', url: '' });
});

test('get_latest reads the feeds when there is no snapshot yet', async () => {
  const { gladys, client } = await setup({ connect: false });
  client.fail = true;
  await gladys.connect();
  client.fail = false;
  const ack = await gladys.fake.sceneAction('get_latest', { kind: 'news' });
  assert.equal(ack.data.outputs.found, true);
});

test('a scene action fails when the API is unreachable', async () => {
  const { gladys, client } = await setup();
  client.fail = true;
  const ack = await gladys.fake.sceneAction('refresh', {});
  assert.equal(ack.success, false);
});
