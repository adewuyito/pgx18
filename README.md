# pgx18

A voice chat app. You talk to an AI model, and it talks back.

> **Status:** Realtime (audio-to-audio) mode built and tested against a simulated OpenAI peer; not yet tested with a real OpenAI key on a phone. No auth yet.

## Two modes

The app has a tab for each.

**Realtime (default):** a live conversation, like ChatGPT voice mode.
1. Tap **Start**. The phone opens a WebRTC audio call straight to OpenAI's Realtime API (`gpt-realtime-2.1-mini`).
2. Just talk. OpenAI detects when you stop, and the reply streams back as audio.
3. Talk over it to interrupt. The orb shows *listening*, *hearing you*, *thinking* and *speaking*, and the transcript appears below it.

**Hold to talk (classic):** the first MVP.
1. Hold the mic button and speak.
2. Groq Whisper turns your voice into text, Llama 3.3 70B on Groq writes a reply, and ElevenLabs speaks it.

## How realtime keeps your key safe

The phone never holds your OpenAI key. It asks our server for a **short-lived key** (`POST /api/realtime/session`), then uses that to call OpenAI directly. Audio does not pass through our server.

## Stack

| Part | Choice |
|---|---|
| Mobile app | React Native (Expo, development build) |
| Realtime audio | OpenAI Realtime API over WebRTC (`react-native-webrtc`) |
| Backend | Small Node.js server that holds the API keys |
| Classic STT | Groq Whisper (`whisper-large-v3-turbo`) |
| Classic chat | Llama 3.3 70B on Groq |
| Classic TTS | ElevenLabs |

## Run it

You need Node 20+, and your phone and computer on the same Wi-Fi.

### 1. Start the server

```bash
cd server
cp .env.example .env
npm install
npm start
```

In `server/.env`, set `OPENAI_API_KEY` for realtime mode (from https://platform.openai.com/api-keys). Set `GROQ_API_KEY` and `ELEVENLABS_API_KEY` too if you want hold-to-talk mode. Either set of keys is enough to start.

### 2. Build the app onto your phone (once)

Realtime mode uses WebRTC, which **is not in Expo Go**. You install your own version of the app (a "development build") once; after that you work just like with Expo Go.

```bash
cd app
cp .env.example .env   # set EXPO_PUBLIC_SERVER_URL to http://<your computer's Wi-Fi IP>:3000
npm install
```

Then pick one:
- **iPhone, on a Mac with Xcode:** plug the phone in and run `npx expo run:ios --device`.
- **Android, with Android Studio installed:** plug the phone in with USB debugging on and run `npx expo run:android --device`.
- **No Xcode or Android Studio:** build in the cloud with EAS: `npx eas-cli build --profile development --platform ios` (or `android`), then install the build it links to.

### 3. Run it

```bash
cd app
npx expo start
```

Open the **pgx18** app on your phone (not Expo Go) and connect to the dev server. Tap **Start** and talk.

**Optional:** set the same value for `APP_SECRET` (server) and `EXPO_PUBLIC_APP_SECRET` (app) so nobody else can use your server.

## Costs (approximate)

Realtime mini runs about $0.015–0.03 per minute of conversation; long chats cost more per minute because each turn re-sends the history. Classic mode is about $0.02 per minute. Check current prices on OpenAI's pricing page.

## Docs

- [Architecture](docs/architecture.md): the parts and how a voice turn moves through them
- [API](docs/api.md): the backend endpoints
- [Roadmap](docs/roadmap.md): build order and open questions
