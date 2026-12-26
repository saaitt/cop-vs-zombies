# Cop vs Zombies

A 3D top-down survival game for the browser. Play alone, or with up to 4 players on the same Wi-Fi.
Works on computers and phones.

## Play together

You need [Node.js](https://nodejs.org) 18 or newer on one computer.

```sh
npm install
npm start
```

The terminal shows two addresses. Open the first on the computer itself, and the "same Wi-Fi" one on
every other device. One player chooses **Play together** and creates a room, the others tap it in the list.

If other devices cannot connect, allow Node.js through the computer's firewall, and check that the
Wi-Fi is not a guest network, since those often keep devices apart. To use another port:
`PORT=8081 npm start`.

## Play alone

Open `index.html`, or use the server as above.

## Android app

`android/` wraps the game in an app for Android 8 and newer. Solo play works offline. For co-op, run the
server on a computer, tap **Play together** in the app and type the "same Wi-Fi" address.

```sh
cd android
./gradlew assembleRelease
```

This needs JDK 21 and the Android SDK (set `ANDROID_HOME`). The result is
`android/app/build/outputs/apk/release/app-release.apk`. It is signed when
`~/.android/dead-shift/keystore.properties` exists. Raise `versionCode` in `android/app/build.gradle.kts`
for every release.

## 3D and flat view

The game draws in 3D. Press `V` to switch to the flat view and back. Your choice is remembered.
Add `?flat` to the address to start flat, for example on a slow phone. Browsers without WebGL 2 always
get the flat view.

## Files

- `sim.js`: the rules. Runs in the browser for solo play and on the server for co-op.
- `game.js`: drawing, sound and input.
- `engine.js`: a small WebGL renderer for the 3D view.
- `scene.js`: builds the 3D room, figures and turrets with it.
- `effects.js`: blood, debris, smoke and dust. Only for show.
- `server.js`: serves the files and runs the co-op rooms.
- `net.js`, `touch.js`, `music.js`: connection, phone controls and soundtrack.
