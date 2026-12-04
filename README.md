# Ninja Platform Data

Shared PostgreSQL schema, relations and data-access primitives used by the Ninja ecosystem.

**Package:** `@hanami-software/platform-data`  
**Version recorded in this branch:** `0.1.9`  
**Package metadata:** `private: true`  
**Repository:** [HanamiSoftware/Ninja-Platform-Data](https://github.com/HanamiSoftware/Ninja-Platform-Data)

## Ownership

This repository owns:

- shared database schema definitions;
- Drizzle relations and database construction;
- application migration files;
- explicitly separate test-fixture migrations and test data tooling.

It does not own application-specific Worker routes, UI behavior, identity-broker behavior or deployment configuration in consuming repositories.

## Development

Requirements: Node.js and npm.

```bash
npm install
npm run typecheck
npm run build
npm run generate
```

Useful scripts:

| Script                  | Purpose                                            |
| ----------------------- | -------------------------------------------------- |
| `build`                 | Compile TypeScript into `dist`                     |
| `typecheck`             | Type-check without emitting                        |
| `generate`              | Generate Drizzle migrations from schema changes    |
| `migrate`               | Apply the normal migration sequence                |
| `migrate:test-fixtures` | Apply the separate test-fixture migration sequence |
| `lint`                  | Run ESLint                                         |

Database configuration is read from `DATABASE_URL` via environment configuration. Never commit a connection string, password, token or populated local environment file.

## Migration separation

- Normal application migrations are generated under `migrations/` by `drizzle.config.ts`.
- The current migration journal on `main` contains entries `0000` through `0012` (`0012_anonymous_links_and_event_outbox`).
- Test-fixture migrations are generated under `test-fixtures/migrations/` by `drizzle.test.config.ts`.
- The test config uses a separate migration table, `__drizzle_test_fixtures_migrations`, so fixture setup is not silently mixed into the normal application migration sequence.

Do not run migrations against a shared or production database unless the target, migration plan, backup/rollback strategy and authorization are explicit. Prefer disposable test databases for fixtures and destructive test setup.

## Security and local configuration

- Store database credentials in the approved secret manager or local environment configuration, never in tracked files.
- Confirm the exact file is ignored by Git; do not assume that ignoring `.env` ignores arbitrary text files containing connection strings.
- Before committing, inspect `git status --short` and the staged diff.
- If a credential is exposed, rotate it at the provider first, then update the consuming repository/environment secrets and verify all consumers.
- Removing a credential file from the latest commit does not remove it from Git history. Any history rewrite requires a coordinated plan and explicit approval.

The current `.gitignore` on `main` contains the explicit rule `/staging database.txt`; this confirms the filename is ignored by repository configuration, but does not replace a local `git check-ignore` verification.

## Consuming repositories

- [NinjaURL Workers](https://github.com/HanamiSoftware/NinjaURL-URL-Shortener)
- [NinjaAuth SDK](https://github.com/HanamiSoftware/NinjaAuth-SDK)
- [NinjaURL Dashboard](https://github.com/HanamiSoftware/Ninja-URL-Dashboard)
- [NinjaURL Extension](https://github.com/HanamiSoftware/NinjaUrl-Extension)

Consumers must pin the intended versioned package artifact and update lockfiles intentionally. Do not assume that a local schema change is already present in a deployed Worker or database.


**Branch note (4 December 2026):** this repository currently exposes `main` as its default branch and no `dev` branch was found. Cross-repository documentation must identify `main` as the inspected source until a development branch is created.