#!/usr/bin/env bash
# Build Fruit Terminal for Linux and pack it as .tar.gz and .deb.
#
# Usage: scripts/package-linux.sh [--version X.Y.Z] [--bin PATH] [--out DIR]
#   --bin   pack an existing binary instead of building one
# Needs: blood, clang 19+, lld, patchelf, wgpu-native v29 in /usr/local, and dpkg-deb for the .deb.
set -euo pipefail
cd "$(dirname "$0")/.."
version=""; bin=""; out="dist"
while [ $# -gt 0 ]; do
  case "$1" in
    --version) version="$2"; shift 2 ;;
    --bin) bin="$2"; shift 2 ;;
    --out) out="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
[ -n "$version" ] || version="$(sed -n 's/^ *version: "\(.*\)".*/\1/p' package.blood | head -1)"
case "$(uname -m)" in
  x86_64) arch=x86_64; deb=amd64 ;;
  aarch64|arm64) arch=arm64; deb=arm64 ;;
  *) echo "unsupported processor: $(uname -m)" >&2; exit 1 ;;
esac
mkdir -p "$out"
if [ -z "$bin" ]; then
  bin="$out/fruit-terminal.bin"
  blood build --release fruit.main -o "$bin"
fi
name="fruit-terminal-$version-linux-$arch"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
root="$work/$name"
mkdir -p "$root/bin" "$root/lib/fruit-terminal" "$root/share/applications" "$root/share/doc/fruit-terminal"
install -m 755 "$bin" "$root/bin/fruit-terminal"

# The GPU library is not in any distribution, so it travels with the app.
wgpu="${WGPU_LIB:-/usr/local/lib/libwgpu_native.so}"
[ -f "$wgpu" ] || { echo "missing $wgpu (set WGPU_LIB)" >&2; exit 1; }
install -m 644 "$wgpu" "$root/lib/fruit-terminal/libwgpu_native.so"
patchelf --set-rpath '$ORIGIN/../lib/fruit-terminal' "$root/bin/fruit-terminal"

for f in LICENSE LICENSE-BLOOD.txt THIRD-PARTY-NOTICES.md README.md; do
  [ ! -f "$f" ] || install -m 644 "$f" "$root/share/doc/fruit-terminal/$f"
done
if [ -f assets/icon-256.png ]; then
  install -D -m 644 assets/icon-256.png "$root/share/icons/hicolor/256x256/apps/fruit-terminal.png"
fi
# Open-licence fonts offered in Settings.
install -d "$root/share/fonts/truetype/fruit-terminal"
install -m 644 assets/fonts/* "$root/share/fonts/truetype/fruit-terminal/"
cat > "$root/share/applications/fruit-terminal.desktop" <<'D'
[Desktop Entry]
Type=Application
Name=Fruit Terminal
Comment=Run all your coding agents in one fast terminal
Exec=fruit-terminal
Icon=fruit-terminal
Terminal=false
Categories=System;TerminalEmulator;Development;
Keywords=shell;prompt;command;terminal;agents;
D
tar -C "$work" --owner=0 --group=0 -czf "$out/$name.tar.gz" "$name"

if command -v dpkg-deb >/dev/null; then
  d="$work/deb"; mkdir -p "$d/usr" "$d/DEBIAN"
  cp -r "$root/." "$d/usr/"
  cat > "$d/DEBIAN/control" <<D
Package: fruit-terminal
Version: $version
Architecture: $deb
Maintainer: Fruit Labs <https://fruitlabs.online>
Section: utils
Priority: optional
Depends: libc6, libwayland-client0, libxkbcommon0, libxcb1, libxcb-randr0, libfreetype6, libharfbuzz0b, libfontconfig1, libdbus-1-3, libvulkan1
Recommends: mesa-vulkan-drivers
Provides: x-terminal-emulator
Description: Fast GPU terminal for running many coding agents
 Sessions, groups, agent status, remote access and a local MCP server.
D
  dpkg-deb --root-owner-group --build "$d" "$out/fruit-terminal_${version}_$deb.deb" >/dev/null
fi
(cd "$out" && for f in "$name.tar.gz" "fruit-terminal_${version}_$deb.deb"; do [ ! -f "$f" ] || sha256sum "$f" > "$f.sha256"; done)
ls -l "$out"
