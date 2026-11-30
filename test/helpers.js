// Wires the integration (src/app.js) to the SDK's fake Gladys, a fake
// IntraMuros client and an in-memory storage, with a controllable clock.

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { createMemoryStorage } from '../src/storage.js';
import { NOW, createFakeClient } from './fixtures/intramuros.js';

export const TOWN_CONFIG = { city_id: 1234, town_name: 'Exempleville' };

export async function setup({ config = TOWN_CONFIG, client, storage, connect = true } = {}) {
  const gladys = createFakeGladys({ config });
  const fakeClient = client ?? createFakeClient();
  const memory = storage ?? createMemoryStorage();
  const clock = { now: NOW };
  const app = registerHandlers(gladys, {
    client: fakeClient,
    storage: memory,
    now: () => clock.now,
  });
  if (connect) {
    await gladys.connect();
  }
  return { gladys, client: fakeClient, storage: memory, clock, ...app };
}

export function townDevice(gladys) {
  return gladys.fake.discoveredDevices[0];
}
