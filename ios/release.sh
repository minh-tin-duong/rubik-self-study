#!/bin/bash
# Builds the signed app for the App Store and, with UPLOAD=1, sends it to App Store Connect. Needs a Mac with your Apple ID in Xcode > Settings > Accounts.
#   TEAM=ABCDE12345 ios/release.sh OUT [BUILD]     BUILD: a higher number for every upload of the same version, 1 when left out
# It builds in an empty folder each time (on top of an older build Xcode can copy new web files in without signing the app again), checks the signature,
# and uploads only when the web files in the app are exactly those of the live web app.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=${1:?folder for the results}; build=${2:-1}; team=${TEAM:?your Apple team ID}
mkdir -p "$out"; out=$(cd "$out" && pwd); archive="$out/RubikSelfStudy.xcarchive"; work=$(mktemp -d "$out/build.XXXXXX")
xcodebuild archive -project "$here/RubikSelfStudy.xcodeproj" -scheme RubikSelfStudy -destination 'generic/platform=iOS' -archivePath "$archive" -derivedDataPath "$work" \
  -allowProvisioningUpdates DEVELOPMENT_TEAM="$team" CODE_SIGN_STYLE=Automatic CURRENT_PROJECT_VERSION="$build" > "$out/archive.log" 2>&1 || { grep -E "error:" "$out/archive.log"; echo "The archive failed: $out/archive.log"; exit 1; }
codesign --verify --deep --strict "$archive/Products/Applications/RubikSelfStudy.app" || { echo "The signature of the archive is not valid"; exit 1; }
[ "${UPLOAD:-}" = 1 ] && goal=upload || goal=export
[ "$goal" = export ] || "$here/same-as-live.sh" "$archive" || { echo "Nothing was uploaded: the app and the live web app differ"; exit 1; }
cat > "$out/options.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string><key>destination</key><string>$goal</string><key>teamID</key><string>$team</string>
<key>signingStyle</key><string>automatic</string><key>manageAppVersionAndBuildNumber</key><false/><key>uploadSymbols</key><true/>
</dict></plist>
P
xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist "$out/options.plist" -exportPath "$out/$goal" -allowProvisioningUpdates > "$out/$goal.log" 2>&1 || { grep -iE "error" "$out/$goal.log" | head -20; echo "The $goal failed: $out/$goal.log"; exit 1; }
echo "$goal done: version $(plutil -extract ApplicationProperties.CFBundleShortVersionString raw "$archive/Info.plist"), build $(plutil -extract ApplicationProperties.CFBundleVersion raw "$archive/Info.plist")"
