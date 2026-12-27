# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-27

### Fixed

- Memory growth: the date formatters are now reused instead of being created again for every date, which could fill the memory of the container over time.

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-11-30

### Added

- First version of the IntraMuros integration, created from the Gladys JavaScript template.
- Town device with the latest news, the latest alert and the next event of the town hall, read from the public IntraMuros feeds at a configurable interval.
- Scene triggers "New town hall news", "New town hall alert" and "New event in the agenda".
- Scene actions "Refresh IntraMuros" and "Get the latest item".
- Dashboard widgets "Town hall news" (with an "alerts only" setting) and "Town agenda".
- "Find my town" and "Test the connection" actions in the configuration screen.
- Manifest and documentation in English, French, German and Spanish; IntraMuros cover image.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).
- Cloud transport only, and the integration is listed for France (`countries: ["FR"]`, Gladys 5.3.0 or later).

### Removed

- Template examples: demo devices, Open-Meteo weather driver, demo scene trigger, action and widget.

[Unreleased]: https://github.com/prohand/gladys-intramuros/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/prohand/gladys-intramuros/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/prohand/gladys-intramuros/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-intramuros/releases/tag/v1.1.0
