#!/bin/sh
# Build step: puts the web app (one folder up) into the iPhone and iPad app. Nothing is kept twice.
set -eu
from="$SRCROOT/.."; to="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
rm -rf "$to"; mkdir -p "$to"
cd "$from"
cp index.html privacy.html ./*.js ./*.css manifest.webmanifest icon-180.png icon-192.png "$to/"
rm -f "$to/sw.js" # keeps an offline copy for browsers; here all files are in the app
cp -R fonts voice "$to/"
rm -f "$to/voice/README.md"
xattr -cr "$to" # files from Google Drive carry tags that code signing refuses
