import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { WIDGET_KEYS } from '../src/widgets.js';
import { rawNews } from './fixtures/intramuros.js';
import { setup } from './helpers.js';

async function content(gladys, key, options) {
  const ack = await gladys.fake.widgetGet(key, options);
  assert.equal(ack.success, true, ack.error);
  // [] = rendered exactly as sent: vocabulary and budget respected.
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  return ack.data.content;
}

const byType = (c, type) => c.components.find((component) => component.type === type);

test('town_news lists the latest news, alerts badged', async () => {
  const { gladys } = await setup();
  const c = await content(gladys, WIDGET_KEYS.NEWS, { language: 'fr' });
  assert.equal(byType(c, 'text').text, 'Exempleville');
  const items = byType(c, 'card-list').items;
  assert.deepEqual(
    items.map((item) => item.title),
    ["Coupure d'eau rue des Lilas", 'Marché de Noël'],
  );
  assert.equal(items[0].badge.text.fr, 'Alerte');
  assert.equal(items[0].subtitle, 'Travaux');
  assert.equal(items[1].badge, undefined);
  assert.equal(byType(c, 'status').items[0].value, 1);
  assert.equal(byType(c, 'button').action.key, 'refresh');
});

test('town_news with the "alerts only" setting', async () => {
  const { gladys } = await setup();
  const c = await content(gladys, WIDGET_KEYS.NEWS, { settings: { alerts_only: true } });
  assert.equal(byType(c, 'card-list').items.length, 1);
});

test('town_news says when the town hall has no alert', async () => {
  const { gladys, client } = await setup({ connect: false });
  client.news = [rawNews()];
  await gladys.connect();
  const c = await content(gladys, WIDGET_KEYS.NEWS, { settings: { alerts_only: true } });
  assert.equal(byType(c, 'card-list'), undefined);
  assert.equal(
    c.components.find((x) => x.variant === 'body').text.en,
    'No alert from the town hall.',
  );
});

test('town_events lists the upcoming events', async () => {
  const { gladys } = await setup();
  const c = await content(gladys, WIDGET_KEYS.EVENTS, { language: 'fr' });
  const [item] = byType(c, 'card-list').items;
  assert.equal(item.title, 'Concert de la chorale');
  assert.equal(item.subtitle, '5 déc., 19:30 · Place de l’Église');
  assert.equal(byType(c, 'status').items[0].value, '5 déc., 19:30');
});

test('the widgets ask for the configuration before a town is chosen', async () => {
  const { gladys } = await setup({ config: {} });
  const c = await content(gladys, WIDGET_KEYS.EVENTS);
  assert.match(c.components[0].text.en, /Choose your town/);
});

test('the widgets say when IntraMuros is unreachable', async () => {
  const { gladys, client } = await setup({ connect: false });
  client.fail = true;
  await gladys.connect();
  const c = await content(gladys, WIDGET_KEYS.NEWS);
  assert.match(c.components.find((x) => x.variant === 'body').text.en, /unreachable/);
});

test('the refresh button reads the feeds and answers a toast', async () => {
  const { gladys, client } = await setup();
  const calls = client.calls.length;
  const ack = await gladys.fake.widgetAction(WIDGET_KEYS.EVENTS, 'refresh');
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.fr, 'Actualités mises à jour.');
  assert.equal(client.calls.length, calls + 2);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('an unknown widget action fails', async () => {
  const { gladys } = await setup();
  const ack = await gladys.fake.widgetAction(WIDGET_KEYS.NEWS, 'nope');
  assert.equal(ack.success, false);
});

test('the widgets are nudged when the feeds change', async () => {
  const { gladys, client, clock } = await setup();
  const before = gladys.fake.widgetRefreshes.length;
  client.news.push(rawNews({ id: 999, published_at: '2026-11-30T09:59:00Z' }));
  clock.now += 31 * 60_000;
  await gladys.fake.poll(gladys.fake.discoveredDevices[0]);
  assert.ok(gladys.fake.widgetRefreshes.length > before);

  // Nothing changed: no nudge.
  const after = gladys.fake.widgetRefreshes.length;
  clock.now += 31 * 60_000;
  await gladys.fake.poll(gladys.fake.discoveredDevices[0]);
  assert.equal(gladys.fake.widgetRefreshes.length, after);
});
