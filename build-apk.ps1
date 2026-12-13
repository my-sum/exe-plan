$ErrorActionPreference = "Stop"

$env:JAVA_HOME = "D:\AndroidToolchain\jdk21"
$env:ANDROID_HOME = "D:\AndroidToolchain\sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

Write-Host "1/3 Building web bundle..." -ForegroundColor Cyan
npm.cmd run build

Write-Host "2/3 Syncing Capacitor Android project..." -ForegroundColor Cyan
npx.cmd cap sync android

Write-Host "3/3 Building Android 16 (API 36) APK..." -ForegroundColor Cyan
Push-Location "android"
try {
    .\gradlew.bat assembleDebug --no-daemon
} finally {
    Pop-Location
}

New-Item -ItemType Directory -Force -Path "release" | Out-Null
Copy-Item "android\app\build\outputs\apk\debug\app-debug.apk" "release\daily-cost-android16.apk" -Force
Write-Host "Done! APK ready at: $((Resolve-Path 'release\daily-cost-android16.apk').Path)" -ForegroundColor Green
