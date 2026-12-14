# Android Application Build, Signing & Private Installation Guide

## Distribution Policy

- **Distribution method**: Private APK installation only (sideloaded directly on Nisha Sharma's Android phone).
- **Do NOT publish** to Google Play Store.
- **Permanent Application ID**: `com.thebeautycanvas.nishasharma.admin`
- **Current Version**: `1.0.0` (`versionCode: 1`)
- Preserve the same **Application ID** and **Release Signing Keystore** for all future updates so new APKs install seamlessly over existing versions without losing local session data.

## 1. Generating the Production Signing Keystore (One-Time)

Keep the `.jks` keystore file and passwords in a secure offline backup / password manager owned by Nisha. **NEVER commit `.jks`, `.keystore`, or `key.properties` to Git.**

```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore beauty-canvas-release.jks \
  -alias beauty-canvas-key \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Back up `beauty-canvas-release.jks`, keystore password, key alias (`beauty-canvas-key`), and key password in two safe places (e.g., Nisha's encrypted password manager + encrypted backup drive).

## 2. Building the Signed Release APK Locally (Gradle)

1. Ensure `apps/android/.env` is populated with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. Place `google-services.json` (from Nisha's Firebase project for package `com.thebeautycanvas.nishasharma.admin`) at `apps/android/google-services.json` if enabling FCM push notifications.
3. Prebuild native Android project:
   ```bash
   cd apps/android
   npx expo prebuild --platform android --clean
   ```
4. Configure release signing via `apps/android/android/gradle.properties` or environment variables (`MYAPP_UPLOAD_STORE_FILE`, `MYAPP_UPLOAD_KEY_ALIAS`, `MYAPP_UPLOAD_STORE_PASSWORD`, `MYAPP_UPLOAD_KEY_PASSWORD`) or `key.properties`.
5. Build the signed release APK (from a short Windows path such as `D:\beauty-canvas` so Ninja C++ object paths stay well under 260 characters):
   ```powershell
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   $env:NODE_PATH = "D:\beauty-canvas\apps\android\node_modules"
   Set-Location "D:\beauty-canvas\apps\android\android"
   .\gradlew.bat assembleRelease --no-daemon
   ```
   Output APK path:
   `apps/android/android/app/build/outputs/apk/release/app-release.apk` (also copied to `releases/the-beauty-canvas-v1.0.0-release.apk`)

## 3. Installing the Private APK on Nisha's Android Phone

1. Transfer the signed `.apk` file to Nisha's Android phone (via USB cable or private Drive link).
2. Tap the `.apk` file on the phone.
3. If prompted, tap **Settings -> Allow from this source** for the file manager/browser used.
4. Tap **Install**.
5. Open **THE BEAUTY CANVAS** (`Nisha Sharma — Business Dashboard`) and sign in with Nisha's admin email and password.
6. Allow **Notifications** permission when prompted so FCM alerts arrive on lock screen.
