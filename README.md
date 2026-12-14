# Document Manager

Semesterprojekt für SWEN3: eine Webanwendung zur Verwaltung von PDF-Dokumenten.
Hochgeladene Dokumente werden automatisch per OCR gelesen, für die Volltextsuche
in Elasticsearch indexiert und mit Google Gemini zusammengefasst.

## Team

- Haider Elias
- Sineva Valeriia

## Technologien

| Bereich | Technologie |
|---|---|
| Backend | Java 25, Spring Boot 4.1.1 |
| Persistenz | PostgreSQL 17, Spring Data JPA |
| Mapping | MapStruct |
| Frontend | Angular 21, Angular Material |
| Webserver | nginx |
| Messaging | RabbitMQ 4 mit AMQP-1.0-Java-Client |
| Dateispeicher | MinIO |
| OCR | Ghostscript, Tesseract (Deutsch und Englisch) |
| Suche | Elasticsearch 9.2, Kibana |
| KI | Google Gemini API |
| Tests | JUnit 5, Mockito, AssertJ, Testcontainers |
| Deployment | Docker Compose |
| CI | GitHub Actions |


## Features

- **Upload:** PDF-Dokumente hochladen, Speicherung in MinIO
- **OCR:** automatische Texterkennung mit Ghostscript und Tesseract
- **Volltextsuche:** Suche im erkannten Text über Elasticsearch
- **KI-Zusammenfassung:** automatische Zusammenfassung mit Google Gemini
- **Verwaltung:** Dokumente anzeigen, umbenennen und löschen
- **Labels:** Dokumente mit farbigen Labels kategorisieren (zusätzlicher Use Case)

## Zusätzlicher Use Case: Labels

Ein Label besitzt eine ID, einen eindeutigen Namen (max. 20 Zeichen) und eine
optionale Farbe als Hex-Wert.

Dokumente können mehrere Labels besitzen. Ein Label kann mehreren Dokumenten
zugeordnet sein. Die Many-to-Many-Beziehung wird über die Tabelle `document_label`
gespeichert. Beim Löschen eines Labels werden dessen Zuordnungen entfernt; die
Dokumente bleiben bestehen.

## Setup

### 1. Voraussetzungen

- Docker Desktop läuft im Hintergrund
- Für KI-Zusammenfassungen: ein Google-Gemini-API-Key, zu finden unter https://aistudio.google.com/apikey

### 2. Konfiguration anlegen

Die Datei `.env.example` kopieren und in `.env` umbenennen.
Danach in `.env` die Werte eintragen.

### 3. Anwendung starten

```
docker compose up -d --build
```

| Dienst | Adresse |
|---|---|
| Weboberfläche | http://localhost |
| REST-API | http://localhost:8080/api/documents |
| RabbitMQ Management | http://localhost:15672 |
| MinIO-Konsole | http://localhost:9001 |
| Elasticsearch | http://localhost:9200 |
| Kibana | http://localhost:5601 |

### 4. Logs ansehen

Logs aller Container gleichzeitig:

```
docker compose logs -f
```

Logs eines einzelnen Containers:

```
docker compose logs -f <service>
```

| Service | Inhalt der Logs |
|---|---|
| `rest-server` | REST-Anfragen, Uploads, Fehler im Backend |
| `ocr-worker` | OCR-Verarbeitung und Indexierung |
| `genai-worker` | Anfragen an Gemini, gespeicherte Zusammenfassungen |
| `frontend` | nginx-Zugriffe auf die Weboberfläche |
| `postgres` | Datenbankstart und Datenbankfehler |
| `rabbitmq` | Verbindungen und Queues |
| `minio` | Dateispeicher |
| `elasticsearch` | Suchindex |
| `kibana` | Kibana-Oberfläche |

### 5. Anwendung stoppen

```
docker compose down          # Container stoppen, Daten bleiben erhalten
docker compose down -v       # zusätzlich alle Daten (DB, Dateien, Index) löschen
```

## REST-Endpunkte

### Dokumente

| Methode | Pfad | Funktion |
|---|---|---|
| POST | `/api/documents` | PDF hochladen (Multipart, Feld `file`) |
| GET | `/api/documents` | Alle Dokumente auflisten |
| GET | `/api/documents/{id}` | Dokument laden |
| PUT | `/api/documents/{id}` | Dateinamen ändern |
| DELETE | `/api/documents/{id}` | Dokument löschen |
| GET | `/api/documents/search?q={begriff}` | Volltextsuche |
| PUT | `/api/documents/{id}/summary` | Zusammenfassung speichern |
| POST | `/api/documents/{id}/labels/{labelId}` | Label zuordnen |
| DELETE | `/api/documents/{id}/labels/{labelId}` | Label-Zuordnung entfernen |

### Labels

| Methode | Pfad | Funktion |
|---|---|---|
| POST | `/api/labels` | Label erstellen |
| GET | `/api/labels` | Labels auflisten |
| PUT | `/api/labels/{id}` | Label bearbeiten |
| DELETE | `/api/labels/{id}` | Label löschen |

## Validierung und Fehlerbehandlung

- Es werden nur PDF-Dateien akzeptiert.
- Dateinamen dürfen höchstens 255 Zeichen enthalten.
- Labelnamen dürfen höchstens 20 Zeichen enthalten.
- Das Upload-Dateilimit beträgt 50 MB, der gesamte Multipart-Request darf bis zu 51 MB groß sein.

| Status | Bedeutung |
|---|---|
| 400 | Ungültige Eingabe (z. B. keine PDF, leerer Suchbegriff, Validierungsfehler) |
| 404 | Dokument oder Label nicht gefunden |
| 409 | Labelname existiert bereits |
| 503 | Ein abhängiger Dienst (MinIO, RabbitMQ, Elasticsearch) ist nicht erreichbar |

## Tests und CI

| Art | Ort | Ausführen                                         |
|---|---|---------------------------------------------------|
| Unit-Tests Backend | `backend/src/test/.../service` | `.\mvnw test` im Ordner `backend`                 |
| Integrationstest | `backend/src/test/.../integration` | `.\mvnw test` im Ordner `backend` (Docker nötig)  |
| Unit-Tests OCR-Worker | `ocr-worker/src/test` | `.\mvnw test` im Ordner `ocr-worker`              |

Vor dem ersten Ausführen des Integrationstests muss das MinIO-Image gebaut werden:

```
docker compose build minio
```

Der Integrationstest startet PostgreSQL, RabbitMQ, MinIO und Elasticsearch
automatisch über Testcontainers und spielt die komplette User-Story über die
REST-API durch: Upload, Suche, Zusammenfassung, Label, Umbenennen und Löschen.
Zusätzlich werden die Fehlerfälle „keine PDF“ (400) und „Dokument nicht gefunden“ (404) geprüft.

Bei jedem Push führt GitHub Actions (`.github/workflows/ci.yml`) die Tests aus
und baut Backend, OCR-Worker, GenAI-Worker und Frontend.