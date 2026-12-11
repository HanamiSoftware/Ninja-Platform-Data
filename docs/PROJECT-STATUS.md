# Ninja Platform Data — Project Status

**Reviewed:** 4 December 2026  
**Repository:** `HanamiSoftware/Ninja-Platform-Data`  
**Branch:** `docs/doc-align-2026-12-04` (created from `main`; source baseline `4446bd71e027094286e94b15a6f54bf0d8c40ca1`)  
**Package version in package.json:** `0.1.9`

## 1. Repository responsibility

This repository owns the shared PostgreSQL schema, Drizzle relations, database construction and migration artifacts consumed by Ninja ecosystem services.

It does not own application API behavior, browser UI, authentication SDK behavior or the identity broker.

## 2. Current source snapshot

| Item                          | Observed state                                                         |
| ----------------------------- | ---------------------------------------------------------------------- |
| Package                       | `@hanami-software/platform-data` (`private: true` in package metadata) |
| Version                       | `0.1.9`                                                                |
| Module format                 | ESM                                                                    |
| Build output                  | `dist/index.js`, declarations in `dist/index.d.ts`                     |
| Package file allowlist        | `dist`, `migrations`, `README.md`                                      |
| Database connection           | `DATABASE_URL` from environment configuration                          |
| Normal migration output       | `migrations/`                                                          |
| Test-fixture migration output | `test-fixtures/migrations/`                                            |
| Fixture migration table       | `__drizzle_test_fixtures_migrations`                                   |

The package metadata includes `README.md` in its file allowlist. This branch adds the missing root README so the package metadata and repository contents agree.

## 3. Migration and test-fixture boundaries

The current normal migration journal contains 13 ordered entries, from `0000_bored_goblin_queen` through `0012_anonymous_links_and_event_outbox`. This is repository state only; it does not prove that any target database has applied migration `0012`.

- `drizzle.config.ts` generates the normal migration sequence in `migrations/`.
- `drizzle.test.config.ts` uses a separate output directory and migration table for test fixtures.
- Fixture migrations must not be mixed into the normal application migration sequence.
- Prefer disposable test databases for fixture setup and migration validation.
- Never run test-fixture migrations against production or a shared database.

The presence of a migration file is not proof that it has been applied to a target database. Record target environment, commit, migration identifiers and result when validating migration state.

## 4. Credential exposure follow-up

A test database connection string was committed in an earlier Git revision and the file was later removed from the current main branch. The file's removal does not erase historical Git objects.

Francesco reports that Neon suspended the affected test databases pending password rotation. At the time of this review, the new password had not yet been set.

Required closure steps are tracked in the NinjaURL [Project Control Room](https://github.com/HanamiSoftware/NinjaURL-URL-Shortener/blob/dev/docs/PROJECT-CONTROL-ROOM.md):

1. Rotate the test database password in Neon.
2. Update the shared repository/environment secret consumed by the Workers.
3. Verify every intended consumer.
4. Confirm the local credential file is ignored and absent from future commits.
5. Consider Git history cleanup only as a separate coordinated operation with explicit approval.

No credential value is reproduced here.

### .gitignore finding

The inspected `.gitignore` on `main` contains the explicit rule `/staging database.txt` in addition to `.env`. The previous finding that the rule was absent is superseded. A local `git check-ignore` execution was not part of this remote source inspection.

## 5. Dependency and release discipline

- Consuming Workers must use an explicit versioned package artifact.
- Review the package tarball contents after build; do not infer package correctness from source files alone.
- Review Drizzle Kit compatibility before changing its major/minor version or migration tooling.
- Update package metadata, lockfiles and migration documentation together.
- No database migration, package publish, merge or deployment is included in this documentation task.

## 6. Current documentation task

This branch adds:

- a root README describing package purpose, scripts, migration separation and security rules;
- this status document recording the package snapshot and outstanding credential hygiene.

No schema, migration, runtime source or database was changed.


## 7. Branch and cross-repository alignment — 4 December 2026

The repository has no `dev` branch at the time of review; `main` is the default and inspected branch (`4446bd71e027094286e94b15a6f54bf0d8c40ca1`). The package version is `0.1.9`, and the normal migration journal ends at `0012_anonymous_links_and_event_outbox`. The package metadata is `private: true`.

The `.gitignore` rule `/staging database.txt` is present. This closes the earlier documentation finding about the missing rule, but does not establish that a local working copy or every credential-bearing file is ignored.

No migration was applied, no database was queried, and no package was published as part of this documentation alignment.