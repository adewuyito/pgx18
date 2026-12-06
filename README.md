# pgx18

A voice-first AI chat app. You talk to an AI model out loud, and it talks back, like a phone call.

> **Status:** both modes are built. Realtime mode was tested against a simulated OpenAI peer in a browser; neither mode has yet been tested with real API keys on a phone. No auth yet.

## Goals (v1)

- Talk to the app and hear a spoken reply, with the conversation also shown as text.
- Feel natural: no button to hold, replies that start quickly, and the ability to interrupt.
- Remember earlier messages within a conversation.
- One React Native codebase for iOS and Android.
- Keep every API key on the server, never in the app.

**Not in v1:** sign-up, login or auth of any kind (anyone who opens the app can use it), saved chat history, a text-only typing mode.

## Two modes

The app has a tab for each.

| | **Realtime** (default) | **Hold to talk** (classic) |
|---|---|---|
| How you talk | Tap Start, then just talk | Hold the mic button while you speak |
| Model | OpenAI `gpt-realtime-2.1-mini`, audio in and audio out | Groq Whisper → Llama 3.3 70B on Groq → ElevenLabs |
| Reply | Streams back as audio while it's generated | Plays after all three steps finish |
| Interrupting | Yes, talk over it | No |
| On screen | Animated orb, live transcript, mute | Chat bubbles, mic button |
| Audio route | Phone ↔ OpenAI directly over WebRTC | Phone → our server → providers |
| Server keys | `OPENAI_API_KEY` | `GROQ_API_KEY` + `ELEVENLABS_API_KEY` |
| Rough cost | $0.015–0.03 per minute, more in long chats | about $0.02 per minute |

Either set of keys is enough to start the server; the other mode just reports that it's off.

## Architecture

```
REALTIME
┌───────────┐ 1. POST /api/realtime/session ┌────────────┐  client_secrets  ┌────────────┐
│           │ ─────────────────────────────▶│            │ ───────────────▶ │            │
│  Phone    │ ◀─── short-lived key ──────── │  Node      │ ◀─── ek_... ──── │  OpenAI    │
│  (Expo)   │                               │  server    │                  │  Realtime  │
│           │ 2. WebRTC audio + "oai-events" data channel, straight to OpenAI │            │
│           │ ◀═════════════════════════════════════════════════════════════▶ │            │
└───────────┘                                                                └────────────┘

HOLD TO TALK
┌───────────┐  audio + history  ┌────────────┐ ──▶ Groq Whisper (speech → text)
│  Phone    │ ────────────────▶ │  Node      │ ──▶ Llama 3.3 70B on Groq (reply)
│  (Expo)   │ ◀── text + mp3 ── │  server    │ ──▶ ElevenLabs (text → speech)
└───────────┘                   └────────────┘
```

The phone never holds a real API key. In realtime mode it gets a short-lived OpenAI key from our server and then talks to OpenAI directly, so audio never passes through our server. See [docs/architecture.md](docs/architecture.md) for each step.

## Project layout

```
worker/
  src/index.js          Cloudflare Worker backend (recommended): same endpoints as server/
  wrangler.jsonc        Worker settings
server/
  index.js              Node/Express backend for running locally
  .env.example          All server settings
app/
  App.tsx               Tab switcher (Realtime / Hold to talk)
  src/RealtimeScreen.tsx
  src/ClassicScreen.tsx
  src/realtime/
    useRealtime.ts      WebRTC call to OpenAI, event handling, transcript
    peer.native.ts      Phone WebRTC (react-native-webrtc) + loudspeaker routing
    peer.web.ts         Browser WebRTC
    Orb.tsx             Animated orb
  src/config.ts         Server URL + optional shared secret
docs/                   Architecture, API, roadmap
```

## Run it

