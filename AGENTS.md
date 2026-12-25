# LCycle: notes for coding agents

Motorcycle racing game styled as an 80s handheld LCD game. Plain JavaScript modules in `www/`,
no framework, no runtime dependencies. Electron wraps it for desktop, Capacitor for Android,
and esbuild bundles it into one HTML file for the web. See `README.md` for controls and setup.

## Commands

    npm test                          # rules, segment table, autopilot on every circuit (a few seconds)
    npm start                         # run in Electron
    npm run build:web                 # dist/web/index.html
    npm run build:desktop -- linux    # or win32, darwin; no argument builds all (slow, about 1.2 GB)
    npm run android:sync              # copy www/ into the Android project

`www/index.html` needs a web server or Electron, because browsers block modules on `file://`.
The bundled `dist/web/index.html` opens directly.

## How it fits together

`main.js` steps `Game` (`sim.js`) at a fixed 60 Hz. Sixteen times a second `segmentsFor`
(`view.js`) turns its state into a set of segment ids, and `Lcd` (`lcd.js`) draws those from
the table in `segments.js`. `controls.js` supplies `{ steer, throttle }`, each -1 to 1.
`Game` queues event names, which `main.js` passes to `Buzzer` (`audio.js`).

## Rules to keep

- **It is an LCD.** Only shapes in `SEGMENTS` may appear, each fully on or off at a fixed place.
  No smooth movement, scaling or colour changes. To show something new, add a segment, then
  light it in `view.js`. Only the printed background in `lcd.js` has colour.
- **`sim.js`, `segments.js` and `view.js` stay free of browser code**, so Node can test them.
  In `sim.js`, use `this.random()`, never `Math.random()` or the clock: races must replay from a seed.
- **Every event `Game` emits needs a tune** of the same name in `audio.js`, or `play` throws.
- **Crashes must be avoidable.** Rivals may not change lane close to the player (`nearPlayer`).
- **One upright layout for all platforms**: screen on top, controls below, centred in wide windows. The sliders are always shown and must work with two thumbs at once.
  Only the player moves them: no springing back, snapping or re-centring, including for keys.
  The one exception is a crash, which centres both. Using either in the demo starts Game A.
- **No network requests.** The page's content security policy blocks other hosts.
- `web/build.js` replaces exact strings in `www/index.html`. If you change its stylesheet, script
  or policy tags, update the build; it fails with an error if they no longer match.

## Units and signs

Distance is in metres and speed in m/s (`VMAX` 83, about 300 km/h). `x` is in lanes: 1 to 5 are
road, 0 and 6 the verges. A positive `curve` is a right-hander and pushes the bike left.

## Balance

Difficulty is set by `goal` and `pace` per circuit in `CIRCUITS`. Results are very sensitive to
`pace`: 0.015 can move the autopilot several places. The tests need it to qualify in at least 3 of
6 races per circuit in both games. It rides better than most people, so passing is not proof that
a circuit is fair. If a change breaks these tests, retune `pace` rather than loosen the test.

## Android and packaging

- `android/` is a normal source folder. Edit `MainActivity.java` and the manifest there, but not
  `app/src/main/assets/public`, which `android:sync` overwrites.
- `MainActivity` hides the system bars and blocks the edge "back" swipe, which would otherwise
  clash with the steering slider.
- Keep all `@capacitor/*` packages on the same major version. Version 9 needs Node 24; we use 8.
- `.github/workflows/build.yml` builds every version on each push and starts the Windows, macOS and
  Docker ones. Its steps also run locally: `packaging/flatpak.sh`, `packaging/windows.nsi`, `Dockerfile`.
- `version` in `package.json` is the only version number. The APK and the installer read it, and a
  release tag must match it.
- Not yet verified: the game has never been played on a real Android phone. Update this line once it has.
- `dist/` and `node_modules/` are generated. Do not edit or commit them.
