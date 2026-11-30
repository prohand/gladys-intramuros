// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined` or form strings.
// -----------------------------------------------------------------------------

// Bounds of the refresh interval, in seconds: the town hall publishes a few
// items a day, polling faster would only load a free public API.
export const MIN_POLL_FREQUENCY = 300;
export const MAX_POLL_FREQUENCY = 86_400;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  // IntraMuros identifier of the town (`city_id`), found with the "Find my
  // town" action. null = not configured yet: no device, no polling.
  city_id: null,
  // IntraMuros identifier of the intercommunality (`agglo_id`), optional:
  // adds the news of the community of communes to the town's.
  agglo_id: null,
  // Name shown on the device and the widgets; the town id when empty.
  town_name: '',
  // Seconds between two reads of the IntraMuros feeds. Gladys polls at most
  // once a minute: slower intervals are applied by skipping polls (see
  // createPoller in src/devices/index.js).
  poll_frequency: 1800,
};

// A positive integer identifier, or null for an empty / invalid value.
function toId(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toPollFrequency(value) {
  const seconds = Number(value ?? DEFAULT_CONFIG.poll_frequency);
  if (!Number.isFinite(seconds)) {
    return DEFAULT_CONFIG.poll_frequency;
  }
  return Math.min(MAX_POLL_FREQUENCY, Math.max(MIN_POLL_FREQUENCY, Math.round(seconds)));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    city_id: toId(raw.city_id),
    agglo_id: toId(raw.agglo_id),
    town_name: typeof raw.town_name === 'string' ? raw.town_name.trim() : '',
    poll_frequency: toPollFrequency(raw.poll_frequency),
  };
}

/** True once the user chose a town: nothing is fetched before. */
export function isConfigured(config) {
  return config.city_id !== null;
}

/** Name of the town, as shown on the device and the widgets. */
export function townLabel(config) {
  return config.town_name || `IntraMuros ${config.city_id ?? ''}`.trim();
}
