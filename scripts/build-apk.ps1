# Rebuilds the signed release APK after updating apps/android/.env or google-services.json
$ErrorActionPreference = "Stop"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NODE_PATH = "D:\beauty-canvas\apps\android\node_modules"

if (Test-Path "D:\beauty-canvas\apps\android\google-services.json") {
  Write-Host "google-services.json found — syncing native Android config..." -ForegroundColor Cyan
  Set-Location "D:\beauty-canvas\apps\android"
  npx expo prebuild --platform android --no-install
}

Set-Location "D:\beauty-canvas\apps\android\android"
.\gradlew.bat assembleRelease --no-daemon

$mapPath = "D:\beauty-canvas\apps\android\android\app\build\intermediates\sourcemaps\react\release\index.android.bundle.packager.map"
if (Test-Path $mapPath) {
  $reactCount = python -c "import json; m=json.load(open(r'$mapPath', encoding='utf-8')); hits=sorted(set([s.split('node_modules/react/')[0] for s in m.get('sources',[]) if 'node_modules/react/' in s])); print(len(hits), hits)"
  Write-Host "React bundle copies check: $reactCount" -ForegroundColor Cyan
  if (-not $reactCount.StartsWith("1 ")) {
    throw "Duplicate React detected in Android JS bundle: $reactCount"
  }
}

$apk = "D:\beauty-canvas\apps\android\android\app\build\outputs\apk\release\app-release.apk"
New-Item -ItemType Directory -Force "D:\beauty-canvas\releases" | Out-Null
Copy-Item $apk "D:\beauty-canvas\releases\the-beauty-canvas-v1.0.0-release.apk" -Force
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\36.0.0\apksigner.bat" verify --print-certs $apk
Write-Host "`nSigned APK ready at: D:\beauty-canvas\releases\the-beauty-canvas-v1.0.0-release.apk" -ForegroundColor Green
