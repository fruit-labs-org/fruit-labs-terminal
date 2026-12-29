#!/usr/bin/env bash
# Build "Fruit Terminal.app" and pack it as a .dmg and .zip.
#
# Usage: scripts/package-mac.sh [--version X.Y.Z] [--arch arm64|x86_64] [--bin PATH] [--out DIR] [--install]
#   --arch      the Mac to build for (default: this one); x86_64 is for Intel Macs
#   --install   also copy the app to /Applications
# Signing: ad hoc unless SIGN_ID names a "Developer ID Application" identity. With NOTARY_PROFILE
# (made by `xcrun notarytool store-credentials`) the .dmg is notarized as well.
set -euo pipefail
cd "$(dirname "$0")/.."
version=""; bin=""; out="dist"; install=0; arch="$(uname -m)"
while [ $# -gt 0 ]; do
  case "$1" in
    --version) version="$2"; shift 2 ;;
    --arch) arch="$2"; shift 2 ;;
    --bin) bin="$2"; shift 2 ;;
    --out) out="$2"; shift 2 ;;
    --install) install=1; shift ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
[ -n "$version" ] || version="$(sed -n 's/^ *version: "\(.*\)".*/\1/p' package.blood | head -1)"
case "$arch" in
  arm64) target=aarch64-apple-darwin ;;
  x86_64) target=x86_64-apple-darwin ;;
  *) echo "unknown Mac: $arch" >&2; exit 2 ;;
esac
mkdir -p "$out"
if [ -z "$bin" ]; then bin="$out/fruit-terminal-$arch.bin"; blood build --release fruit.main --target "$target" -o "$bin"; fi
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
app="$work/dmg/Fruit Terminal.app"
[ "$(lipo -archs "$bin")" = "$arch" ] || { echo "$bin is not built for $arch" >&2; exit 1; }
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/Fonts"
install -m 755 "$bin" "$app/Contents/MacOS/fruit-terminal"
strip -x "$app/Contents/MacOS/fruit-terminal" 2>/dev/null || true
cp assets/fruit-terminal.icns "$app/Contents/Resources/"
cp assets/fonts/* "$app/Contents/Resources/Fonts/"
cp LICENSE LICENSE-BLOOD.txt THIRD-PARTY-NOTICES.md "$app/Contents/Resources/"
printf 'APPL????' > "$app/Contents/PkgInfo"
why="A program running inside Fruit Terminal wants to use"
cat > "$app/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Fruit Terminal</string>
<key>CFBundleDisplayName</key><string>Fruit Terminal</string>
<key>CFBundleIdentifier</key><string>online.fruitlabs.terminal</string>
<key>CFBundleExecutable</key><string>fruit-terminal</string>
<key>CFBundleIconFile</key><string>fruit-terminal</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleVersion</key><string>$version</string>
<key>LSMinimumSystemVersion</key><string>15.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.developer-tools</string>
<key>NSHighResolutionCapable</key><true/>
<key>LSAppNapIsDisabled</key><true/>
<key>NSSupportsAutomaticGraphicsSwitching</key><true/>
<key>ATSApplicationFontsPath</key><string>Fonts</string>
<key>NSHumanReadableCopyright</key><string>Copyright © 2026 Fruit Labs. MIT License.</string>
<key>NSLocalNetworkUsageDescription</key><string>Remote access lets your other devices open this terminal, only when you turn it on. Programs you run may also use the local network.</string>
<key>NSAppleEventsUsageDescription</key><string>$why other apps.</string>
<key>NSCameraUsageDescription</key><string>$why the camera.</string>
<key>NSMicrophoneUsageDescription</key><string>$why the microphone.</string>
<key>NSDesktopFolderUsageDescription</key><string>$why files on the Desktop.</string>
<key>NSDocumentsFolderUsageDescription</key><string>$why files in Documents.</string>
<key>NSDownloadsFolderUsageDescription</key><string>$why files in Downloads.</string>
<key>NSRemovableVolumesUsageDescription</key><string>$why files on a removable disk.</string>
<key>NSNetworkVolumesUsageDescription</key><string>$why files on a network disk.</string>
</dict></plist>
P
plutil -lint "$app/Contents/Info.plist" >/dev/null
if [ -n "${SIGN_ID:-}" ]; then
  codesign --force --options runtime --timestamp --sign "$SIGN_ID" "$app"
else
  codesign --force --sign - "$app"
fi
codesign --verify --deep --strict "$app"
name="Fruit-Terminal-$version-macos-$arch"
rm -f "$out/$name.dmg" "$out/$name.zip"
ditto -c -k --keepParent "$app" "$out/$name.zip"
ln -s /Applications "$work/dmg/Applications"
hdiutil create -quiet -volname "Fruit Terminal" -srcfolder "$work/dmg" -format ULFO "$out/$name.dmg"
if [ -n "${SIGN_ID:-}" ] && [ -n "${NOTARY_PROFILE:-}" ]; then
  xcrun notarytool submit "$out/$name.dmg" --keychain-profile "$NOTARY_PROFILE" --wait
  xcrun stapler staple "$out/$name.dmg"
fi
(cd "$out" && for f in "$name.dmg" "$name.zip"; do shasum -a 256 "$f" > "$f.sha256"; done)
if [ "$install" = 1 ]; then rm -rf "/Applications/Fruit Terminal.app"; ditto "$app" "/Applications/Fruit Terminal.app"; fi
ls -l "$out"
