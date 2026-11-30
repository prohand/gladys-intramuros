import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_TRIGGERS } from '../src/service.js';
import { createMemoryStorage } from '../src/storage.js';
import { rawAlert, rawEvent, rawNews } from './fixtures/intramuros.js';
import { TOWN_CONFIG, setup, townDevice } from './helpers.js';

const MINUTE = 60_000;

function feature(device, key) {
  return device.features.find((f) => f.external_id.endsWith(`:${key}`)).external_id;
}

test('nothing is published nor read before a town is configured', async () => {
  const { gladys, client } = await setup({ config: {} });
  assert.deepEqual(gladys.fake.discoveredDevices, []);
  assert.equal(client.calls.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('on connection: the town device is published and its states filled', async () => {
  const { gladys } = await setup();
  const device = townDevice(gladys);
  assert.equal(device.name, 'Exempleville');
  assert.equal(device.external_id, 'ext:test-integration:town:city-1234');
  assert.equal(gladys.fake.lastState(feature(device, 'last-news')), "Coupure d'eau rue des Lilas");
  assert.equal(gladys.fake.lastState(feature(device, 'last-alert')), "Coupure d'eau rue des Lilas");
  assert.equal(
    gladys.fake.lastState(feature(device, 'next-event')),
    '5 déc., 19:30 — Concert de la chorale',
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('the first read only learns the existing items: no scene event', async () => {
  const { gladys, storage } = await setup();
  assert.deepEqual(gladys.fake.sceneEvents, []);
  assert.deepEqual(storage.peek().news, ['202', '101']);
});

test('a new news, alert and event fire their scene triggers at the next due poll', async () => {
  const { gladys, client, clock } = await setup();
  const device = townDevice(gladys);
  client.news.push(
    rawNews({ id: 104, title: 'Vœux du maire', published_at: '2026-11-30T09:00:00Z' }),
    rawAlert({ id: 205, title: 'Alerte vent violent', published_at: '2026-11-30T09:30:00Z' }),
  );
  client.events.push(rawEvent({ id: 306, title: 'Loto', start_date: '2026-12-12T14:00:00Z' }));

  // Not due yet: the poll is skipped.
  clock.now += 5 * MINUTE;
  await gladys.fake.poll(device);
  assert.deepEqual(gladys.fake.sceneEvents, []);

  clock.now += 30 * MINUTE;
  assert.deepEqual(await gladys.fake.poll(device), { success: true });
  const events = gladys.fake.sceneEvents.map((e) => [e.key, e.data.title]);
  assert.deepEqual(events, [
    [SCENE_TRIGGERS.NEW_NEWS, 'Vœux du maire'],
    [SCENE_TRIGGERS.NEW_NEWS, 'Alerte vent violent'],
    [SCENE_TRIGGERS.NEW_ALERT, 'Alerte vent violent'],
    [SCENE_TRIGGERS.NEW_EVENT, 'Loto'],
  ]);
  const alert = gladys.fake.sceneEvents.find((e) => e.key === SCENE_TRIGGERS.NEW_ALERT).data;
  assert.equal(alert.device, device.external_id, 'the "device" filter of the trigger');
  assert.equal(alert.channel, 'Travaux');
  assert.equal(gladys.fake.lastState(feature(device, 'last-alert')), 'Alerte vent violent');

  // Seen once: the next read fires nothing more.
  clock.now += 31 * MINUTE;
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 4);
});

test('a restart does not fire the triggers again for the items already seen', async () => {
  const storage = createMemoryStorage();
  await setup({ storage });
  const { gladys } = await setup({ storage });
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a past event added to the agenda fires no trigger', async () => {
  const { gladys, client, clock } = await setup();
  client.events.push(rawEvent({ id: 399, start_date: '2026-01-01T10:00:00Z', end_date: null }));
  clock.now += 31 * MINUTE;
  await gladys.fake.poll(townDevice(gladys));
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a feed flood fires a bounded number of events', async () => {
  const { gladys, client, clock } = await setup();
  for (let i = 0; i < 30; i += 1) {
    client.news.push(rawNews({ id: 1000 + i, published_at: `2026-11-30T09:${10 + i}:00Z` }));
  }
  clock.now += 31 * MINUTE;
  await gladys.fake.poll(townDevice(gladys));
  assert.equal(gladys.fake.sceneEvents.length, 5);
});

test('an unreachable API is reported, then retried after the retry delay', async () => {
  const { gladys, client, clock } = await setup();
  const device = townDevice(gladys);
  client.fail = true;
  clock.now += 31 * MINUTE;
  const ack = await gladys.fake.poll(device);
  assert.equal(ack.success, false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /injoignable/);

  const calls = client.calls.length;
  clock.now += 1 * MINUTE;
  await gladys.fake.poll(device);
  assert.equal(client.calls.length, calls, 'not retried every minute');

  client.fail = false;
  clock.now += 5 * MINUTE;
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a poll for another device is ignored', async () => {
  const { gladys, client } = await setup();
  const calls = client.calls.length;
  await gladys.fake.poll({ external_id: 'ext:test-integration:town:city-1', features: [] });
  assert.equal(client.calls.length, calls);
});

test('changing the town publishes its device and learns its items silently', async () => {
  const { gladys, client } = await setup();
  client.news = [rawNews({ id: 900 })];
  await gladys.fake.configUpdated({ city_id: 4321 });
  assert.equal(townDevice(gladys).external_id, 'ext:test-integration:town:city-4321');
  assert.deepEqual(client.calls.at(-1), ['events', { cityId: 4321, aggloId: null }]);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a device created by the user gets its states again', async () => {
  const { gladys } = await setup();
  const device = townDevice(gladys);
  const before = gladys.fake.states.length;
  await gladys.fake.deviceCreated(device);
  assert.equal(gladys.fake.states.length, before + 3);
});

test('the scan request republishes the town device', async () => {
  const { gladys } = await setup({ config: TOWN_CONFIG });
  await gladys.fake.scanRequest();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});
