# Document Manager – Mobile App (Expo / React Native)

Smartphone-App mit denselben Funktionen wie die Website (`frontend/`).
Sie läuft über die App **Expo Go** direkt auf dem iPhone. Du brauchst **keinen Mac**, alles geht unter Windows.

| Website | Mobile App |
|---|---|
| Home: Dokumentliste, Suche (Elasticsearch) | Tab **Home**: Liste, Suchfeld, nach unten ziehen = neu laden |
| Upload: PDFs wählen (nur PDF, max. 50 MB) | Tab **Upload**: Dateiauswahl, gleiche Prüfungen, Status je Datei |
| Detailseite: Umbenennen, Löschen | Dokument antippen: Rename, Delete (mit Rückfrage) |
| Detailseite: Labels zuweisen/entfernen | Karte **Labels** (Label antippen = hinzufügen, ✕ = entfernen) |
| Detailseite: **Summary** (Generative AI) | Karte **Summary** |
| Labels: anlegen, bearbeiten, löschen, Farbe | Tab **Labels** |
| – (Nginx-Proxy) | Tab **Settings**: Serveradresse + „Test connection" |

In diesem Ordner liegt nur der **App-Code** (`App.js` und `src/`).
Das Grundgerüst (Pakete, Versionen) erzeugt Expo selbst, damit es zur Expo-Go-App auf deinem iPhone passt.

## 1. Einmal installieren

1. **Node.js** (LTS) von https://nodejs.org installieren. Prüfen: `node -v` (22.13 oder neuer, bzw. 24.3 oder neuer; ungerade Versionen wie 23/25 funktionieren nicht).
2. Auf dem iPhone im App Store **„Expo Go"** installieren.

## 2. Projekt aufsetzen (PowerShell)

```powershell
cd C:\Users\haide\Desktop\FH\5-Semester
npx create-expo-app@latest DocumentManagerApp --template blank
```

- Falls gefragt wird, welche SDK-Version das Projekt haben soll: die wählen, die zur **App-Store-Version von Expo Go** passt.
- Den Ordner `DocumentManagerApp` legst du außerhalb des Git-Projekts an (er enthält tausende Dateien in `node_modules`).

Dann den App-Code hineinkopieren (überschreibt die Beispiel-`App.js`):

```powershell
copy SWEN3-project\mobile-app\App.js DocumentManagerApp\App.js
xcopy SWEN3-project\mobile-app\src DocumentManagerApp\src /E /I
cd DocumentManagerApp
npx expo install expo-document-picker @react-native-async-storage/async-storage react-native-safe-area-context expo-constants
```

`npx expo install` wählt automatisch die Paketversionen, die zur SDK-Version passen.

## 3. Backend am PC vorbereiten

1. Im Projektordner `SWEN3-project`: `docker compose up -d`.
2. Windows-Firewall für das Backend öffnen (PowerShell **als Administrator**, einmalig):
   ```powershell
   New-NetFirewallRule -DisplayName "DocumentManager 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
   ```
3. IP des PCs: `ipconfig` → „IPv4-Adresse" des WLANs (z. B. `192.168.0.10`).
4. Test auf dem iPhone in Safari: `http://192.168.0.10:8080/api/documents`. Es muss JSON erscheinen (z. B. `[]`).
   PC und iPhone müssen im **selben WLAN** sein.

## 4. App starten

```powershell
cd C:\Users\haide\Desktop\FH\5-Semester\DocumentManagerApp
npx expo start
```

1. Beim ersten Start fragt Windows nach einer Firewall-Freigabe für Node.js → **Private Netzwerke zulassen**.
2. Im Terminal erscheint ein **QR-Code**. Mit der **iPhone-Kamera** scannen → „In Expo Go öffnen".
3. Die App kennt die IP des PCs von Expo und trägt `http://<PC-IP>:8080` selbst ein.
   Falls etwas nicht stimmt: Tab **Settings** → Adresse korrigieren → **Test connection**.
   Es muss „Connected" erscheinen.

## 5. Schnelltest (Sprint 5)

1. Tab **Upload** → **Choose PDF files** → PDF wählen → **Upload**.
2. Nach 10–30 Sekunden Tab **Home** → Dokument antippen → Karte **Summary** zeigt die Zusammenfassung von Gemini.
   Steht dort noch „No summary available yet", nach unten ziehen zum Aktualisieren.

## Android: Emulator auf dem Laptop (ohne echtes Handy)

Die App läuft ohne Änderung auch auf Android. Mit dem Emulator brauchst du weder ein iPhone noch dasselbe WLAN,
und zum Vorführen reicht ein einziges Fenster auf dem Laptop.

