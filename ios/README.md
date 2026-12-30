# iPhone and iPad app

A small Swift app (iOS 17 or later) around the web app one folder up. `copy-web.sh` puts the web files into the app at every build, so there is one source for both, and the app runs without a connection.

On the App Store since 30 December 2026, for iPhone, iPad, Mac and Apple Vision Pro: https://apps.apple.com/app/id6852514866

Open `RubikSelfStudy.xcodeproj` in Xcode, choose your team under Signing & Capabilities, pick your iPhone or iPad and press Run.

For the App Store you need an active Apple Developer account, signed in under Xcode > Settings > Accounts. Version 1.0 (5) was built with Xcode 27.3. In Terminal, one folder up:

```
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer   # only if Terminal does not find xcodebuild
TEAM=<team ID> ios/release.sh ~/Desktop/rubik-build 6
```

The last number is the build number. Every upload of the same version needs a higher one than the last. This only builds; `UPLOAD=1` in front sends it to App Store Connect.

| File | What it does |
| --- | --- |
| `RubikSelfStudy/WebFiles.swift` | Serves the web files from inside the app at `rubik://app/` |
| `RubikSelfStudy/WebViewController.swift` | The screen, vibration, screen kept on during a guide, camera permission, iPad window buttons |
| `RubikSelfStudy/native.js` | Joins the page to those native parts |
| `test.sh` | Builds the app and opens every screen in every language on new simulators: `ios/test.sh OUT` |
| `sheets.py` | Puts those pictures side by side: `ios/sheets.py OUT` |
| `release.sh` | Builds the signed app and, with `UPLOAD=1`, sends it to App Store Connect |
| `same-as-live.sh` | Compares the web files inside a built app with the live web app, byte by byte: `ios/same-as-live.sh RubikSelfStudy.xcarchive` |
| `store/` | Text of the App Store page in four languages; `store/pictures.js` makes its pictures, `store/header.js` its header, `store/icon.js` draws all icons |

`UnitTests/Screens/states.js` lists all screens and what is checked on each; `scenes.js` beside it lists the ten for the App Store. `UnitTests/Photos` holds six computer-made pictures of a cube.
