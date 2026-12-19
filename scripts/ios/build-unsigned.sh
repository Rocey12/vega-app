#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo 'This build requires macOS and Xcode. Use the manual iOS port build GitHub workflow.' >&2
  exit 1
fi
command -v xcodebuild >/dev/null
command -v pod >/dev/null
stage=${1:-all}
case "$stage" in all|prepare|pods|archive) ;; *) echo "Unknown build stage: $stage" >&2; exit 2 ;; esac
mkdir -p artifacts/ios
if [[ "$stage" == all || "$stage" == prepare ]]; then
npm run ios:check
npm run build:sandbox
npx tsc --project tsconfig.ios.json
mkdir -p artifacts/ios
# Nova Play branding: icon is stored as base64 text (binary push is blocked);
# decode it over the iOS icon + splash logo before prebuild generates assets.
if [[ -f assets/novaplay-icon.b64 ]]; then
  python3 -c "import base64,pathlib; data=base64.b64decode(pathlib.Path('assets/novaplay-icon.b64').read_text()); pathlib.Path('assets/ios/icon.png').write_bytes(data); pathlib.Path('assets/bootsplash/logo@3x.png').write_bytes(data)"
fi
cp assets/bootsplash/logo@3x.png artifacts/ios/splash-source.png
npx react-native-bootsplash generate artifacts/ios/splash-source.png --project-type=expo --platforms=ios --background=000000 --logo-width=200 --assets-output=assets/bootsplash
test -d assets/bootsplash/ios
npx expo export --platform ios --output-dir dist-ios
npx expo prebuild --platform ios --clean --no-install
test -f ios/Podfile
fi
if [[ "$stage" == all || "$stage" == pods ]]; then
python3 scripts/ios/prepare-native-build.py
(cd ios && pod install)
ruby scripts/ios/link-playback.rb
fi
if [[ "$stage" == all || "$stage" == archive ]]; then
mkdir -p artifacts/ios
workspace=$(find ios -maxdepth 1 -name '*.xcworkspace' -print -quit)
if [[ -z "$workspace" ]]; then echo 'The iOS workspace was not generated.' >&2; exit 1; fi
# Scheme follows the Expo app name (Nova Play -> NovaPlay); derive from workspace.
scheme=${IOS_SCHEME:-$(basename "$workspace" .xcworkspace)}
# AetherEngine 7.77.0 PerFrameBenchmark.swift:383 times out Swift type-checking
# on slower CI Macs. Resolve packages to a known dir, split that expression
# into an explicit loop (same bytes out), then archive without re-resolving.
xcodebuild -resolvePackageDependencies -workspace "$workspace" -scheme "$scheme" \
  -clonedSourcePackagesDirPath "$PWD/artifacts/ios/SourcePackages"
python3 - <<'PYEOF'
import glob, os, pathlib, re, stat, sys
pattern = re.compile(
    r"return nals\.flatMap \{ nal in\s*"
    r"\[UInt8\(nal\.count >> 24 & 0xFF\), UInt8\(nal\.count >> 16 & 0xFF\), UInt8\(nal\.count >> 8 & 0xFF\),\s*"
    r"UInt8\(nal\.count & 0xFF\)\] \+ nal\s*\}")
new = """var packet: [UInt8] = []
        for nal in nals {
            let count: Int = nal.count
            packet.append(UInt8((count >> 24) & 0xFF))
            packet.append(UInt8((count >> 16) & 0xFF))
            packet.append(UInt8((count >> 8) & 0xFF))
            packet.append(UInt8(count & 0xFF))
            packet.append(contentsOf: nal)
        }
        return packet"""
hits = glob.glob('artifacts/ios/SourcePackages/checkouts/*/Sources/AetherEngine/Diagnostics/PerFrameBenchmark.swift')
if not hits:
    sys.exit('PerFrameBenchmark.swift not found in resolved packages')
for hit in hits:
    path = pathlib.Path(hit)
    text = path.read_text()
    patched, count = pattern.subn(new, text)
    median_old = "            let sorted = steps.map { $0[keyPath: key] }.sorted()"
    median_new = "            var sorted: [Double] = []\n            for step in steps { sorted.append(step[keyPath: key]) }\n            sorted.sort()"
    if median_old in patched:
        patched = patched.replace(median_old, median_new)
        count += 1
    if count:
        os.chmod(path, path.stat().st_mode | stat.S_IWUSR)
        path.write_text(patched)
        print(f'Patched {hit}')
    elif 'var packet: [UInt8] = []' in text:
        print(f'Already patched {hit}')
    else:
        sys.exit(f'Expected expression not found in {hit}')
PYEOF
xcodebuild -workspace "$workspace" -scheme "$scheme" -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' \
  -clonedSourcePackagesDirPath "$PWD/artifacts/ios/SourcePackages" \
  -disableAutomaticPackageResolution \
  -archivePath "$PWD/artifacts/ios/Vega.xcarchive" \
  -resultBundlePath "$PWD/artifacts/ios/archive.xcresult" \
  archive CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
  OTHER_SWIFT_FLAGS='$(inherited) -Xfrontend -solver-expression-time-threshold=300000' \
  SWIFT_STRICT_CONCURRENCY=minimal \
  | tee artifacts/ios/xcodebuild.log
app=$(find artifacts/ios/Vega.xcarchive/Products/Applications -maxdepth 1 -name '*.app' -print -quit)
if [[ -z "$app" ]]; then echo 'Archive contains no application.' >&2; exit 1; fi
python3 scripts/ios/verify-playback.py "$app"
resolved=$(find ios -path '*/swiftpm/Package.resolved' -print -quit)
if [[ -n "$resolved" ]]; then cp "$resolved" artifacts/ios/Package.resolved; fi
package_dir=$(mktemp -d)
trap 'rm -rf "$package_dir"' EXIT
mkdir -p "$package_dir/Payload"
cp -R "$app" "$package_dir/Payload/"
source_commit=$(git rev-parse HEAD)
expected_version=$(node -p "require('./app.config.js')().expo.version")
artifact_args=(--commit "$source_commit" --bundle-id "${IOS_BUNDLE_IDENTIFIER:-org.vega.ios}" --version "$expected_version")
python3 scripts/ios/verify-artifact.py stamp "$package_dir/Payload/$(basename "$app")" \
  "${artifact_args[@]}" --report artifacts/ios/artifact-preflight.json
ditto -c -k --sequesterRsrc --keepParent "$package_dir/Payload" artifacts/ios/Vega-iOS-unsigned.ipa
python3 scripts/ios/verify-artifact.py verify artifacts/ios/Vega-iOS-unsigned.ipa \
  "${artifact_args[@]}" --report artifacts/ios/artifact-verification.json
shasum -a 256 artifacts/ios/Vega-iOS-unsigned.ipa > artifacts/ios/SHA256SUMS.txt
echo 'Created artifacts/ios/Vega-iOS-unsigned.ipa. Sign it before installation.'
fi
