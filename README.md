# Kisan Saathi

Kisan Saathi is a demo-ready, voice-first progressive web app for Indian farmers. It answers three focused questions: which government schemes may fit a farmer, what crop action is appropriate for the weather, and what nearby mandi prices look like.

The repository runs in a deterministic `DEMO_MODE` by default. Scheme links point to official sources; weather and price values are clearly labeled mock fixtures with dates. The rule engine selects the result and the response layer only phrases it.

## What works

- Hindi, Bhojpuri-mode and English voice input with code-mixed routing
- WebM recording converted to 16 kHz mono WAV, browser speech output, and local backup clips
- One-question-at-a-time profile collection and a preloaded demo farmer
- Eight central plus two Uttar Pradesh scheme records with explicit, testable eligibility rules
- Crop calendar for ten crops, district soil defaults, dynamic seasons, pesticide safety and four weather rules
- Distance-sorted mandi prices, current MSP comparison, daily live-data cache, and durable price alerts
- Consent-gated profile editing and deletion
- Validated profile updates, consent-safe temporary profiles, complete related-data deletion and numeric reply verification
- Crop-specific sowing, fertilizer, irrigation and pest guidance for all ten demo crops
- Durable SQLite chat sessions with transcript restoration after refresh or restart
- Durable human-help tickets, Kisan Call Centre display and an `/admin` queue
- PWA shell caching plus consented recent-answer offline fallback in local storage
- Golden-path, rule-engine, audio, persistence and edge-case regression tests
- Forty-one automated tests, including deletion, consent, number verification and crop-topic regressions

## Run with Docker Compose (submission path)

Requirements: Docker Desktop or Docker Engine with Compose v2.

### One-command Windows demo launcher

From PowerShell, run:

```powershell
cd path\to\kisan-saathi
powershell -ExecutionPolicy Bypass -File .\launch-demo.ps1
```

The launcher locates Docker Desktop (including the custom per-user install path), starts its engine if necessary, creates `.env`, builds and starts Compose, verifies `/api/health`, opens the app, and prints the recommended demo order. Use `-NoBrowser` for automated checks, `-SkipBuild` when the image is already current, or `-Stop` to stop the containers while preserving demo data.

```powershell
git clone <YOUR_PUBLIC_REPOSITORY_URL>
cd kisan-saathi
Copy-Item .env.example .env
docker compose up --build
```

Open `http://localhost:8787`. Compose builds the Vite frontend, starts the Node API as a non-root user, checks `/api/health`, and stores SQLite data in the named `kisan_saathi_data` volume.

Quick verification from another terminal:

```powershell
docker compose ps
Invoke-RestMethod -Uri "http://localhost:8787/api/health"
```

Stop the app without deleting farmer demo data:

```powershell
docker compose down
```

To deliberately reset all container demo data:

```powershell
docker compose down --volumes
```

## Environment variables and API keys

The committed `.env.example` lists every supported setting. Copy it to `.env`; `.env` is ignored by Git and Docker build context.

| Variable | Default | Required | Purpose |
| --- | --- | --- | --- |
| `APP_PORT` | `8787` | No | Host port published by Docker Compose. |
| `PORT` | `8787` | No | Local non-Docker server port; Compose fixes the container port to `8787`. |
| `DEMO_MODE` | `true` | No | Marks the application as the deterministic hackathon demo. |
| `DATA_MODE` | `mock` | No | Overall data mode reported by the health endpoint. Keep `mock` for judging. |
| `WEATHER_MODE` | `mock` | No | Uses the labelled deterministic weather fixture. |
| `MANDI_MODE` | `mock` | No | Uses labelled mandi fixtures; `live` activates the optional adapter. |
| `AGMARKNET_API_URL` | empty | Only for live mandi | Approved data.gov.in/Agmarknet endpoint. |
| `AGMARKNET_API_KEY` | empty | Only for live mandi | API key for the approved endpoint. Never commit it. |
| `STT_API_URL` | empty | Only for external STT | Compatible speech-to-text endpoint. Browser speech still works without it. |
| `STT_API_KEY` | empty | Only for external STT | Bearer key for the STT endpoint. Never commit it. |
| `KISAN_DB_PATH` | managed by Compose | No | SQLite location; Compose sets it inside the persistent volume. |

