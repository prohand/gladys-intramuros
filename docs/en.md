# IntraMuros

Get in Gladys the **alerts**, **news** and **agenda** your town hall publishes on [IntraMuros](https://www.appli-intramuros.fr/).

> **Unofficial** integration, not affiliated with IntraMuros. It reads the public feeds of your town, the ones the official widget shows on town hall websites: no account, no API key. The service may change them without notice.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **IntraMuros** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Open the **Configuration** tab of the integration.
2. In the **Find my town** action, type the name of your town and run it: the matching IntraMuros towns are listed with their `city_id` and `agglo_id`.
3. Copy the `city_id` into **Town id**. Optional: copy the `agglo_id` to add the news of your intercommunality.
4. Choose a **display name** (e.g. "Town hall of Saint-Malo") and the **refresh interval** (30 minutes by default, from 5 minutes to 24 hours).
5. Save, then click **Test the connection**: the integration tells the number of news, alerts and upcoming events.

## Usage

The integration creates a **town** device, to add from the **Discovery** tab. It carries three texts, updated on every read:

- **Latest news**: the title of the town hall's latest publication;
- **Latest alert**: the title of the latest alert (a news item sent on an alert category: roadworks, water cut, weather…);
- **Next event**: the date and title of the next event of the agenda.

## Scenes and dashboards

**Scene triggers** (filterable by town):

- **New town hall news**: every new publication, alerts included. Variables: title, text, publication date, author, alert category, link, "is an alert".
- **New town hall alert**: alerts only. Variables: title, text, publication date, alert category, link.
- **New event in the agenda**: an upcoming event added to the agenda. Variables: title, text, start and end dates, address, link.

On the first read of a town, the integration learns the existing publications without triggering any scene: only the following publications trigger. Five triggers at most per type and per read.

Example: "When a new town hall alert arrives, send me a message: {{title}}".

**Scene actions**:

- **Refresh IntraMuros**: reads the feeds right away; outputs the number of news, alerts and upcoming events. It triggers no scene: the new items do at the next scheduled read.
- **Get the latest item**: the latest news, the latest alert or the next event (title, text, date, link), for the following actions, e.g. to have the agenda read out in the morning.

**Dashboard widgets**:

- **Town hall news**: the latest news, alerts flagged, with the number of alerts, the update time and a **Refresh** button. "Alerts only" setting per widget.
- **Town agenda**: the upcoming events, with the date of the next one and a **Refresh** button.

## Privacy

The integration only sends IntraMuros the town and intercommunality ids. It only stores, in its `/data` volume, the ids of the publications already seen.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-intramuros/issues).
