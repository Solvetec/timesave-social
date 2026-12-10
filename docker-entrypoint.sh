#!/bin/sh
set -eu
# Only migrate the application's dedicated storage, never the mounted disk root.
data=${TIMESAVE_DATA_DIR:-${STORYPILOT_DATA_DIR:-/var/data/timesave}}
case "$data" in
  /var/data/timesave|/tmp/timesave) ;;
  *) echo 'TimeSave startup: unsupported data directory for ownership migration' >&2; exit 1 ;;
esac
if [ "$(realpath -m -- "$data")" != "$data" ]; then
  echo 'TimeSave startup: data directory must not traverse symlinks' >&2; exit 1
fi
mkdir -p -- "$data"
if [ "$(id -u)" = 0 ]; then
  # Include descendants even if the directory itself was already migrated.
  # Do not follow symlinks or cross filesystem boundaries.
  find -P "$data" -xdev \( ! -uid 10001 -o ! -gid 10001 \) -exec chown -h 10001:10001 -- {} +
  set -- setpriv --reuid=10001 --regid=10001 --clear-groups --no-new-privs "$@"
elif [ "$(id -u)" = 10001 ] && [ "$(id -g)" = 10001 ]; then
  set -- setpriv --no-new-privs "$@"
else
  echo 'TimeSave startup: unexpected runtime identity' >&2; exit 1
fi
# Verify access as the actual runtime identity before starting the application.
setpriv --no-new-privs true
if [ "$(id -u)" = 0 ]; then
  setpriv --reuid=10001 --regid=10001 --clear-groups --no-new-privs sh -c 'test -r "$1" && test -w "$1" && test -x "$1"' sh "$data"
else
  test -r "$data" && test -w "$data" && test -x "$data"
fi
# setpriv does not automatically replace the inherited root HOME.
export HOME=/home/appuser USER=appuser LOGNAME=appuser
# Check the actual runtime identity can traverse its own home, not /root.
if [ "$(id -u)" = 0 ]; then
  setpriv --reuid=10001 --regid=10001 --clear-groups --no-new-privs sh -c 'test -d "$HOME" && test -r "$HOME" && test -w "$HOME" && test -x "$HOME"'
else
  test -d "$HOME" && test -r "$HOME" && test -w "$HOME" && test -x "$HOME"
fi
echo 'TimeSave startup: runtime HOME configured for appuser' >&2
echo 'TimeSave startup: launching non-root application (uid 10001)' >&2
exec "$@"
