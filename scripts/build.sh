#!/bin/sh
# Builds dist/Mitt.app from the installed Electron.
# Set ELECTRON_APP to use an Electron.app from somewhere else.
set -eu
cd "$(dirname "$0")/.."

electron="${ELECTRON_APP:-node_modules/electron/dist/Electron.app}"
out=dist/Mitt.app
if [ -z "${ELECTRON_APP:-}" ]; then
  [ -d node_modules/electron ] || { echo "Electron isn't installed. Run npm install first." >&2; exit 1; }
  node node_modules/electron/install.js # npm install leaves out the app itself; does nothing if it's there
fi
[ -d "$electron" ] || { echo "No Electron at $electron." >&2; exit 1; }

rm -rf "$out"
mkdir -p dist
cp -R "$electron" "$out"

resources="$out/Contents/Resources"
rm -f "$resources/default_app.asar"
mkdir "$resources/app"
cp -R package.json src assets "$resources/app/"
cp assets/icon.icns "$resources/mitt.icns"
mv "$out/Contents/MacOS/Electron" "$out/Contents/MacOS/Mitt"

plist="$out/Contents/Info.plist"
set_key() { plutil -replace "$1" "$2" "$3" "$plist"; }
set_key CFBundleName -string Mitt
set_key CFBundleDisplayName -string Mitt
set_key CFBundleExecutable -string Mitt
set_key CFBundleIdentifier -string com.mitt.app
set_key CFBundleIconFile -string mitt.icns
set_key CFBundleShortVersionString -string "$(plutil -extract version raw package.json)"
set_key LSUIElement -bool true # menu bar only, no Dock icon
plutil -remove ElectronAsarIntegrity "$plist" 2>/dev/null || true

codesign --force --deep --sign - "$out"
echo "Built $out"
