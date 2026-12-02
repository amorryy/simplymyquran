#!/usr/bin/env bash
# Builds dist/Quran.app on macOS: the release binary, the 114 icon (brand/final/Quran.icns) and an
# ad-hoc signature, so it runs on the Mac that built it. No updater: it is switched off in the app.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
VERSION="$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)"
APP="dist/Quran.app"
export MACOSX_DEPLOYMENT_TARGET=11.0
cargo build --release -p bible-rs
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp target/release/bible-rs "$APP/Contents/MacOS/Quran"
cp ../brand/final/Quran.icns "$APP/Contents/Resources/AppIcon.icns"
# The MIT notice of bible-rs, which this app is built from, travels with every copy.
cp LICENSE "$APP/Contents/Resources/LICENSE-bible-rs.txt"
mkdir -p "$APP/Contents/Resources/Licenses"
cp crates/app/assets/fonts/*OFL*.txt "$APP/Contents/Resources/Licenses/"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Quran</string>
  <key>CFBundleDisplayName</key><string>Quran</string>
  <key>CFBundleIdentifier</key><string>com.simplymyquran.mac</string>
  <key>CFBundleExecutable</key><string>Quran</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleShortVersionString</key><string>${VERSION}</string>
  <key>CFBundleVersion</key><string>${VERSION}</string>
  <key>LSMinimumSystemVersion</key><string>${MACOSX_DEPLOYMENT_TARGET}</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.reference</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSRequiresAquaSystemAppearance</key><false/>
  <key>NSHumanReadableCopyright</key><string>Quran for Mac</string>
</dict>
</plist>
PLIST
plutil -lint "$APP/Contents/Info.plist" >/dev/null
codesign --force --sign - "$APP"
echo "$APP"
