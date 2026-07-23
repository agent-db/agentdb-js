# Changelog

All notable changes to `@agent-db/client` are documented here. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions
follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-07-23

### Added

- Initial public release: framework-free Schema.org JSON-LD client for the full
  AgentDB API.
- Root export: `AdminClient` (pure JSON-LD in/out) plus everything in `core` and
  `admin`.
- `@agent-db/client/core` — transport types, secret redaction (`redactDeep`,
  leak heuristics), transcript contract, JSON-LD response helpers
  (`extractItems`, `findPropertyValue`).
- `@agent-db/client/admin` — `BootstrapClient` typed flows: OTP `LoginAction`,
  organizations by `additionalType`, `JoinAction`, workspace API keys, agent
  lifecycle (`regeneratePairingToken`).
- `@agent-db/client/side-apis` — agent pairing (`/api/agents/pair`) and token
  rotation (`/api/agents/token`).
- `@agent-db/client/manifest` — secret-free connection manifest build +
  `assertNoSecrets` leak guard.
- `@agent-db/client/e2e` — internal/external automated test sequences.
- Zero runtime dependencies (CI-enforced), ESM + CJS + type builds,
  HTTPS-required-outside-localhost base-URL guard.
