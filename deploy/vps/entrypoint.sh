#!/bin/sh
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  echo 'DATABASE_URL must be configured on the VPS.' >&2
  exit 1
fi
if [ -z "${APP_URL:-}" ]; then
  echo 'APP_URL must be configured with the public HTTPS address.' >&2
  exit 1
fi
case "$APP_URL" in
  https://*) ;;
  *) echo 'APP_URL must use HTTPS.' >&2; exit 1 ;;
esac

exec "$@"
