#!/usr/bin/env bash
# Builds dist/Quran-<version>.dmg for download from the website: dist/Quran.app (scripts/bundle-quran.sh)
# signed with a Developer ID Application certificate and the hardened runtime, notarized by Apple
# with the App Store Connect API key in ~/.appstoreconnect, and stapled.
# Nothing is uploaded anywhere except to Apple's notary service.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

IDENTITY="$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)"
if [ -z "$IDENTITY" ]; then
  echo "No 'Developer ID Application' certificate in the keychain. Create one at developer.apple.com → Certificates." >&2
  exit 1
fi

CONF="$HOME/.appstoreconnect/config.json"
KEY_ID="$(python3 -c "import json;print(json.load(open('$CONF'))['keyId'])")"
ISSUER="$(python3 -c "import json;print(json.load(open('$CONF'))['issuerId'])")"
KEY="$HOME/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8"

scripts/bundle-quran.sh
VERSION="$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)"
APP="dist/Quran.app"
DMG="dist/Quran-${VERSION}.dmg"

codesign --force --options runtime --timestamp --sign "$IDENTITY" "$APP"
codesign --verify --strict --verbose=2 "$APP"

# The disk window: background with an arrow, Quran.app on the left, Applications on the right.
STAGE="$(mktemp -d)"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
mkdir "$STAGE/.background"
python3 scripts/dmg-background.py "$STAGE/.background" crates/app/assets/fonts
tiffutil -cathidpicheck "$STAGE/.background/bg@1x.png" "$STAGE/.background/bg@2x.png" -out "$STAGE/.background/background.tiff" >/dev/null
rm "$STAGE"/.background/*.png
RW="$(mktemp -d)/rw.dmg"
hdiutil create -volname "Quran" -srcfolder "$STAGE" -fs HFS+ -format UDRW -ov "$RW" >/dev/null
rm -rf "$STAGE"
for v in /Volumes/Quran*; do [ -d "$v" ] && hdiutil detach "$v" -force >/dev/null || true; done
hdiutil attach "$RW" -readwrite -noverify -noautoopen >/dev/null
osascript <<OSA
tell application "Finder"
  tell disk "Quran"
    open
    set current view of container window to icon view
    set toolbar visible of container window to false
    set statusbar visible of container window to false
    set bounds of container window to {200, 120, 840, 548}
    set opts to the icon view options of container window
    set arrangement of opts to not arranged
    set icon size of opts to 128
    set text size of opts to 13
    set background picture of opts to file ".background:background.tiff"
    set position of item "Quran.app" of container window to {160, 190}
    set position of item "Applications" of container window to {480, 190}
    update without registering applications
    delay 1
    close
  end tell
end tell
OSA
cp ../brand/final/Quran.icns /Volumes/Quran/.VolumeIcon.icns
SetFile -a C /Volumes/Quran 2>/dev/null || true
sync
hdiutil detach /Volumes/Quran >/dev/null
rm -f "$DMG"
hdiutil convert "$RW" -format UDZO -imagekey zlib-level=9 -o "$DMG" >/dev/null
rm -f "$RW"
codesign --force --timestamp --sign "$IDENTITY" "$DMG"

xcrun notarytool submit "$DMG" --key "$KEY" --key-id "$KEY_ID" --issuer "$ISSUER" --wait
xcrun stapler staple "$DMG"
spctl --assess --type open --context context:primary-signature --verbose=2 "$DMG"
echo "$DMG"
