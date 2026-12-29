#!/bin/sh
# Redraws assets/*.png, .icns and .ico from assets/icon.svg. macOS only; needs Google Chrome.
set -eu
cd "$(dirname "$0")/../assets"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
printf '<style>*{margin:0}svg{display:block;width:1024px;height:1024px}</style>' > "$tmp/i.html"; cat icon.svg >> "$tmp/i.html"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --check-for-update-interval=8640000 --user-data-dir="$tmp/p" --default-background-color=00000000 --window-size=1024,1024 --screenshot="$tmp/1024.png" "file://$tmp/i.html" >/dev/null 2>&1 || true
# Chrome sometimes fails while closing, after the picture is written: the picture is what counts.
[ -s "$tmp/1024.png" ] || { echo "Chrome did not draw the icon" >&2; exit 1; }
mkdir "$tmp/i.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$tmp/1024.png" --out "$tmp/i.iconset/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2)); sips -z $d $d "$tmp/1024.png" --out "$tmp/i.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$tmp/i.iconset" -o fruit-terminal.icns
cp "$tmp/i.iconset/icon_256x256.png" icon-256.png
python3 - "$tmp/i.iconset" <<'P'
import struct, sys
files = [(16, "16x16"), (32, "32x32"), (256, "256x256")]
data = [open(f"{sys.argv[1]}/icon_{n}.png", "rb").read() for _, n in files]
out, at = struct.pack("<HHH", 0, 1, len(files)), 6 + 16 * len(files)
for (s, _), d in zip(files, data):
    out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(d), at); at += len(d)
open("fruit-terminal.ico", "wb").write(out + b"".join(data))
P
