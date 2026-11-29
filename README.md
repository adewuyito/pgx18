# pgx18

A voice chat app. You talk to an AI model, and it talks back.

> **Status:** MVP. Hold-to-talk voice chat, not yet tested with real API keys. No auth yet.

## How it works

1. You hold the mic button and speak.
2. **Speech-to-text (STT):** Whisper on **Groq** turns your voice into text.
3. **Chat model:** the text goes to an AI model, which writes a reply.
4. **Text-to-speech (TTS):** **ElevenLabs** turns the reply into a voice.
5. The app plays the reply and shows the conversation as text too.

## Stack

| Part | Choice |
|---|---|
| Mobile app | React Native (Expo) |
| Backend | Small Node.js server that holds the API keys |
| STT | Groq Whisper (`whisper-large-v3-turbo`) |
| Chat model | Llama 3.3 70B on Groq (`CHAT_MODEL` to change) |
| TTS | ElevenLabs (for now) |

## Run it

You need a Groq API key, an ElevenLabs API key, Node 20+, and the Expo Go app on your phone. Your phone and computer must be on the same Wi-Fi.

**1. Start the server**

```bash
cd server
cp .env.example .env   # then fill in GROQ_API_KEY and ELEVENLABS_API_KEY
npm install
npm start
```

**2. Start the app**

```bash
cd app
cp .env.example .env   # set EXPO_PUBLIC_SERVER_URL to http://<your computer's LAN IP>:3000
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Hold the mic button, speak, let go.

**Optional:** set the same value for `APP_SECRET` (server) and `EXPO_PUBLIC_APP_SECRET` (app) so nobody else can use your server.

## Docs

- [Architecture](docs/architecture.md): the parts and how a voice turn moves through them
- [API](docs/api.md): the backend endpoints
- [Roadmap](docs/roadmap.md): build order and open questions
