# Verification record

Checked the production editor on macOS with Node.js 22.22.2, Chrome through Playwright, Python 3.9.0 and Python 3.12. Browser tests use fresh profiles.

## GitHub Pages artwork loading

| Command or check | Result |
| --- | --- |
| GitHub Actions run for `bdc49a5`, Playwright against the published site | Build and deployment succeeded. The original editor requested all 728 images under `/IsoTiTor/`. Three PNG requests returned HTTP 503 with HTML responses. Individual retries of all three returned HTTP 200 and bytes identical to the local images. The reason for the server errors is unknown. |
| `node --import tsx --test --test-name-pattern='limits concurrent\|temporary HTTP\|stops retrying' tests/pages.browser.ts` before the fix | All three regressions reproduced. Chrome counted 728 simultaneous requests. The editor stopped after the first failure. |
| `npm run build:pages`, `npm run test:pages` | All six browser checks passed, including the three regressions. The suite limits concurrent requests to 12, injects temporary and persistent HTTP 503 responses, checks recovery and checks the failed image URL when retries run out. |
| Local preview under `/sample-repository/` with temporary 503 responses for the same three paths | The editor opened with 728 distinct successful images in 731 requests. Only the three affected images needed a second request. |
| Playwright with the local JavaScript bundle and live GitHub Pages images | Chrome loaded all 728 distinct PNGs with a peak of 12 outstanding requests. Both examples opened and the warehouse routes played. This check did not publish the updated code. |
| `npm run typecheck`, `npm test`, `npm run build`, `diff -qr`, `cmp` | Passed 91 unit tests and the local build. The built tiles, notices and Pages license matched the source files. |
| `npm run test:media`, `npm run test:editor`, `npm run test:projects`, `npm run test:warehouse` | Passed 10 media checks, 9 drawing checks, editor interactions, downloads, project migration, parallel editing, artwork isolation, warehouse installation and playback on desktop and mobile layouts. |
| `git status --short --branch`, `git diff --stat`, `git diff`, `git diff --check`, `rg` | Reviewed the loader, Pages tests and this record. No whitespace errors, unfinished handlers or suppressed type checks were found in the changes. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and the same command with `python3.12` | All 13 tests passed on each interpreter. |
| `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" tools/pages.ts index.html tsconfig.json package.json` | Passed. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `actionlint .github/workflows/pages.yml`, `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict` with a temporary cache on `main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |

## Isometric Tiles and GitHub Pages

| Command or check | Result |
| --- | --- |
| `node --import tsx --test tests/catalog.test.ts`, `node --import tsx tests/editor.browser.ts`, Python server and launcher tests | The original README lacked the full index and the original editor and launcher still reported the previous name. The updated versions passed these checks. |
| `node --import tsx --test tests/pages.browser.ts` | Serving the original build below a repository path reproduced root-level requests for CSS, JavaScript and the logo. The first Pages layout clipped the menu at 320 px. All three checks passed after the path and layout fixes. |
| `npm ci --include=dev`, `npm run typecheck`, `npm test`, `npm run build`, `npm run build:pages` | A clean copy installed from the local npm cache. All 91 unit tests passed, including the 182 design names and six illustrated groups. Both output directories matched those from the working directory. |
| `npm run test:pages` | Chrome requested all 728 PNGs under a repository path. Both examples opened. Playback, new projects, validation, JSON downloads, reimport, reload and narrow screens passed. IndexedDB and localStorage stayed empty. |
| `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist-pages` and Playwright | Verified the standalone preview at the site root, the third-party notices link, the native warning on reload, cancelling the reload, downloading from the replacement dialog and reloading afterward. |
| Playwright in a fresh profile against both builds | Added a layer in the Pages warehouse, downloaded it, opened the file locally, reloaded and compared the local download. The full JSON matched. Checked header and menu bounds from 320 to 1,440 px. |
| `npm run test:media`, `npm run test:editor`, `npm run test:projects`, `npm run test:warehouse` | Passed 10 media tests, 9 drawing tests, editor interactions, downloads, project migration, parallel editing, storage, warehouse installation and route playback. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and the same command with `python3.12` | All 13 tests passed on each interpreter. |
| `./start.sh`, `curl`, `cmp` | A clean copy installed dependencies and built the app. After allowing loopback access the launcher served the matching HTML, third-party notices and a factory image. |
| `npm run generate:tiles`, `diff -qr`, `cmp` | Rebuilding in a disposable copy reproduced all 472 expansion views and the expansion catalog. All 256 factory PNGs were present in the Pages build. Both builds contained the exact notices. Pages also included the root license. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `actionlint .github/workflows/pages.yml` | Passed. No GitHub deployment was run from this workspace. The live repository settings, hosted runner and published URL remain unverified. |
| `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" tools/pages.ts index.html tsconfig.json package.json` | Passed after formatting the project menu and Pages test. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict` with a temporary cache on `main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| `git status --short --branch`, `git diff --stat`, `git diff --no-index`, `rg`, Node link checks | No Git metadata in the workspace. Used a pre-edit snapshot to review the changes. All 25 relative links in the README and editing guide resolved. |

