# Fitness QR and fingerprint release

Target: `mm.digigraptek.com`, `/var/www/fitness`, PM2 process `fitness`.
The existing QR build is `bf68d95`. This branch merges fingerprint support from
`32c15d2`; it excludes the later Face enrollment commits.

The existing QR delivery chooser and providers, member data, passwords, company
themes, and mobile navigation are retained. New registration keeps the fingerprint
form mounted until the QR delivery step creates the member. Escape cannot cancel
that enrollment while the required QR delivery dialog is open.

## Observed runtime

Fitness already uses `/opt/node-v26.14.0-linux-x64/bin/node` through PM2, although
the login shell defaults to Node 22.24. Use the existing Node 26 bin directory at
the front of PATH for install, build and migration commands. Do not change the
server-wide runtime or restart the other PM2 applications (`bbc`, `qr`, `srs`).
The current QR library declares Node 24 or newer. A successful build on Node 22
does not establish support for its direct runtime imports.

## Stage before replacing the running build

Fetch this branch into the existing checkout, then create an isolated worktree
under a new `/var/www/fitness-biometric-stage` directory. Leave the live checkout
and its `.next/standalone/server.js` running throughout preparation. If the staging
directory already exists, inspect it rather than overwriting or deleting it.

Copy the existing environment files privately into staging and preserve any PM2
environment overrides. Keep the exact existing database URL and service
credentials. Do not print .env files or PM2 environment dumps. Compare the
database configuration privately before running migrations; the Vercel test
database must not replace the fitness database.

Use `npm ci` and `npm run build` under Node 26 in staging. Copy `public`,
`.next/static` and required runtime configuration into the standalone layout as
needed by the existing deployment. Launch a loopback-only candidate on a free
port, separate from the running fitness process. Verify the login page,
`/api/app-version`, static assets, and a 401 response from unauthenticated
`/api/me`. Check QR and fingerprint registration with synthetic APIs locally
before a physical-reader test on the VPS.

## Database and receiver

Before applying any migration, take and verify a backup of the existing fitness
database using the installed PostgreSQL client tools. Keep backup files private.
Required additive migrations are `scripts/migrate-organization-access.mjs`,
`scripts/migrate-biometric.mjs` and `scripts/migrate-branch-phone.mjs`. Review the
installed schema first; the biometric migration includes enrollment, registry,
allocation, encrypted backup, restoration and manual-copy support. The branch
phone migration prevents new duplicates within a company branch; it does not
reset contacts or merge existing records. Do not run setup-db, seeds, account
resets or imports during this release.

Configure BIOMETRIC_APP_ORIGIN for the target website and the private wake URL,
wake token and backup encryption key. Reuse an existing backup key only when
retaining the corresponding encrypted fingerprint data. Existing encrypted
receiver connections embed their API origin; setting APP_URL does not rewrite
them. Assign and reconnect the intended readers to the correct company and
database, and confirm registry acknowledgement before changing terminal settings.

The ADMS receiver is a separate continuously running service with a persistent
data directory. Decide whether it stays on its existing host or runs on this VPS
after inspecting its current connections. Do not repoint a shared production
receiver to another database without planning those reader assignments. Back up
its SQLite databases and adjacent biometric encryption keys together. Protect
its wake/discovery WebSocket endpoints with the existing authentication, and
configure the selected public ADMS address/port on the terminal.

## Cutover and rollback

Only after candidate checks and database backup/migrations pass, retain the
previous release, install the tested standalone build at the fitness process's
configured path and restart only `fitness`. Preserve its port, environment and
Node 26 interpreter. Verify HTTPS, the exact build SHA, QR delivery, company
scoping, fingerprint enrollment, attendance, manual copy and removal. Physical
reader checks require an approved test user. Keep the old build for rollback;
do not restore an older database over newly recorded payments or attendance.

No VPS deployment or physical-reader success is implied by preparing this branch.

## Independent MM receiver

The inspected receiver `fitness-adms` belongs to biometric.digigraptek.com and a
different database. Leave that process, port 8081, configuration and persistent
data unchanged. MM uses its own process (`fitness-mm-adms`), port 8082, private
configuration `/etc/fitness-mm-adms.env` and data `/var/lib/fitness-mm-adms`.

Run `node deploy/vps/configure-mm-biometric.mjs` as root from the staged MM
directory after the additive migrations. It creates private MM keys on the VPS,
preserves the existing QR database/delivery settings, backs up configuration and
updates only MM's staged environment. It refuses to replace a missing encryption
key if encrypted templates already exist, or to repoint a different receiver.
The command does not print secret values or restart any process.

Start the dedicated receiver with the existing Node 26 interpreter and
`--env-file=/etc/fitness-mm-adms.env`. Authenticated registry mode supports zero
initial readers; unknown readers are detected but receive no commands or
attendance acknowledgement until assigned. Initial registry retries can fail
until MM's new API is exposed through the final HTTPS proxy cutover.

Include `mm-biometric-nginx.locations.conf` inside MM's HTTPS server block to
route the authenticated WebSocket endpoints to MM's receiver. Do not put a bare
location snippet directly into the top-level conf.d glob. Back up and validate
the virtual host with `nginx -t` before reloading. Raw terminal ADMS traffic uses
the separately selected public receiver port; open only that port after the
receiver is healthy and configure terminals only after the intended allocation.