You need Node 20+. API keys: `OPENAI_API_KEY` for realtime mode (https://platform.openai.com/api-keys); for hold-to-talk mode also `GROQ_API_KEY` (https://console.groq.com/keys) and `ELEVENLABS_API_KEY` (https://elevenlabs.io/app/settings/api-keys).

### 1. Run the backend

**Option A (recommended): Cloudflare Workers, free.** No server on your laptop, and the app works on any network. `worker/` has the same endpoints as the Node server.

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put APP_SECRET
npm run deploy
```

Each `secret put` asks you to paste the value. Add `GROQ_API_KEY` and `ELEVENLABS_API_KEY` the same way for hold-to-talk mode. `deploy` prints your address, like `https://pgx18.<your-subdomain>.workers.dev`. Check it by opening `<that address>/health`, which shows which modes are on.

**Always set `APP_SECRET` here.** The Worker is on the public internet, so without it anyone who finds the address can spend your API credit.

The free plan allows about 100,000 requests a day and 10 ms of CPU per request (waiting on the AI providers doesn't count). Your OpenAI, Groq and ElevenLabs usage is billed separately. To try the Worker locally first, copy `.dev.vars.example` to `.dev.vars`, fill it in, and run `npm run dev`.

**Option B: run the Node server on your computer.** Your phone must be on the same Wi-Fi.

```bash
cd server
cp .env.example .env   # fill in the keys
npm install
npm start
```

Check it with `curl http://localhost:3000/health`.

### 2. Build the app onto your phone (once)

Realtime mode uses WebRTC, which **is not in Expo Go**. You install your own version of the app (a "development build") once; after that you work just like with Expo Go.

```bash
cd app
cp .env.example .env   # set EXPO_PUBLIC_SERVER_URL (and EXPO_PUBLIC_APP_SECRET)
npm install
```

`EXPO_PUBLIC_SERVER_URL` is your Worker address (`https://pgx18.<your-subdomain>.workers.dev`) or, for the Node server, `http://<your computer's Wi-Fi IP>:3000`. `EXPO_PUBLIC_APP_SECRET` must match `APP_SECRET`.

Then pick one:
- **iPhone, on a Mac with Xcode:** plug the phone in and run `npx expo run:ios --device`.
- **Android, with Android Studio:** plug the phone in with USB debugging on and run `npx expo run:android --device`.
- **No Xcode or Android Studio:** build in the cloud with EAS: `npx eas-cli build --profile development --platform ios` (or `android`), then install the build it links to.

### 3. Run it

```bash
cd app
npx expo start
```

Open the **pgx18** app on your phone (not Expo Go) and connect to the dev server. Tap **Start** and talk.

You can also try the UI in a browser with `npx expo start --web`.

## Configuration

**Backend** (`server/.env` for Node; for the Worker, keys are `wrangler secret put` secrets and the rest are `vars` in `worker/wrangler.jsonc`)

| Variable | Default | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | | Realtime mode |
| `REALTIME_MODEL` | `gpt-realtime-2.1-mini` | Realtime model |
| `REALTIME_VOICE` | `marin` | Realtime voice |
| `REALTIME_TRANSCRIBE_MODEL` | `gpt-4o-mini-transcribe` | Transcribes your speech for the on-screen transcript |
| `GROQ_API_KEY` | | Hold-to-talk speech-to-text and chat |
| `ELEVENLABS_API_KEY` | | Hold-to-talk voice |
| `ELEVENLABS_VOICE_ID` | `JBFqnCBsd6RMkjVDRZzb` | Hold-to-talk voice |
| `CHAT_MODEL` | `llama-3.3-70b-versatile` | Hold-to-talk chat model |
| `STT_MODEL` | `whisper-large-v3-turbo` | Hold-to-talk speech-to-text model |
| `APP_SECRET` | | If set, the app must send the same value |
| `PORT` | `3000` | Server port |

**App (`app/.env`)**

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_SERVER_URL` | Your backend: `https://pgx18.<your-subdomain>.workers.dev` or `http://192.168.1.25:3000` |
| `EXPO_PUBLIC_APP_SECRET` | Must match `APP_SECRET` on the server, if set |

Until real auth exists, setting `APP_SECRET` stops strangers from using your server and your API credit. Never commit either `.env` file; `.gitignore` already excludes them.

## API

| Endpoint | Purpose |
|---|---|
| `GET /health` | `{ ok, modes: { realtime, classic } }` |
| `POST /api/realtime/session` | Returns a short-lived OpenAI key for a realtime call |
| `POST /api/turn` | Runs one hold-to-talk turn: audio + history in, transcript + reply + MP3 out |

Full request and response details are in [docs/api.md](docs/api.md).

## Roadmap

- **Next:** test both modes on a real phone with real keys.
- **Then:** an orb that follows the actual audio level, a voice picker, and choosing where to host the server.
- **Later:** sign-up and login, then saved conversations per user.

The full list and open questions are in [docs/roadmap.md](docs/roadmap.md).
