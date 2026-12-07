#!/bin/bash
# Builds "Duvar Motoru.app" from host.js + the site files, into ./dist. Usage: ./build.sh
set -e
cd "$(dirname "$0")"
./tools/make-library.sh >/dev/null
cp engine/portrait.js wallpapers/_user/portrait.js
APP="dist/Duvar Motoru.app"
rm -rf "$APP"; mkdir -p dist
osacompile -l JavaScript -s -o "$APP" host.js
P="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "$P"
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string com.duvarmotoru.app" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.duvarmotoru.app" "$P"
/usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string Duvar Motoru" "$P" 2>/dev/null || true
mkdir -p "$APP/Contents/Resources/site"
cp gallery.html library.js "$APP/Contents/Resources/site/"
mkdir -p "$APP/Contents/Resources/site/wallpapers"
for d in wallpapers/*/; do id=$(basename "$d"); case " $SKIP_IDS " in *" $id "*) continue;; esac; if [ -f "$d/meta.json" ] || [ "${id#_}" != "$id" ]; then cp -R "$d" "$APP/Contents/Resources/site/wallpapers/$id"; fi; done
if [ -f icon.icns ]; then cp icon.icns "$APP/Contents/Resources/applet.icns"; rm -f "$APP/Contents/Resources/Assets.car"; /usr/libexec/PlistBuddy -c "Delete :CFBundleIconName" "$P" 2>/dev/null || true; fi
codesign --force --deep --sign - "$APP"
echo "built: $APP"
