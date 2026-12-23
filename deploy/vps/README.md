# VPS deployment: mm.digigraptek.com

This deploys the existing Next.js server and API with the same Neon database. It does not migrate, reset or seed the database. The production app runs continuously in a non-root Docker container behind the server's HTTPS reverse proxy.

Server access, public IP, operating system/control panel and DNS access are required before these files can be applied. If the VPS already hosts sites, inspect its ports and proxy configuration first. Use its existing control panel for the virtual host/certificate when applicable.

## DNS

At the authoritative DNS provider for digigraptek.com, create an A record with host `mm` and value equal to the VPS public IPv4 address. The nameservers observed on 1 December 2026 were ns1.dns-parking.com and ns2.dns-parking.com. The subdomain returned NXDOMAIN at that time. Do not change the root domain's other records.

Only add an AAAA record if the VPS has correctly configured public IPv6. Wait until public DNS resolves to the intended server before issuing its certificate.

## Runtime and secrets

Use Docker Engine with the Compose plugin. The Dockerfile installs the project's declared Node.js 26 runtime and builds Linux-native dependencies inside Linux. Docker is not required on the developer's Windows PC if building on the VPS.

Keep the repository at `/opt/membership-management`, and put runtime values in `/etc/membership-management.env`, owned by root with mode 600. Use `runtime.env.example` as a list of variable names. Do not commit the completed file or put it in a Docker build context.

- Copy the existing production DATABASE_URL unchanged, retaining its SSL settings.
- Set APP_URL to https://mm.digigraptek.com.
- Copy the current WhatsApp/email credentials if those features are required.
- The website Send via selector supports WhatsApp, Email, or Both for member registration, renewal, and Send QR. WhatsApp uses the configured WapMonkey or Cloud provider. Email uses RESEND_API_KEY and RESEND_FROM_EMAIL; APP_URL must point to the public VPS website. After saving a new member, a separate Send QR dialog offers a single Email, WhatsApp, or Both choice; registration does not send a card until confirmed. Renewal continues to validate its selected contacts/provider before saving. Resends show each selected channel result and reuse a request key to prevent duplicate sends. No database migration is required.
- Set CRON_SECRET before enabling reminders.
- Private uploaded videos still use the existing Vercel Blob store. On a VPS, provide BLOB_READ_WRITE_TOKEN explicitly rather than relying on Vercel's deployment identity. This does not move existing videos to local disk.

Do not run `db:setup`, SQLite import or account-ID migration as part of this hosting change. The current database already contains the production schema/data.

## Build and start

From the repository root on the VPS:

```sh
sudo docker compose -f deploy/vps/compose.yaml build --build-arg APP_BUILD_SHA="$(git rev-parse HEAD)"
sudo docker compose -f deploy/vps/compose.yaml up -d --wait
curl --fail http://127.0.0.1:3037/api/app-version
```

The app binds only to 127.0.0.1:3037 on the host. Its public endpoint must be the HTTPS proxy, not this port. If 3037 is already occupied, choose another loopback port consistently in Compose and the virtual host.

Install the supplied nginx.conf as a new site virtual host only after inspecting the existing server configuration. It is an HTTP bootstrap configuration; use the existing panel or Certbot to issue the domain's certificate and redirect HTTP to HTTPS. Do not test production sign-in until HTTPS works: production cookies are Secure, and camera access also requires a secure context.

Keep Host and X-Forwarded-Proto headers, preserve the application's no-store response headers, and leave proxy buffering disabled for progressive startup. Do not introduce public/CDN caching of authenticated API responses.

For subsequent deployments, build first while the existing container continues serving traffic, then run `up -d --wait`. Keep the preceding image tag available for rollback before replacing it.

## Renewal reminders

Vercel's cron configuration does not execute on a VPS. The supplied systemd service runs the existing authenticated reminder endpoint inside the container; it does not pass the secret on the command line. Its timer schedules 03:30 UTC, equivalent to 09:00 Asia/Kolkata.

Leave the new timer disabled until the previous Vercel schedule is retired, so there is one scheduler. After cutover:

```sh
sudo install -m 644 deploy/vps/membership-reminders.service /etc/systemd/system/
sudo install -m 644 deploy/vps/membership-reminders.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now membership-reminders.timer
```

Enabling this timer sends real reminder messages on schedule. Do not manually start the reminder service just to test connectivity. Use the non-mutating app-version and unauthenticated me endpoints for connectivity checks.

## Verify before cutover

1. Confirm domain DNS, valid HTTPS and automatic certificate renewal.
2. Check the login page and static assets; GET /api/me without a session must return 401.
3. Sign in and verify each role's normal dashboard and branch access. Confirm expiry/disabled-account denial is unchanged.
4. Check existing QR pass display and existing video playback. Sending messages or recording payments/attendance is a separate explicit business action, not a connectivity test.
5. Inspect container logs and request timing. A VPS does not remove database or network latency automatically.
6. Update the ignored native mobile app's websiteUrl only after https://mm.digigraptek.com is verified, then rebuild/test/install the APK. The currently installed APK continues using its existing Vercel API until rebuilt.

Keep the existing Vercel deployment available until the new website and app endpoint are verified. Cookies are scoped to their host, so users should expect to sign in on the new domain.

References: [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting), [standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output), [Docker's Next.js guide](https://docs.docker.com/guides/nextjs).

## Organization roles and features

Before starting a release with organization role settings, run `node scripts/migrate-organization-access.mjs` from the project root with the production database environment. This additive migration adds a nullable JSON setting to organization admin accounts. Existing organizations keep their current access until a superadmin saves explicit selections. Admin creation and editing include a Roles & Features panel. These settings narrow existing role permissions; branch, account status, subscription expiry and membership expiry checks still apply.
