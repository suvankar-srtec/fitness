# Fitness membership management

Next.js and PostgreSQL application for company memberships, QR attendance and
fingerprint readers. Requires Node.js 26.

## QR and fingerprint integration

The fitness release preserves existing QR delivery choices, providers, company
themes, accounts and membership history. Fingerprint features add company-scoped
reader assignment, remote enrollment, attendance, encrypted backup, explicit
manual copies and acknowledged device removal. Face enrollment is paused and
is excluded from this release.

A registration remains open while the required QR delivery choice is completed,
so its verified fingerprint ticket is not cancelled before the member is saved.
Device dispatch and acknowledgements determine enrollment and copy status; a
queued command alone does not establish success.

## Development

Keep the PostgreSQL connection and delivery-provider credentials in ignored local
environment files. Install the locked dependencies with npm ci, run npm run dev
for development, npm test for tests, and npm run build for a production build.
Passwords and tokens must not be committed, logged or exposed through public
environment variables.

For a new empty database, choose INITIAL_SUPERADMIN_PASSWORD privately before
running db:setup. No default password is published or assigned. Existing accounts
retain their password hashes. Database setup and imports are not deployment
steps for an existing production database.

## VPS release

See [the existing fitness PM2 deployment](deploy/vps/FITNESS-BIOMETRIC-PM2.md).
Build and verify a candidate alongside the running service. Preserve and verify
a database backup before applying reviewed additive migrations. Reuse the VPS's
existing fitness-specific Node 26 interpreter; leave other PM2 applications alone.

The website and ADMS receiver are separate services. Reader connections contain
their API origin; changing APP_URL does not migrate those connections. Verify the
correct company, database, serial and receiver acknowledgement before changing
terminal settings. Preserve receiver databases and their adjacent encryption keys
together.

See [receiver deployment](deploy/cloud-adms/README.md) and
[local receiver operation](deploy/ADMS-local-receiver.md) for transport details.
Physical enrollment, attendance, copy and deletion require controlled device tests.
A prepared branch or passing synthetic tests do not establish a completed VPS
cutover or immediate offline gate denial.
