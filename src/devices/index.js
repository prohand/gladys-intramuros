// -----------------------------------------------------------------------------
// Device registry.
//
// IntraMuros has a single device type, the configured town (./town.js). Each
// blueprint exposes:
//   - key                                : short identifier (used in logs)
//   - deviceExternalId(gladys, config)   : the device external_id (for dispatch)
//   - buildDevice(gladys, config)        : the discovery payload sent to Gladys.
//     Every feature carries `name`, `min`, `max`, `read_only` and
//     `has_feedback`, even a text one (min: 0, max: 0)
//   - buildStates(gladys, config, snapshot): the states of a feeds snapshot
// -----------------------------------------------------------------------------

import { isConfigured } from '../config.js';
import { town } from './town.js';

export const DEVICE_BLUEPRINTS = [town];

/**
 * Build the discovery payload for Gladys: nothing until a town is configured
 * (the external ids are built from its IntraMuros id).
 */
export function buildDiscoveredDevices(gladys, config) {
  if (!isConfigured(config)) {
    return [];
  }
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/**
 * Find the blueprint that owns a given device, from its external_id. A
 * device of a town the user no longer configures matches nothing: it is not
 * polled any more.
 */
export function findBlueprintByDevice(gladys, device, config) {
  if (!isConfigured(config)) {
    return undefined;
  }
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys, config) === device.external_id);
}