### Einmal einrichten
1. **Android Studio** installieren (https://developer.android.com/studio).
2. In Android Studio: **More Actions → Virtual Device Manager → Create Device**.
   Ein Handy wählen (z. B. *Pixel 8*), ein aktuelles Android-System-Image herunterladen und fertigstellen.
3. Den virtuellen Pixel mit dem **▶**-Knopf starten und warten, bis der Android-Startbildschirm erscheint.
   (Der Emulator braucht aktivierte Virtualisierung im BIOS und möglichst 8 GB RAM oder mehr.)

### App im Emulator starten
1. Docker-Stack starten: `docker compose up -d` im Ordner `SWEN3-project`.
2. In PowerShell im Ordner `DocumentManagerApp`:
   ```powershell
   npx expo start
   ```
3. Bei laufendem Emulator im Terminal die Taste **a** drücken.
   Expo installiert **Expo Go** im Emulator automatisch und öffnet die App.
4. Tab **Settings** → Adresse eintragen → **Test connection**:
   - Im Emulator erreicht man den PC unter der festen Adresse **`http://10.0.2.2:8080`**.
   - Die IP des PCs (z. B. `http://10.0.0.73:8080`) funktioniert in der Regel auch, und die App trägt sie meist
     schon selbst ein. Wichtig ist nur, dass „Connected. … document(s) found." erscheint.
   - Eine Firewall-Regel oder dasselbe WLAN sind hier nicht nötig.

### PDF in den Emulator bringen und testen
1. PDF am PC erstellen, z. B. eine Webseite mit **Strg+P → Als PDF speichern**, oder ein Word-Dokument als PDF speichern.
2. Die PDF-Datei mit der Maus **auf das Emulator-Fenster ziehen**. Sie landet im Ordner *Downloads* des virtuellen Handys.
   Alternativ per Konsole: `adb push C:\Pfad\datei.pdf /sdcard/Download/` (`adb` liegt im Android-SDK unter `platform-tools`).
3. In der App: Tab **Upload** → **Choose PDF files** → in der Dateiauswahl **Downloads** öffnen → PDF antippen → **Upload**.
4. Nach 10–30 Sekunden: Tab **Home** → Dokument antippen → Karte **Summary**.
   Fehlt sie noch, nach unten ziehen zum Aktualisieren.

### Ablauf für eine Vorführung
1. **Upload:** PDF hochladen, die Meldung „Documents uploaded" abwarten.
2. **Summary:** Dokument öffnen, die von Gemini erzeugte Zusammenfassung zeigen.
3. **Labels:** Tab *Labels* → Label anlegen (Name, Farbe) → beim Dokument antippen, um es zuzuweisen.
4. **Suche:** Tab *Home* → ein Wort aus dem PDF eingeben → Enter. Das Dokument erscheint (Elasticsearch).
5. **Umbenennen / Löschen:** über die Buttons auf der Detailseite.

Ein Bildschirmvideo (Android Studio: Kamera-/Aufnahmesymbol in der Emulator-Leiste) ist eine gute Sicherung für die Abgabe.

## Android: echtes Handy

1. Auf dem Handy aus dem **Google Play Store** die App **Expo Go** installieren.
2. Handy und PC im **selben Netzwerk** (WLAN, der PC darf per LAN-Kabel am selben Router hängen).
3. Backend vorbereiten wie in Abschnitt 3 (Firewall-Regel für Port 8080).
4. Im Ordner `DocumentManagerApp`: `npx expo start`. In **Expo Go** auf *Scan QR code* tippen und den QR-Code im Terminal scannen.
5. Tab **Settings**: Adresse `http://<PC-IP>:8080` prüfen, **Test connection**.
6. PDF aufs Handy bringen (E-Mail, Cloud oder USB-Kabel in den Ordner *Download*) und wie oben hochladen.

## Fehlersuche

| Problem | Lösung |
|---|---|
| `npx` lässt sich in PowerShell nicht ausführen („Ausführung von Skripts … deaktiviert") | Einmalig `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` ausführen und mit **J** bestätigen. Oder `npx.cmd` statt `npx` verwenden |
| Upload meldet „Server not reachable", „Test connection" klappt aber | `src/api.js` im Expo-Projekt ist veraltet. Neue Version aus `SWEN3-project\mobile-app\src\api.js` kopieren, im Terminal **r** drücken und erneut auf **Upload** tippen |
| Beim Doppelklick auf eine `.js`-Datei erscheint ein „Windows Script Host"-Fehler | Harmlos. `.js`-Dateien nie doppelklicken, sondern mit Rechtsklick → *Öffnen mit* → Editor/VS Code öffnen |
| Es erscheint ein Menü mit „Toggle performance monitor" | Das ist das Entwicklermenü von Expo Go (Handy geschüttelt). Mit **X** schließen. Die App-Einstellungen sind der Tab **Settings** |
| Expo Go meldet „Project is incompatible with this version of Expo Go" | Expo Go unterstützt nur eine SDK-Version. Expo Go im App Store aktualisieren oder das Projekt auf die passende SDK-Version bringen (`npx expo install expo@latest --fix`) |
| QR-Code lässt sich nicht öffnen / Timeout | Gleiches WLAN? Firewall-Freigabe für Node.js? Notfalls `npx expo start --tunnel` (fragt nach `@expo/ngrok`) |
| „Server not reachable" in der App | Falsche IP in Settings, anderes WLAN, Firewall-Regel für Port 8080 fehlt, Docker läuft nicht |
| App zeigt weiße Seite oder Fehler wegen `App.js` | Das Projekt wurde mit einer anderen Vorlage erzeugt. Mit `--template blank` neu anlegen |
| Upload „Invalid request" | Datei ist kein PDF |

## Hinweis

Expo Go ist zum Entwickeln und Vorführen gedacht. Eine eigenständige, installierbare App
(ohne Expo Go und ohne laufenden PC) bräuchte einen Apple-Developer-Account (EAS Build).
Für die Abgabe reicht die Ausführung über Expo Go.

## Aufbau

```
mobile-app/
  App.js                 Start, Tab-Leiste, Serveradresse
  src/
    api.js               REST-Aufrufe (wie document-api/label-api.service.ts)
    server.js            Backend-Adresse aus der Expo-IP ableiten
    theme.js             Farben, Label-Farbpalette
    format.js            Datum, Label-Sortierung
    components.js        Label-Chip, Button, Card, Toast
    screens/
      HomeScreen.js      Liste + Suche
      DetailScreen.js    Detailseite
      UploadScreen.js    Upload
      LabelsScreen.js    Label-Verwaltung
      SettingsScreen.js  Serveradresse
```
