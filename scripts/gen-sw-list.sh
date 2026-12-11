#!/usr/bin/env bash
# Rewrite the FILES list in sw.js from what is on disk (run before shipping).
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import pathlib, re
root = pathlib.Path('.')
files = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./icons/icon.svg"]
files += sorted(f"./{p.as_posix()}" for p in root.joinpath('js').rglob('*.js'))
body = "const FILES = [\n" + "".join(f"  '{f}',\n" for f in files) + "];"
sw = root.joinpath('sw.js').read_text()
sw = re.sub(r"const FILES = \[.*?\];", body, sw, flags=re.S)
root.joinpath('sw.js').write_text(sw)
print(f"{len(files)} files")
PY
