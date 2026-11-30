# IntraMuros

Alertes, actualités et agenda de votre mairie sur IntraMuros, dans Gladys (non officiel).

_Unofficial IntraMuros integration for Gladys Assistant: the alerts, news and events your town hall publishes on [IntraMuros](https://www.appli-intramuros.fr/) — a town device, scene triggers and actions, dashboard widgets. Not affiliated with IntraMuros._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-intramuros/issues).

## Install

From Gladys: **Integrations** → external integrations store → **IntraMuros** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-intramuros · Open in a codespace: https://codespaces.new/prohand/gladys-intramuros

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-intramuros:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
