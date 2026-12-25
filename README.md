# LCycle

A motorcycle racing game in the style of an 80s handheld LCD game, for Windows, Linux, macOS, Android and the web.

## Playing

You start each three-lap race in 20th place. During the countdown the POSITION display shows
the goal: finish at least that high to reach the next round. Chevrons warn of bends; the more
chevrons, the sharper the bend and the more you need to brake. Hitting another bike, or the
barrier at speed, is a miss. Three misses in one race end the game. Game B has faster, less
predictable rivals.

| | Keyboard | Touch or mouse |
|---|---|---|
| Steer | Left / Right or A / D | left slider |
| Throttle, brake | Up / Down or W / S (Space also brakes) | right slider, up / down |
| Start game A, B | 1, 2 | Game A, Game B |
| Pause, sound | P or Esc, M | Pause, Sound |
| Full screen | F11 (Windows, Linux) | |

The sliders stay where you leave them. The driving keys move the same sliders: hold a key to slide,
let go to leave it there. Near the middle means straight ahead, or no throttle or brake.
A crash stops the bike and puts both sliders back in the middle.

A lit button is on: the game being played, pause, or sound.

Until you start, the game plays a demo by itself, with DEMO flashing. Moving a slider or pressing
a driving key starts Game A.

## Desktop

Needs Node.js 22 or later.

    npm install
    npm start                          # run from source
    npm run build:desktop              # all systems, into dist/
    npm run build:desktop -- win32     # or just one: win32, linux, darwin

Each folder in `dist/` is a complete app. The builds are not signed, so Windows SmartScreen
will warn, and macOS will refuse to open the app until you sign it locally on the Mac:

    xattr -cr LCycle.app && codesign --force --deep --sign - LCycle.app

Move the macOS build with `tar`, which keeps the symbolic links inside the app.

## Web

    npm run build:web

This writes `dist/web/index.html`, a single file with everything inside. Open it in a browser,
or put it on any web host. It has the same sliders on phones and tablets.

## Android

Needs Android Studio, which includes the SDK and a suitable JDK.

    npm run android:sync     # copy www/ into the Android project; repeat after changes
    npm run android:open     # open in Android Studio, then press Run

For an APK without the IDE, set `JAVA_HOME` to JDK 21 and `ANDROID_HOME` to the SDK, then run
`./gradlew assembleDebug` in `android/`. The APK is written to `android/app/build/outputs/apk/debug/`.

## GitHub builds

`.github/workflows/build.yml` builds everything on each push to `main`, each pull request, and by
hand from the Actions tab. Downloads are under "Artifacts" on the run's page.

| Download | What it is |
|---|---|
| `android` | APK, signed with a debug key |
| `windows` | Installer; needs no administrator rights |
| `linux-flatpak` | `flatpak install --user LCycle.flatpak`, then `flatpak run com.lcycle.game` |
| `mac` | Zipped apps for Apple Silicon (`arm64`) and Intel (`x64`) |

The web version is pushed as a Docker image to `ghcr.io/cdonges/lcycle` (not for pull requests):

    docker compose up -d              # sample docker-compose.yml, serves http://localhost:8080
    docker compose up -d --build      # the same, built from this folder

To make a release, set `version` in `package.json`, commit, and push a matching tag such as
`v0.0.1`. That creates a GitHub release with all the files.

Nothing is signed with a paid certificate, so Windows and macOS warn on first start. On a Mac, use
System Settings > Privacy & Security > Open Anyway. Each APK build has a new debug key, so uninstall
the old app before installing a newer APK.

## Code

- `www/js/sim.js`: rules, circuits, rivals and the demo autopilot. No browser code, so it runs in tests.
- `www/js/segments.js`: the fixed table of every shape on the LCD.
- `www/js/view.js`: picks which segments are on for the current game state.
- `www/js/lcd.js`, `audio.js`, `controls.js`, `main.js`: drawing, buzzer, input, main loop.
- `desktop/`, `web/`, `android/`: platform wrappers and builds.
- `packaging/`: the Windows installer and the Flatpak.

`npm test` checks the rules, and that the autopilot can qualify on every circuit in both games.