No API key is required for the mock-data submission.

## Run locally without Docker

Requirements: Node.js 24 or later and npm (`node:sqlite` is used for persistence).

```powershell
cd path\to\kisan-saathi
npm.cmd ci --prefix frontend
npm.cmd run dev
```

Open `http://localhost:5173`. The frontend proxies API requests to the backend at `http://localhost:8787`.

For a production-style local build:

```powershell
npm.cmd run build
npm.cmd start
```

Open `http://localhost:8787`.

Run all tests in under a minute:

```powershell
npm.cmd test
```

## Demo profile

The browser creates a session ID beginning with `demo-`, which loads this fixed profile:

- Name: Ram
- State: Uttar Pradesh
- District: Hardoi
- Land: 2.5 acres
- Crop: wheat
- Soil: loam
- Water availability: medium

## Architecture

```mermaid
flowchart LR
    A[Browser microphone] --> B[Web Speech recognition]
    B --> C[POST /converse]
    C --> D[Language and intent router]
    D --> E{Tool module}
    E --> F[Scheme rule engine]
    E --> G[Crop and weather rules]
    E --> H[Mandi price adapter]
    E --> I[Human-help queue]
    F --> J[Short sourced reply]
    G --> J
    H --> J
    I --> J
    J --> K[Browser speech synthesis]
    K --> L[Audio playback]
```

The backend is implemented with Node's standard HTTP library so the demo server has no runtime dependencies. External providers remain behind data/tool boundaries and can be swapped without changing the public API.

## API

`POST /converse`

```json
{
  "session_id": "demo-ram",
  "text": "गेहूँ का मंडी भाव बताएं",
  "language": "hi"
}
```

Response fields:

```json
{
  "reply_text": "...",
  "reply_audio": "/audio/backup-hi.wav",
  "language": "hi",
  "intent": "mandi_price",
  "sources": [],
  "profile": {},
  "demo_mode": true
}
```

The browser normally speaks `reply_text`; `reply_audio` is a local fallback. An optional audio request contains `{base64,mime_type,sample_rate:16000,channels:1}`. Configure `STT_API_URL` to transcribe audio when a browser transcript is unavailable.

Additional endpoints:

- `GET /api/health`
- `GET /api/session/:sessionId`
- `GET|PUT|DELETE /api/profile/:sessionId`
- `GET /api/admin/tickets`

## Three-minute demo script

1. Open the app in Chrome and point out the `Demo data` label and online indicator.
2. Tap the microphone and say: `मेरे लिए कौन सी योजना है?`
3. Open the official source chips and mention that the rule engine—not the language model—selects schemes.
4. Say: `आज गेहूँ में छिड़काव करूँ?` The 14 mm rain fixture triggers the no-spray rule.
5. Say: `गेहूँ का मंडी भाव बताएं` and then tap the mandi feature card to show the three markets and dated mock disclaimer.
6. Tap `Talk to a person`, then open `/admin` to show the ticket.
7. Open the profile chip, show consent, save an edit, and use `Delete my data`.
8. Turn off the network briefly and reload to show the cached app shell.

## Mock-data demo and optional adapters

- Weather intentionally uses the labelled deterministic demo fixture (`WEATHER_MODE=mock`).
- Set `MANDI_MODE=live` and `AGMARKNET_API_URL` for data.gov.in/Agmarknet; results are cached once per day and failures fall back to the labeled fixture.
- Set `STT_API_URL`/`STT_API_KEY` for a compatible speech-to-text endpoint.
- Validate seasonal PMFBY notifications and state-specific scheme rules before representing results as current.
- Connect durable price-alert records to a push scheduler for background notifications; the demo shows in-app/browser notifications when a price is checked.
- Use encrypted managed storage for any production deployment.

## Data and safety behavior

- Mock prices and weather are labeled in the response and source chip.
- The assistant never tells a farmer to sell now.
- Scheme guidance says final eligibility depends on official records.
- Pesticide products and doses are deliberately excluded from the demo dataset.
- Consented profiles and the last 20 conversation turns per session are stored in `backend/runtime/kisan-saathi.db` and are removable through the UI or voice command.

