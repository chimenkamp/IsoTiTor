#!/bin/sh
set -eu

CDPATH='' cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
    echo "Isometric Tiles requires Python 3.9 or newer. Install python3 and run ./start.sh again." >&2
    exit 1
fi

page=dist/index.html
kit=isometric-factory-kit
installed=node_modules/.package-lock.json

# Python and raw kit images are served directly. Only bundled inputs require a rebuild.
needs_build() {
    [ ! -s "$page" ] || [ ! -d dist/assets ] || [ ! -d dist/tiles ] ||
        [ -n "$(find src public index.html package.json package-lock.json tsconfig.json \
            "$kit/manifest.json" "$kit/examples/factory-layout.json" \
            -type f ! -name '*.py' ! -name '*.pyc' -newer "$page" -print)" ]
}

if needs_build; then
    if ! command -v npm >/dev/null 2>&1; then
        echo "Isometric Tiles needs a build. Install Node.js 22 and npm, then run ./start.sh again." >&2
        exit 1
    fi
    if [ ! -x node_modules/.bin/vite ] || [ ! -x node_modules/.bin/tsc ] ||
        [ ! -f "$installed" ] || [ -n "$(find package.json package-lock.json -newer "$installed" -print)" ]; then
        npm ci --include=dev
    fi
    npm run build
fi

exec python3 main.py
