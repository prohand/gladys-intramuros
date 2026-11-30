// -----------------------------------------------------------------------------
// SDK wiring: registers every handler on a GladysIntegration instance. Kept
// apart from index.js so the tests run it against the SDK's fake Gladys
// (`createFakeGladys()`), with a fake IntraMuros client and an in-memory
// storage: no network, no /data.
//
// Handlers are registered BEFORE connect(), as the SDK requires.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './actions.js';
import { isConfigured, normalizeConfig } from './config.js';
import { buildDiscoveredDevices, findBlueprintByDevice } from './devices/index.js';
import { SCENE_ACTIONS } from './scenes.js';
import { createIntraMurosService } from './service.js';
import { WIDGETS, refreshWidgets } from './widgets.js';

const logger = createLogger({ name: 'app' });

// Dates written in the text states and the widgets: IntraMuros serves French
// towns.
export const TIME_ZONE = 'Europe/Paris';

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {object} deps
 * @param {ReturnType<import('./intramuros.js').createIntraMurosClient>} deps.client
 * @param {{ load(): Promise<object>, save(data: object): Promise<void> }} deps.storage
 * @param {() => number} [deps.now]
 */
export function registerHandlers(gladys, { client, storage, now = Date.now }) {
  // Current configuration (hot-reloaded via onConfigUpdated).
  let config = normalizeConfig();
  const getConfig = () => config;

  const service = createIntraMurosService({
    gladys,
    client,
    storage,
    getConfig,
    now,
    timeZone: TIME_ZONE,
    onSnapshotChanged: () => refreshWidgets(gladys),
  });

  // A first read right away, then at the refresh interval through onPoll.
  // A failure is already reported as the connection status by the service.
  async function initialRead() {
    if (!isConfigured(config)) {
      await gladys.setConnectionStatus(false, {
        en: 'Choose your town in the configuration.',
        fr: 'Choisissez votre commune dans la configuration.',
        de: 'Wählen Sie Ihre Gemeinde in der Konfiguration.',
        es: 'Elija su municipio en la configuración.',
      });
      return;
    }
    await service.refresh().catch((err) => logger.error('IntraMuros read failed', err));
  }

  // --- Discovery: Gladys asks for the list of devices -----------------------
  gladys.onScanRequest(async () => {
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  });

  // --- Polling: Gladys polls the town device once a minute ------------------
  gladys.onPoll(async (device) => {
    if (!findBlueprintByDevice(gladys, device, config)) {
      logger.debug(`onPoll ignored for ${device.external_id} (not the configured town)`);
      return;
    }
    if (service.isDue()) {
      await service.refresh();
    }
  });

  // The SDK forgets the states published for a device the user just created:
  // send them again now rather than at the next refresh.
  gladys.onDeviceCreated(async () => {
    await service.republishStates();
  });

  // --- Manifest actions (Configuration screen) ------------------------------
  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler({ client, service, getConfig }, { fields }));
  }

  // --- Scene actions ---------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(service, { fields }));
  }

  // --- Dashboard widgets -----------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) =>
      widget.get(service, { ...request, config, timeZone: TIME_ZONE }),
    );
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(service, { actionKey, params, settings }),
    );
  }

  // --- Configuration updated by the user -------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    const previous = config;
    config = normalizeConfig(newConfig);
    if (previous.city_id !== config.city_id || previous.agglo_id !== config.agglo_id) {
      // Another town: its device, its feeds, its seen items.
      service.reset();
    }
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    refreshWidgets(gladys);
    if (!service.snapshot) {
      await initialRead();
    }
  });

  // --- Connection lifecycle ---------------------------------------------------
  gladys.on('connected', async () => {
    try {
      config = normalizeConfig(await gladys.getConfig());
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
      // The nudges sent while the socket was down were dropped.
      refreshWidgets(gladys);
      if (!service.snapshot) {
        await initialRead();
      }
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
      await gladys
        .setConnectionStatus(false, {
          en: 'Initialization failed, check the integration logs.',
          fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
          de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs der Integration.',
          es: 'La inicialización ha fallado, consulte los registros de la integración.',
        })
        .catch(() => {});
    }
  });

  return { service, getConfig };
}
