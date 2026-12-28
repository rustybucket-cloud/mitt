#!/bin/sh
# Builds Mitt, puts it in /Applications (replacing any older copy) and opens it.
# Without admin rights it can still update a copy you own. If there isn't one, it uses ~/Applications.
# Set INSTALL_DIR to install somewhere else.
set -eu
cd "$(dirname "$0")/.."

dir="${INSTALL_DIR:-/Applications}"
if [ -z "${INSTALL_DIR:-}" ] && [ ! -w "$dir" ] && [ ! -w "$dir/Mitt.app" ]; then
  dir="$HOME/Applications"
fi
app="$dir/Mitt.app"
binary="$app/Contents/MacOS/Mitt"

[ -n "${ELECTRON_APP:-}" ] || [ -d node_modules/electron ] || npm install
scripts/build.sh

# Copy first, so a failed copy leaves the old version in place.
# Everything happens inside Mitt.app, because only admins can add to /Applications itself.
mkdir -p "$app"
rm -rf "$app/Contents.new"
cp -R dist/Mitt.app/Contents "$app/Contents.new"

# Quit the running copy, or opening the new one would only wake the old one.
if pkill -f "^$binary"; then
  tries=0
  while pgrep -f "^$binary" >/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -le 50 ] || { echo "Mitt didn't quit. Quit it and try again." >&2; exit 1; }
    sleep 0.1
  done
fi

rm -rf "$app/Contents"
mv "$app/Contents.new" "$app/Contents"
touch "$app" # so Finder notices the change
open "$app"
echo "Installed $app"
