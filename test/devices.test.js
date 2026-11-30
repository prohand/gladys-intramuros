import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { town } from '../src/devices/town.js';
import { normalizeConfig } from '../src/config.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ city_id: 1234, town_name: 'Exempleville' });

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevice, 'function');
    assert.equal(typeof bp.buildStates, 'function');
  }
});

test('no device until a town is configured', () => {
  assert.deepEqual(buildDiscoveredDevices(gladys, normalizeConfig()), []);
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API: external_id prefix,
  // known category/type, poll_frequency, the NOT NULL feature columns.
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, 1);
});

test('the external ids are built from the IntraMuros town id, never a label', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  const renamed = buildDiscoveredDevices(gladys, { ...config, town_name: 'Autre nom' })[0];
  assert.equal(device.external_id, 'ext:test-integration:town:city-1234');
  assert.equal(renamed.external_id, device.external_id);
  assert.deepEqual(
    device.features.map((f) => f.external_id),
    [
      'ext:test-integration:town:city-1234:last-news',
      'ext:test-integration:town:city-1234:last-alert',
      'ext:test-integration:town:city-1234:next-event',
    ],
  );
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[column], undefined, `${feature.external_id}: ${column}`);
      }
      assert.ok(feature.min <= feature.max);
      assert.equal(feature.category, DEVICE_FEATURE_CATEGORIES.TEXT);
      assert.equal(feature.read_only, true);
    }
  }
});

test('the town device is polled every minute (the interval is applied by the service)', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(device.should_poll, true);
});

test('findBlueprintByDevice routes the configured town only', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(findBlueprintByDevice(gladys, device, config), town);
  assert.equal(findBlueprintByDevice(gladys, device, normalizeConfig({ city_id: 9 })), undefined);
  assert.equal(findBlueprintByDevice(gladys, device, normalizeConfig()), undefined);
});

test('buildStates writes a dash for an empty feed', () => {
  const states = town.buildStates(gladys, config, { news: [], alerts: [], events: [] });
  assert.deepEqual(
    states.map((s) => s.text),
    ['—', '—', '—'],
  );
});