## Exact duplicates and floor seams

The original build placed three copies after three stamps. Drawing gravel toward the back exposed the shaded sides of the tiles. Chrome reproduced the issue with the grid visible. The same two seven-cell rows at 120% zoom now show matching edges. The faint boundary visible in the original forward stroke remains.

| Command or check | Result |
| --- | --- |
| `node --import tsx --test tests/drawing.browser.ts` | Four placement checks failed before the change, followed by the new gravel comparison. All nine checks passed after the fix. The comparison covers a right-drag, a reverse brush preview, the occupied cursor after release and reverse stamps. |
| `node --import tsx --test --test-name-pattern='ground exports' tests/media.browser.ts`, repeated with `--test-name-pattern='ground exports\|nearer gravel'` | The exports differed and the rear tile was picked. The second command passed both checks after the change. |
| `node --import tsx --test tests/project.test.ts`, `npm test` | 9 project checks and 89 total unit tests passed. Covered implicit blue, the resolved stroke angle, same-cell variants, prop order and immutable stacks. |
| `npm run typecheck`, `npm run build`, `diff -qr public/tiles dist/tiles` | Passed. The Python server at 127.0.0.1 served the rebuilt page. Verified with `curl --fail --silent --show-error` and `cmp` after the sandbox blocked the initial loopback request. |
| `npm run test:media`, `npm run test:editor` | Passed 10 media checks, 9 drawing checks and the complete editor interaction suite, including a 10,000-tile scene. Reversing the mixed floor produced identical PNG bytes and preserved the layer array. |
| `npm run test:projects`, `npm run test:warehouse` | Storage, parallel editing, project management, warehouse installation and route playback passed. |
| `node --input-type=module` with Playwright, `cmp` | Captured both stroke directions before and after the change. The two corrected captures were byte-identical across builds. Imported eight placements including an existing duplicate, reloaded and attempted another stamp. The JSON retained all eight placements in the same order, Undo remained disabled and both orders exported identical 40,819-byte PNGs. |
| `node --import tsx --input-type=module -e` with ordering assertions | All 5,040 permutations of five ground tiles and two props retained ground depth, same-cell stack order and relative prop order. |
| `python3 -m unittest discover -s tests -p 'test_*.py'`, `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 checks passed on each interpreter. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed after formatting `src/drawOrder.ts` and `tests/media.browser.ts` with Prettier. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict` with a temporary cache on `main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| `git status --short`, `git diff --stat`, `diff -ruN`, `rg`, `shasum -c` | No Git metadata was available to distinguish tracked files or prior edits. Compared against a pre-edit snapshot. No unfinished code or suppressed errors found. The build replaced the bundle and HTML as expected. All 1,013 original files under the kit, public assets and docs matched their checksums. |

Browser verification used isolated Chrome profiles. Built-in ground surfaces in different cells follow projected depth, which can move a rear slab behind a prop. Other designs keep their relative order. Imported artwork has no ground classification.

## Pointer controls and IoT overlays

The editor uses ⌘ + left-drag for temporary panning and the right button to draw with the highlighted tile. [Warehouse signals](docs/warehouse-overlays.json) is a separate, importable project with ten static markers on a new top layer. The [PNG](docs/warehouse-overlays.png) comes from Export image.

| Command or check | Result |
| --- | --- |
| `node --import tsx --test tests/drawing.browser.ts` | All four checks failed against the earlier build and passed after the change. Translated the camera three grid steps and stamped at the new origin. Checked modifier release, focus changes, the hand cursor, rotated purple tube copies, interpolation, single-step undo, deselection and canvas-only menu suppression. |
| `node --import tsx --test tests/{expansion,library}.test.ts` | Three checks initially failed on the count, missing category and missing search terms. All ten checks passed after generation. |
| `node --import tsx --test tests/overlays.test.ts` | Failed before the renderer existed. Two image tests then passed. The project test failed on the missing sample file. All three passed with the downloaded JSON, including the original twelve layers, each marker's equipment cell and four delivery routes. |
| `npm run generate:tiles` twice, `LC_ALL=C LANG=C shasum -c` with pre-edit and regenerated file lists, `diff -qr public/tiles dist/tiles` | All 432 existing expansion images and 524 kit files matched the pre-edit checksums. Repeating generation reproduced 472 images and the catalog. The production files matched the source images. |
| `node --import tsx --input-type=module` with fast-png and the overlay renderer | Every one of the 40 published views decoded to the same 512 × 512 RGBA bytes as the generator. Inspected upright symbols at native size and over a gateway, server and pallet carrier at a 128 px tile width. |
| `curl --fail --silent --show-error` and `cmp` against the local server | The served home page matched the latest build and the default Wi-Fi marker matched its published PNG. The sandboxed connection check initially failed. The authorized local check returned HTTP 200. |
| `npm run typecheck`, `npm test`, `npm run build` | Passed strict compilation, 86 unit tests and the production build. |
| `npm run test:editor` | The original build failed to draw the right-button belt stroke. The rebuilt suite passed four gesture tests and the editor flow, including stacking shortcuts, locked and hidden layers, undo/redo, all ten overlay cards, a rotated marker over a gateway, hiding its layer to reproduce the unmarked PNG, and reloading the saved project. A repeated combined run was slow to exit after printing success. Checked the runner with `ps` and `lsof`, retried the suite independently and confirmed normal exit with status 0. |
| `npm run test:media` | Initially failed with 432 instead of 472 expansion views. Eight checks passed after generation, including loading all 256 kit views and all 472 expansion views. |
| `npm run test:projects`, `npm run test:warehouse` | Passed storage, project management, parallel editing, warehouse installation and animated route playback checks. |
| `python3 -m unittest discover -s tests -p 'test_*.py'`, `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 tests passed on each interpreter. |
| `node --input-type=module` with Playwright, `cmp` on JSON and PNG | Imported the 480-placement example, reviewed the editor, keyboard help, layer stack and export, then exercised play, pause and reset. Reopening the exact supplied file reproduced both the JSON and the 2306 × 1220 PNG byte for byte. Checked the overlay category and the temperature sensor in the inspector at 390 × 844. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| `git status --short`, `git diff --stat`, `diff -rq`, `diff -u`, `rg` and direct review | No Git metadata in the workspace. Compared source, tests and docs with a pre-edit snapshot. No unfinished handlers or suppressed errors identified in the changes. |

