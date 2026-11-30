import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

test('find_town lists the matching towns with their ids', async () => {
  const { gladys } = await setup({ config: {} });
  const ack = await gladys.fake.action('find_town', { name: 'exemple' });
  assert.equal(ack.success, true);
  assert.equal(
    ack.data.message.fr,
    'Exempleville (city_id 1234, agglo_id 56) · CC du Val Exemple (city_id —, agglo_id 56)',
  );
});

test('find_town asks for 2 letters, and says when nothing matches', async () => {
  const { gladys } = await setup({ config: {} });
  assert.match(
    (await gladys.fake.action('find_town', { name: ' e ' })).data.message.en,
    /at least 2/,
  );
  assert.match(
    (await gladys.fake.action('find_town', { name: 'Paris' })).data.message.fr,
    /Aucune/,
  );
});

test('test_connection reads the configured town', async () => {
  const { gladys } = await setup();
  const ack = await gladys.fake.action('test_connection');
  assert.equal(
    ack.data.message.fr,
    'Exempleville : 2 actualités, 1 alertes, 1 événements à venir.',
  );
});

test('test_connection asks for a town first, and reports a failure', async () => {
  const unconfigured = await setup({ config: {} });
  assert.match(
    (await unconfigured.gladys.fake.action('test_connection')).data.message.en,
    /town id/,
  );

  const { gladys, client } = await setup();
  client.fail = true;
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, false);
  assert.match(ack.error, /503/);
});
