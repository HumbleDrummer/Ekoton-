# Przewodnik Instalacji i Budowania Ekotone na Urządzenia z Systemem Android

Ten dokument opisuje dwie metody uruchomienia i instalacji aplikacji Ekotone na urządzeniach mobilnych z systemem Android:
1. **Bezpośrednia instalacja PWA / WebAPK (Zalecana, 1-kliknięciem, bez sklepu)**
2. **Budowa natywnej paczki APK / AAB w Android Studio (Trusted Web Activity - TWA)**

---

## 1. Bezpośrednia instalacja na telefonie (PWA / WebAPK)

Aplikacja Ekotone jest w 100% zoptymalizowana do instalacji prosto z przeglądarki na dowolnym telefonie lub tablecie z systemem Android:

1. Otwórz adres aplikacji w przeglądarce **Google Chrome** lub **Samsung Internet** na telefonie z Androidem.
2. Kliknij przycisk **„Zainstaluj na Androidzie”** znajdujący się na górnej belce nawigacyjnej lub:
   - W menu Chrome kliknij ikonę **trzech kropek (⋮)** w prawym górnym rogu.
   - Wybierz **„Zainstaluj aplikację”** (lub „Dodaj do ekranu głównego”).
3. Potwierdź instalację.
4. **Co otrzymujesz na urządzeniu**:
   - Dedykowaną ikonę Ekotone na pulpicie telefonu i w szufladzie aplikacji.
   - Pełnoekranowy tryb **Standalone** bez pasków przeglądarki, paska adresu ani kart.
   - Własny proces systemowy zoptymalizowany pod kątem renderowania WebGL2/WebGPU.
   - **Pełne wsparcie Offline**: Dzięki `Service Worker` i silnikowi `IndexedDB` symulacja 3D stworzenia, fizyka 60k kłaczków futra, głaskanie, reakcje na dotyk oraz historia pamięci działają nawet w trybie samolotowym bez połączenia z internetem.

---

## 2. Przygotowanie projektu do Android Studio (Paczka TWA / APK / AAB)

Jeśli potrzebujesz podpisanego pliku `.apk` do manualnej instalacji lub `.aab` do publikacji w sklepie Google Play:

### Wymagania:
- **Android Studio Iguana / Jellyfish** lub nowszy
- **JDK 17**
- **Node.js 18+**

### Krok po kroku:
1. **Zbuduj produkcyjną wersję frontendu**:
   ```bash
   npm run build
   ```
2. **Użyj oficjalnego narzędzia Google Bubblewrap CLI (najszybsza metoda TWA)**:
   ```bash
   npx @bubblewrap/cli init --manifest=public/manifest.json
   npx @bubblewrap/cli build
   ```
   To automatycznie wygeneruje kompletny projekt Android Studio w podfolderze z plikiem `build.gradle`, `app/src/main/AndroidManifest.xml` oraz gotowym plikiem `app-release-signed.apk`.

3. **Struktura pliku `app/build.gradle` dla projektu Android Studio**:
   ```groovy
   plugins {
       id 'com.android.application'
   }

   android {
       namespace 'ai.ekotone.app'
       compileSdk 34

       defaultConfig {
           applicationId "ai.ekotone.app"
           minSdk 21
           targetSdk 34
           versionCode 1
           versionName "1.0.0"
       }

       buildTypes {
           release {
               minifyEnabled true
               proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
           }
       }
   }

   dependencies {
       implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.5.0'
       implementation 'androidx.browser:browser:1.8.0'
   }
   ```

4. **Struktura `AndroidManifest.xml`**:
   ```xml
   <manifest xmlns:android="http://schemas.android.com/apk/res/android"
       package="ai.ekotone.app">

       <uses-permission android:name="android.permission.INTERNET" />
       <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
       <uses-permission android:name="android.permission.RECORD_AUDIO" />

       <application
           android:allowBackup="true"
           android:icon="@mipmap/ic_launcher"
           android:label="Ekotone"
           android:roundIcon="@mipmap/ic_launcher_round"
           android:supportsRtl="true"
           android:theme="@android:style/Theme.Translucent.NoTitleBar">

           <activity
               android:name="com.google.androidbrowserhelper.trusted.LauncherActivity"
               android:exported="true">
               <meta-data
                   android:name="android.support.customtabs.trusted.DEFAULT_URL"
                   android:value="https://TWOJA-DOMENA-EKOTONE/" />

               <intent-filter>
                   <action android:name="android.intent.action.MAIN" />
                   <category android:name="android.intent.category.LAUNCHER" />
               </intent-filter>
           </activity>
       </application>
   </manifest>
   ```

5. **Weryfikacja Digital Asset Links (eliminacja paska adresu w TWA)**:
   Na serwerze hostującym aplikację plik `.well-known/assetlinks.json` jest już skonfigurowany w katalogu `public/.well-known/assetlinks.json`. Po wdrożeniu domeny zastąp SHA256 fingerprint klucza certyfikatu Twoim kluczem produkcyjnym wygenerowanym w Android Studio (`keytool -list -v -keystore your_keystore.jks`).

---

## 3. Bezpieczeństwo i Anonimizacja

- Wszystkie identyfikatory twórcy w kodzie i panelach terminala zostały zanonimizowane pod suwerennym profilem:
  `Sovereign Architect` z kryptograficznym podpisem cyfrowym SHA-256 (`SIG_SOV_ARCHITECT_SHA256_9c71a3e8f420b75d`).
- Żadne prywatne dane, imiona, nazwiska ani prywatne adresy e-mail nie są wystawiane do klienta ani do publicznego kodu.
