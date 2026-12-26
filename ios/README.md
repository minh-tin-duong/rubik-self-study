# iPhone and iPad app

A small Swift app (iOS 17 or later) around the web app one folder up. `copy-web.sh` puts the web files into the app at every build, so there is one source for both, and the app runs without a connection.

Open `RubikSelfStudy.xcodeproj` in Xcode, choose your team under Signing & Capabilities, pick your iPhone or iPad and press Run.

| File | What it does |
| --- | --- |
| `RubikSelfStudy/WebFiles.swift` | Serves the web files from inside the app at `rubik://app/` |
| `RubikSelfStudy/WebViewController.swift` | The screen, vibration, screen kept on during a guide, camera permission, iPad window buttons |
| `RubikSelfStudy/native.js` | Joins the page to those native parts |
| `test.sh` | Builds the app and opens every screen in every language on new simulators: `ios/test.sh OUT` |
| `sheets.py` | Puts those pictures side by side: `ios/sheets.py OUT` |

`UnitTests/Screens/states.js` lists all screens and what is checked on each. `UnitTests/Photos` holds six computer-made pictures of a cube.