Browser verification covered isolated Chrome sessions on macOS. Other browser engines and physical devices were outside the checks.

## Outdoor tiles

The 30 outdoor designs bring the library to 172 built-ins. [Meadow Park](docs/meadow-park.png) uses all 30 across 169 placements on three layers. The [project file](docs/meadow-park.json) opens through Import JSON.

| Command or check | Result |
| --- | --- |
| `node --import tsx --test tests/{outdoors,expansion}.test.ts`, `node --import tsx --test tests/landscape.test.ts` | Before implementation, five checks failed on the count, categories, searches and path connections. The geometry tests could not load the missing models. Both sets passed in the final unit suite. |
| `node --import tsx --test tests/{outdoors,expansion,library,landscape}.test.ts` | The regression test for LKW caught a substring match in the path keyword “walkway”. Replaced it with “footpath”. All 14 checks then passed. Added a project-file check to the final suite. |
| `npm run generate:tiles`, `LC_ALL=C LANG=C shasum -c` against saved file lists, `diff -qr public/tiles dist/tiles` | Repeat generation matched 432 PNGs and the catalog. All 312 earlier expansion images and 524 original kit files matched their initial checksums. The production images matched the sources. |
| `npm run typecheck`, `npm test`, `npm run build` | Strict compilation, 81 tests and the production build passed. Geometry tests caught a submerged lily leaf and a hedge extending 0.32 model units outside its cell. Both were corrected. The path tests check the brush output and the open and closed edges of the rotated PNGs. |
| `npm run test:media` | The initial run counted 312 expansion views. All eight final checks passed with 432 transparent expansion views and 256 original views. |
| `npm run test:editor` | The initial count with an import was 143. The updated suite verified 173 with an import and 172 without. The two-layer park test initially affected the following single-layer tube test. Running the new scene after the tube check preserved its setup. The final suite passed category filtering, grass and oak placement, rotation, PNG export, reload and JSON comparison. |
| `npm run test:projects`, `npm run test:warehouse` | Storage, project management, warehouse upgrade and route playback suites passed. |
| `node --import tsx --input-type=module` with local Playwright and file comparisons | Checked the five filters at 390 × 844. Drew a ten-cell path and checked the corner and crossing in the download. Reviewed sheets for 0°, 90°, 180° and 270°. Reimported Meadow Park and compared its JSON download byte for byte with the supplied file using `cmp`. Checked the 1521 × 969 transparent PNG and the 1260 × 1216 tile sheet. |
| `python3 -m unittest discover -s tests -p 'test_*.py'`, `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 tests passed on each interpreter. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-outdoor.bCNXnp/mypy main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| `git status --short`, `git diff --stat`, `diff -u`, `diff -rq`, `rg` and direct review | No Git metadata was available to attribute prior changes. Compared files with a pre-edit snapshot. No unfinished handlers or suppressed errors were found in the changes. |

Browser coverage used isolated Chrome sessions and a narrow viewport. Other engines and physical mobile devices were outside the checks.

## Smart IoT Warehouse 2

The revised project has 470 placements on 12 layers. The original project file and its browser storage key remain separate. The hand-drawn orange outline was mapped to columns 0–7 and rows 6–11, and the red corner to columns and rows 0–2. The strokes are placement guides and do not appear in the export.

| Command or check | Result |
| --- | --- |
| Focused `node --import tsx --test` runs for `tests/{cartons,iot,expansion,library,smartWarehouse,routes}.test.ts` | Tests first failed on missing equipment, previous counts, previous layout and the missing fourth route. The placement tests also caught raised objects appearing underneath robot wheels in projection, and a missing middle belt run. After moving the obstacles and adding a direct branch, the focused tests passed. |
| `npm run generate:tiles` twice, `shasum -c /private/tmp/revision-before.sha`, `shasum -c /private/tmp/revision-assets.sha` with C locale | Matched all 292 earlier expansion PNGs and all 313 current entries including the catalog. Verified each new design has four PNGs in the production build. |
| `npm run typecheck`, `npm test`, `npm run build`, `diff -qr public/tiles dist/tiles` | Passed strict compilation, 74 unit tests, production build and directory comparison. The conveyor port traversal reached all 26 processing and belt tiles, one receiving door and four separate dispatch gates. All paths were clear and ended at distinct racks. |
| `npm run test:media`, `npm run test:editor` | Failed against the prior catalog with 292 expansion views and 138 designs including one imported tile. Eight media tests and the production editor suite passed after generation, including 312 expansion views, 142 built-ins, 143 with the import, four Warehouse IoT tiles and three Boxes & cartons tiles. |
| `node_modules/.bin/tsx tests/warehouse.browser.ts`, `node --import tsx tests/playback.browser.ts`, `npm run test:warehouse` | Both new checks initially timed out on the earlier build. Both final browser suites passed. Seeded an edited copy of the previous JSON and its installation marker. Verified the new project contained the requested assets, then compared the original download with the edited data. Checked four route indicators, animation, reset, pause, JSON imports and a 390 × 844 viewport. |
| `npm run test:projects` | Passed both storage and project browser suites. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 passed per interpreter. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| Inline `node --input-type=module` Playwright and `node --import tsx --input-type=module` artifact checks | Reviewed the placement of the servers, PC, loose cartons, robots and shelf rows. Downloaded JSON and a transparent 2306 × 1220 PNG through the production editor. The validated JSON matched the built-in layout after excluding fresh IDs. All four routes went through every phase, with the carrier empty and the rack loaded on each return. |
| Local Vite modules, Playwright and FFmpeg | Used the exported JSON and the actual editor playback functions for the video preview. Reviewed a frame and checked the file with `ffprobe` and `ffmpeg -v error -xerror -i docs/smart-iot-warehouse-v2.mp4 -f null -`. All 600 frames decoded at 1920 × 1080 over 24 seconds. |
| `git status --short`, `git diff --stat`, `find`, `rg` and direct review | Git metadata was unavailable. Reviewed changed files and compared catalog and image checksums. The scan found only ordinary input placeholders and their styling. The original kit had no files modified during the revision. |

Only the four pallet delivery routes animate. The remaining handling equipment, conveyor line and IT area are static. The tests used isolated Chrome profiles. They do not inspect personal browser data or test other browser engines.

## Smart IoT Warehouse, freight and robotics

| Command or check | Result |
| --- | --- |
| `npm run generate:tiles` twice, `shasum -c /private/tmp/iso-184-vehicles.baseline`, `shasum -c /private/tmp/smart-final.sha` with C locale | Matched all 184 earlier PNGs, then all 292 expansion images and the catalog across consecutive renders. |
| `npm run typecheck`, `npm run build`, `diff -qr public/tiles dist/tiles` | Strict compilation, Vite production build and comparison of the two asset directories passed. |
| `npm test` | 65 passed. Covered the truck decks, wheel guides, two-sided wall openings, robot assemblies, IoT displays, search, project validation, delivery routes, breakage and the complete transfer cycle. Traversed the 27 conveyor and processing tiles using kit ports to check the inlet and all three pickup points. |
| `npm run test:media` | 8 passed. Loaded all 256 kit views and 292 expansion views. Tested image bounds, recoloring, picking and export. |
| `npm run test:editor` | Production Chrome passed with 137 built-ins, 138 after import, freight and robot filters, placement, rotation, reload, yard and image/JSON downloads. Also exercised the existing tools, 10,000-tile scene and mobile layout. |
| `npm run test:projects` | Both IndexedDB and production project management suites passed. |
| `npm run test:warehouse` | Both production suites passed. Verified concurrent first visits, preserving legacy and current work, opening by URL, rename, edits, folder moves and deletion. Verified desktop and 390 × 844 playback, exact paused and reset pixels, resume, all four travel phases, pan, returning to Select, hiding and restoring routes, unchanged JSON and playback from a renamed JSON import. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 passed per interpreter, including launcher and server behavior. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| Inline `node --input-type=module` Playwright checks | Reviewed warehouse tile sheets and the editor on desktop and a mobile viewport. Captured the 65-tile yard PNG and downloaded the 424-tile warehouse PNG and JSON from the production server. |
| Inline `node --import tsx --input-type=module` artifact checks | Read the final JSON through the project validator. It matched the supplied warehouse after excluding fresh IDs. Found three delivery paths. Decoded the PNGs, including a transparent 2306 × 1220 warehouse. |
| Local Vite modules, Playwright and FFmpeg | Rendered the actual downloaded project at 25 fps using `deliveryFrame`, `drawLayers` and `routeState`. Inspected a rendered frame. `ffprobe` reported 375 H.264 frames at 1920 × 1080 over 15 seconds. `ffmpeg -v error -xerror -i /private/tmp/smart-warehouse.mp4 -f null -` decoded the entire clip successfully. |
| `git status --short`, `git diff --stat`, file inventory, `rg` and manual review | Git metadata was absent. Reviewed changed files, generated images and checksums directly. The unfinished-code scan found only ordinary input hints and their styling. No source artwork in the kit had a modification time during this update. |

### Test-first checks and fixes

- Focused `node --import tsx --test` runs for the new model, catalog, search, smart warehouse and route test files failed before their respective modules or new catalog entries existed. The staged browser checks caught the original 184 views and then 280 views before the final 292. The editor initially contained 111 designs including an import, then 135, before the final 138.
- The new dock tests exposed blank indoor backs. Double-sided rails, raised openings and shutter glazing resolved the failures. The robot search test also exposed an imported identifier colliding with an inherited property. The user artwork search now uses only the imported title. A diagnostic piped into `head` ended with a broken pipe and was repeated without truncating the test process.
- The first direct-link and playback checks timed out on the earlier build. A subsequent run exposed a change in canvas pixels before playback began. Repeated direct reads of the editor canvas in Chrome affected the result. The test now samples a separate canvas populated from the unchanged backing image, retaining the exact SHA-256 comparison of all pixels. Repeated captures, pause, resume and reset passed. A Pan selection test and an empty-rack search test failed before those refinements, then passed.

The clip shows the route animation and a status legend. Fixed arms, conveyors and trucks are part of the static layout. The presentation uses the local model timeline. There is no live telemetry, inventory system or traffic simulation. Checks used isolated Chrome profiles, including a mobile viewport. Other browser engines and physical mobile devices were not tested.

## Browser projects and flow tubes

| Command or check | Result |
| --- | --- |
| `npm run test:projects` | Passed both suites below against isolated Chrome storage. |
| `node_modules/.bin/tsx tests/storage.browser.ts` | Verified two IndexedDB connections starting together, simultaneous writes, stale deletion, missing files, duplicate names, independent embedded artwork, folder validation and recovery of contents on folder deletion. |
| `node_modules/.bin/tsx tests/projects.browser.ts` | Verified an old working copy with an embedded image, creation, renaming, search, preview pixels, independent tab edits and reloads, cross-tab updates, duplication, JSON download and import, scoped undo, deletion, folder actions and saving conflicting edits as a separate project. |
| `npm run test:editor` | Passed on the production server. The library had 110 designs and 111 with one imported image. Chose, rotated and recolored tubes, then tested undo, redo, JSON and reload. The existing controls and 10,000-tile export checks passed. |
| `npm run test:media` | 8 passed, including all 440 image views and color checks on real exported PNG pixels. |
| `npm test` | 33 passed. Includes 96 directional probes on the 24 tube views, arrow geometry, connections, swatch validation and serialization. |
| `npm run generate:tiles`, `shasum -c /private/tmp/isoforge-184.before` and `shasum -c /private/tmp/isoforge-png.before` with C locale | Repeated generation matched all 184 expansion images and the catalog. The original 160 expansion PNGs still matched the previous checksums. |
| `npm run typecheck`, `npm run build` and `diff -qr public/tiles dist/tiles` | Strict checks, Vite build and asset comparison passed. |
| `node --input-type=module` with inline Playwright scripts | Inspected the project browser and header at 1380 × 840 and 390 × 844. Drew orange and teal arrow paths with Command-drag. Verified the paths in the editor and project preview. Inspected the tube sheet across four rotations. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 passed per interpreter. |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `shellcheck start.sh`, `oxlint --deny-warnings src tests tools`, `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json package.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests`, `python3 -m compileall -q main.py src tests` | Passed. |
| File inventory and source review | Reviewed the changed modules and images directly. The unfinished-code search found only two input hints and their CSS. No Git baseline was available. |

### Failures resolved during this update

The original browser lacked the Projects button, collection queries, folder operations and project-specific artwork handling. Those checks failed before implementation. The initial focused tube and media tests failed without the new models and rendering. The first combined browser runs exposed an inaccessible folder label and an editor assertion that read the old workspace during asynchronous creation. Added the label and made the test wait for a different project URL and closed modal before checking the same search reset assertion. Additional tests reproduced stale project previews across tabs and ambiguous names matching the two built-in views. All these checks passed on the updated build.

The browser tests used fresh profiles and a seeded legacy record. They did not inspect any personal project data. Quota exhaustion, private browsing and browsers other than Chrome were not tested.

## Earlier launcher and tile expansion

| Command or check | Result |
| --- | --- |
| `sh -n start.sh`, `/bin/dash -n start.sh`, `/private/tmp/isoforge-shell-lint/bin/shellcheck start.sh` | Syntax and shell checks passed. The file is executable. |
| `./start.sh` | Started the production server on 127.0.0.1 port 8000. Chrome tested this instance. |
| `python3 -` with a temporary copy, npm offline cache and an ephemeral port | Started from another directory using an absolute script path containing spaces. A clean copy installed dependencies and built the app. Touching the catalog rebuilt without installing. A third run skipped both. All three served the expected page and the rotated van PNG byte for byte. |
| `python3 -m unittest discover -s tests -p 'test_*.py'` and `python3.12 -m unittest discover -s tests -p 'test_*.py'` | 13 passed on each interpreter. Includes launch without npm, missing Python, unavailable builds, stale inputs, missing tile directory and port conflicts. |
| `npm run generate:tiles` and `LC_ALL=C LANG=C shasum -c /private/tmp/isoforge-png.before` | 40 new designs rendered at four angles. Repeating the render reproduced all 160 PNG checksums. |
| `npm run typecheck`, `npm test`, `npm run build` and `diff -qr public/tiles dist/tiles` | Strict checks, 29 unit tests and the production build passed. Built images matched their sources. Tests include model dimensions, projection, occlusion, library IDs, project validation and road and pipe turns, junctions and crossings. |
| `npm run test:media` | 7 passed. Chrome checked the original 256 images, all 160 new transparent views, imports, compositing, export limits and PNG, JPEG and WebP output. |
| `npm run test:editor` | Passed on the production server. The library had 104 built-ins plus one imported asset in the import case. Each new filter returned eight designs. Placed a 90° van, saved, exported and restored its project. The 10,000-tile scene and compact controls also passed. |
| `node --input-type=module` with Playwright | Reviewed contact sheets at 0°, 90°, 180° and 270° and inspected the 1366 × 800 editor. Command-dragged separate six-cell road and pipe paths. Verified both 90° elbows in the downloaded JSON and inspected the rendered joins. |
| `oxlint --deny-warnings src tests tools` and `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" "tools/tiles/*.ts" index.html tsconfig.json` | Passed. |
| `ruff check main.py src tests`, `ruff format --check main.py src tests`, `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests` and `python3 -m compileall -q main.py src tests` | Passed for all six Python files. |
| Source inventory and unfinished-code search with `rg` | Only the asset search input hint and its CSS matched. No Git baseline was available for a diff. |

### Failures resolved during the expansion

The initial focused checks `python3 -m unittest discover -s tests -p test_start.py`, `node --import tsx --test tests/buildings.test.ts` and `node --import tsx --test tests/workshop.test.ts` failed with the script and models absent. They passed after implementation. The catalog and browser tests detected the missing designs and views. The browser count check now tests the library with and without the previously imported tile. Regression tests for an occupied port and a missing built tile directory passed after adding handling for both. Intermediate type and lint findings were corrected. The default shell locale was unavailable to `shasum`, so the checksum verification used the C locale.

## Original editor checks before the expansion

| Command or check | Result |
| --- | --- |
| `npm run typecheck` | Passed strict TypeScript checks for source and tests. |
| `npm run build` | Typecheck and production Vite build passed. |
| `npm test` | 18 passed, covering geometry, belt ports, layer and tile order, history, media bounds, imports and project validation. |
| `python3 -m unittest discover -s tests -p test_server.py` | 6 passed on Python 3.9, including TCP connection reuse and private path rejection. |
| `python3.12 -m unittest discover -s tests -p test_server.py` | The same 6 passed on Python 3.12. |
| `python3 -m compileall -q main.py src tests/test_server.py` | Passed. |
| `python3 main.py` | Served the production build and kit on 127.0.0.1 port 8000. |
| `npm run test:editor` | Passed against the Python server. Verified actual keyboard, mouse, dialog, file, autosave, reload and image download paths. A 100 × 100 tile scene exported at full width after viewport zoom. Compact controls were exercised at 390 × 844. |
| `npm run test:media` | 6 passed. Chrome decoded 256 kit images, measured imports, checked pixel colors and alpha for stacked and translucent layers, and encoded PNG, JPEG and WebP. Invalid images, size limits and conflicting asset identifiers were tested. |
| `node --import tsx --input-type=module` with inline manifest comparisons | Checked all 16,384 seven-step cardinal walks. All 114,688 traversed joins matched position, width and opposing port directions. |
| `node --input-type=module` with inline Playwright checks | Three pairs of new concurrent Chrome sessions loaded the full library and four layers without request failures or page errors. Inspected screenshots at 1440 × 900, 1280 × 720, 390 × 844 and 1366 × 800 across development and production. |
| `oxlint --deny-warnings src tests` | Passed. |
| `prettier --check --print-width 120 --no-semi "src/*.{ts,tsx}" "tests/*.ts" index.html` | Passed. |
| `ruff check main.py src tests` and `ruff format --check main.py src tests` | Passed for all five Python files. |
| `python3.12 -m mypy --strict --cache-dir=/private/tmp/isoforge-mypy main.py src tests/test_server.py` | Passed for all five Python files. |
| Source and file inventory review | The original kit was retained. No unfinished handlers or suppressed type checks were found. The only placeholder matches were the search field hint and its CSS. |

The standalone linters and formatters were run from temporary installations under `/private/tmp/isoforge-qa/node_modules/.bin` and `/private/tmp/isoforge-checks`. The latter was also used as PYTHONPATH for mypy.

## Failures encountered and resolved

- The initial unit runs failed before the grid, project, media and server modules existed. The individual checks were `node --import tsx --test tests/grid.test.ts`, `node --import tsx --test tests/project.test.ts`, `node --import tsx --test tests/media.test.ts` and the Python discovery command above. Each subsequently passed. The initial local editor test against Vite failed before the application page existed.
- The offline npm cache lacked required metadata. Installation from the npm registry succeeded. The first typecheck with incomplete modules and a later check with an unavailable icon failed. The complete production build passed.
- Regression tests exposed disconnected belt branches, zero-width SVG handling, an image identifier conflict, per-tick opacity history and search carrying over into new projects. The final suites exercise each correction.
- During development, `EDITOR_URL=http://127.0.0.1:5173/ npm run test:editor` encountered a reload mismatch and a timeout during rapid successive downloads. The editor now ties save completion to the current document. The test spaces repeated downloads and separately checks immediate reload after a save. Both passed on the production server.
- A cold start encountered a connection reset during concurrent image requests. The connection reuse test failed under HTTP/1.0 and passed after enabling persistent connections and increasing the local server's listen backlog. Subsequent cold starts passed.
- Intermediate Python lint, format and class-variable typing errors were fixed and rechecked.

## Verification limits

`git status --short` and `git diff --stat` could not run because the workspace has no Git metadata. Files were reviewed directly. There was no prior application or test suite. Browser coverage is limited to Chrome. Browser storage quotas and available canvas memory vary by device.
