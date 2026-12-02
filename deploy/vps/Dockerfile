# Build inside Linux so sharp and other native modules match the VPS.
FROM node:26-bookworm-slim AS dependencies
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS builder
COPY next.config.mjs ./
COPY app ./app
COPY lib ./lib
COPY assets ./assets
COPY public ./public
RUN npm run build

FROM node:26-bookworm-slim AS runner
WORKDIR /app
ARG APP_BUILD_SHA=unknown
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    APP_BUILD_SHA=${APP_BUILD_SHA}
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/assets/fonts ./assets/fonts
COPY --chown=node:node deploy/vps/run-reminders.mjs ./run-reminders.mjs
COPY --chmod=755 deploy/vps/entrypoint.sh /usr/local/bin/membership-entrypoint
USER node
EXPOSE 3000
ENTRYPOINT ["membership-entrypoint"]
CMD ["node","server.js"]
