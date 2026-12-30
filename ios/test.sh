#!/bin/bash
# Builds the app and looks at every screen on new simulators, which are removed again at the end.
#   ios/test.sh OUT [KIND ...]     KIND: phone small ipad pad11 mini (all when left out), with languages if wanted: phone:es,zh
#   STORE=1 ONLY=RubikSelfStudyTests/StoreTests with phone and ipad takes the pictures for the App Store page
#   PLAY=1 plays every size to the end with real touches (about 20 minutes more)
#   JOBS=1 or 2 simulators at a time; left out, a Mac with less than 16 GB runs one, which is faster there
#   ONLY=RubikSelfStudyTests/AppTests picks tests
# OUT gets one folder per simulator with the log, the result bundle and all pictures, and OUT/problems.txt.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=${1:?folder for the results}; shift; kinds=("$@"); [ ${#kinds[@]} -gt 0 ] || kinds=(phone small ipad pad11 mini)
jobs=${JOBS:-$([ "$(sysctl -n hw.memsize)" -ge 16000000000 ] && echo 2 || echo 1)}
mkdir -p "$out"; out=$(cd "$out" && pwd); work=${WORK:-$out/build}; project=(-project "$here/RubikSelfStudy.xcodeproj" -scheme RubikSelfStudy)

echo "Building"
xcodebuild build-for-testing "${project[@]}" -destination 'generic/platform=iOS Simulator' -derivedDataPath "$work" CODE_SIGNING_ALLOWED=NO > "$out/build.log" 2>&1 || { grep -E "error:" "$out/build.log"; echo "The build failed: $out/build.log"; exit 1; }
grep -E "/ios/.*warning:" "$out/build.log" | sort -u

one() {
  local kind=${1%%:*} languages= model type runtime id dir="$out/${1%%:*}"; [ "$1" = "$kind" ] || languages=${1#*:}
  case $kind in phone) model='iPhone .*Pro Max';; small) model='iPhone (SE|[0-9]+e)';; ipad) model='iPad Pro .?13';; pad11) model='iPad Pro .?11';; mini) model='iPad mini';; *) echo "unknown kind $kind"; return 1;; esac
  runtime=$(xcrun simctl list runtimes available | grep '^iOS' | tail -1 | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.iOS[-0-9]+')
  [ -n "$runtime" ] || { echo "No iOS simulator is installed in Xcode"; return 1; }
  # the newest model of this kind that the runtime knows: simctl lists the newest first
  type=; while read -r t; do id=$(xcrun simctl create "Rubik test $kind" "$t" "$runtime" 2>/dev/null) && { type=$t; break; }; done < <(xcrun simctl list devicetypes | grep -E "^$model" | grep -oE 'com\.apple\.CoreSimulator\.SimDeviceType\.[^)]+')
  [ -n "$type" ] || { echo "No simulator for $kind"; return 1; }
  mkdir -p "$dir"; echo "$kind: ${type##*.} on ${runtime##*.}" | tee "$dir/device.txt"
  xcrun simctl bootstatus "$id" -b > /dev/null
  xcrun simctl status_bar "$id" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4
  TEST_RUNNER_LANGS="$languages" TEST_RUNNER_STORE="${STORE:-}" TEST_RUNNER_PLAY="${PLAY:-}" xcodebuild test-without-building "${project[@]}" -destination "id=$id" -derivedDataPath "$work" -resultBundlePath "$dir/result.xcresult" -parallel-testing-enabled NO ${ONLY:+-only-testing:"$ONLY"} > "$dir/test.log" 2>&1; local ok=$?
  xcrun xcresulttool export attachments --path "$dir/result.xcresult" --output-path "$dir/pictures" > /dev/null
  xcrun simctl shutdown "$id"; xcrun simctl delete "$id"
  echo "$kind: $((SECONDS / 60)) minutes since the start"
  grep -E "Test Case.*(passed|failed)" "$dir/test.log" | sed "s/^/$kind: /"
  return $ok
}

bad=0; i=0
while [ $i -lt ${#kinds[@]} ]; do # one or two at a time
  one "${kinds[$i]}" & a=$!; b=; [ "$jobs" -gt 1 ] && [ $((i + 1)) -lt ${#kinds[@]} ] && { one "${kinds[$((i + 1))]}" & b=$!; }
  wait $a || bad=1; [ -z "$b" ] || wait $b || bad=1; i=$((i + jobs))
done
for k in "${kinds[@]}"; do k=${k%%:*}; [ -f "$out/$k/test.log" ] && sed -nE "s/^.*(\.swift|<unknown>):[0-9]+: error: -\[([^]]*)\] : (failed - )?/$k: [\2] /p" "$out/$k/test.log" | sort -u; done > "$out/problems.txt"
echo "$(wc -l < "$out/problems.txt" | tr -d ' ') problems, see $out/problems.txt"
exit $bad
