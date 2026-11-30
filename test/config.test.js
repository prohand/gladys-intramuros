import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MAX_POLL_FREQUENCY,
  MIN_POLL_FREQUENCY,
  isConfigured,
  normalizeConfig,
  townLabel,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  assert.equal(isConfigured(normalizeConfig()), false);
});

test('normalizeConfig coerces the ids coming from a form', () => {
  const config = normalizeConfig({ city_id: '1234', agglo_id: 56 });
  assert.equal(config.city_id, 1234);
  assert.equal(config.agglo_id, 56);
  assert.equal(isConfigured(config), true);
});

test('normalizeConfig drops invalid ids', () => {
  for (const value of ['', 'abc', 0, -3, 1.5, null]) {
    assert.equal(normalizeConfig({ city_id: value }).city_id, null, `city_id ${value}`);
  }
});

test('normalizeConfig bounds the refresh interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, MIN_POLL_FREQUENCY);
  assert.equal(normalizeConfig({ poll_frequency: 1e9 }).poll_frequency, MAX_POLL_FREQUENCY);
  assert.equal(
    normalizeConfig({ poll_frequency: 'x' }).poll_frequency,
    DEFAULT_CONFIG.poll_frequency,
  );
});

test('townLabel prefers the display name, then the town id', () => {
  assert.equal(townLabel(normalizeConfig({ city_id: 12, town_name: '  Mairie  ' })), 'Mairie');
  assert.equal(townLabel(normalizeConfig({ city_id: 12 })), 'IntraMuros 12');
});
