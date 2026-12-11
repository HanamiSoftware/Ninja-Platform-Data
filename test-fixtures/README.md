# NinjaURL test fixtures

These fixtures are deliberately kept outside the default `migrations/` journal.
They are intended for a disposable development or staging database only.

## Contents

The migration creates three synthetic NinjaURL accounts:

| Fixture | Plan       | Email                                       | Link slug      |
| ------- | ---------- | ------------------------------------------- | -------------- |
| FREE    | `free`     | `ninjaurl.fixture+free@example.invalid`     | `test-free`    |
| PRO     | `pro`      | `ninjaurl.fixture+pro@example.invalid`      | `test-pro`     |
| PRO+    | `pro_plus` | `ninjaurl.fixture+pro-plus@example.invalid` | `test-proplus` |

Each account receives the NinjaURL `user` role, an active subscription for its plan,
and one link on the existing default `n2l.ink` domain.

No API keys, OAuth sessions, refresh tokens, passwords, or credentials are created.
The `auth_provider` is `ninjaurl-test-fixture`; these synthetic subjects do not match
AuthGear identities and therefore cannot sign in through the normal NinjaAuth OAuth flow.
Use real AuthGear test identities when end-to-end authentication is required.

The migration uses stable IDs and `ON CONFLICT DO NOTHING`; it does not update or delete
existing account, subscription, or link data. It also checks for identity and slug
collisions before inserting.

## Apply explicitly

The fixture migration has its own Drizzle config and migration table. It is not part
of `npm run migrate`.

Set the PostgreSQL startup option `ninjaurl.allow_test_fixtures=true` on the
`DATABASE_URL` connection used for the disposable/test database, then run:

```bash
npm run migrate:test-fixtures
```

For a URL without existing query parameters, the option can be supplied as:

```text
?options=-c%20ninjaurl.allow_test_fixtures%3Dtrue
```

If the option is absent, the migration fails closed before inserting any fixture data.

## Stato e utilizzo per la demo del 10 novembre 2026

Le fixture sono una possibile facilitazione per predisporre account FREE/PRO/PRO+ in un ambiente di test, ma **non sono un prerequisito per la demo** e non sono state validate su PostgreSQL nella documentazione di continuità dell'8 novembre.

Prima di qualsiasi applicazione:

1. Confrontare il SQL con schema effettivo, colonne, constraint, enum e journal Drizzle.
2. Eseguire la migrazione esclusivamente su un database disposable dedicato a test.
3. Verificare gli inserimenti con query di controllo e controllare che le foreign key usino `users.id`.
4. Per il login OAuth end-to-end, associare manualmente identità AuthGear di test ai record fixture soltanto dopo aver verificato formato di `auth_provider` e `auth_subject` e le collisioni. Non inserire subject reali in repository o documenti versionati.

La migrazione non crea credenziali né sessioni e non rende gli account sintetici autenticabili. Non puntare mai la fixture migration a database condivisi o di produzione. Nessuna migrazione è stata eseguita come parte della preparazione del piano demo.

## Apply the demo link entitlement matrix

The manual **Platform Data CI** workflow can optionally grant short-lived test entitlements
to the 28 existing `demo-ninjaurl-proplus-01` through `demo-ninjaurl-proplus-28` link IDs.
This is separate from the account-plan assignment and is disabled by default.

The matrix is:

| Link IDs | Entitlements |
| --- | --- |
| `demo-ninjaurl-proplus-01` – `-07` | `link.qr.customize` |
| `demo-ninjaurl-proplus-08` – `-14` | `link.deeplink` |
| `demo-ninjaurl-proplus-15` – `-21` | Both capabilities |
| `demo-ninjaurl-proplus-22` – `-28` | Neither (negative controls) |

The two separately supplied UUID link IDs are deliberately excluded. The script verifies
that the supplied owner ID belongs to `francescobiagini@hotmail.it`, all 28 links exist
and belong to that owner, and both capabilities are released NinjaURL
`link_entitlement` capabilities. It refuses conflicting existing grants and never
revokes or overwrites entitlements. Re-running is safe when the same grants are still
active and carry the script's stable source reference.

New grants use `source_type = 'admin_grant'` and expire after the configured number
of days (default 7, maximum 30). The operation is transactional and requires the
manual workflow confirmation `YES_I_CONFIRM_TEST_DATABASE`. It does not run unless
`apply_link_entitlements` is explicitly enabled.

To run it, open **Actions → Platform Data CI → Run workflow**, select the intended
branch, set **Apply link entitlements** to true, enter the owning `users.id`, keep
the expiry at the desired value, and explicitly confirm that the configured Hyperdrive
secret points to the disposable/test database. Do not run this against production.
