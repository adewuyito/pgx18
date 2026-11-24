# Architecture

```
┌──────────────┐  audio (m4a)   ┌──────────────┐  audio   ┌───────────────┐
│ React Native │ ─────────────▶ │ Node backend │ ───────▶ │ Groq Whisper  │ STT
│  app (Expo)  │                │              │ ◀─ text ─└───────────────┘
│              │                │              │  history ┌───────────────┐
│              │                │              │ ───────▶ │ Chat model    │ LLM
│              │                │              │ ◀─ text ─└───────────────┘
│              │  text + audio  │              │  text    ┌───────────────┐
│              │ ◀───────────── │              │ ───────▶ │ ElevenLabs    │ TTS
└──────────────┘                └──────────────┘ ◀─ mp3 ─ └───────────────┘
```

## Why a backend?

API keys must never ship inside the app, because anyone can pull them out of the app bundle. The phone only talks to our server, and the server holds the Groq and ElevenLabs keys.

## One voice turn

1. The app records audio while the mic button is held (`expo-audio`).
2. The app uploads the recording and the chat history to `POST /api/turn`.
3. The server sends the audio to Groq Whisper and gets back the transcript.
4. The server sends the history plus the transcript to the chat model and gets back the reply.
5. The server sends the reply to ElevenLabs and gets back MP3 audio.
6. The server returns the transcript, the reply, and the audio.
7. The app shows both messages and plays the audio.

## App screens

- **Chat:** a message list, a hold-to-talk mic button, and states for *listening*, *thinking* and *speaking*.
- **Settings (later):** pick a voice, set the server URL.

## Config (server `.env`)

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Whisper STT (and the chat model, if we use Groq) |
| `ELEVENLABS_API_KEY` | TTS |
| `ELEVENLABS_VOICE_ID` | Default voice |
| `CHAT_MODEL` | Chat model ID |
