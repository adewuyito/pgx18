# Architecture

The app has two modes. Both keep every real API key on our Node server.

## Why a backend?

API keys must never ship inside the app, because anyone can pull them out of the app bundle. The server holds the OpenAI, Groq and ElevenLabs keys and gives the phone only what it needs.

## Realtime mode (default)

```
┌───────────┐ 1. POST /api/realtime/session ┌────────────┐  client_secrets  ┌────────────┐
│  Phone    │ ─────────────────────────────▶│  Node      │ ───────────────▶ │  OpenAI    │
│  (Expo)   │ ◀─── short-lived key ──────── │  server    │ ◀─── ek_... ──── │  Realtime  │
│           │ 2. WebRTC audio + "oai-events" data channel, straight to OpenAI │            │
│           │ ◀═════════════════════════════════════════════════════════════▶ │            │
└───────────┘                                                                └────────────┘
```

1. The user taps **Start**. The app calls `POST /api/realtime/session`.
2. The server calls OpenAI's `POST /v1/realtime/client_secrets` with the session settings (model, voice, system prompt, transcription, semantic voice detection) and returns the short-lived key.
3. The app opens a WebRTC peer connection with the microphone attached (`react-native-webrtc` on phones, the browser's own on web) and a data channel named `oai-events`.
4. The app posts its SDP offer to `https://api.openai.com/v1/realtime/calls` using the short-lived key and applies the SDP answer. The call is now live.
5. OpenAI detects when the user starts and stops talking, replies with streamed audio on the call, and stops if the user interrupts.
6. Events on the data channel drive the screen:

| Event | App reaction |
|---|---|
| `input_audio_buffer.speech_started` | Orb: *hearing you* |
| `input_audio_buffer.speech_stopped` | Orb: *thinking* |
| `conversation.item.added` | Adds a message slot in the right order |
| `conversation.item.input_audio_transcription.completed` | Fills in what the user said |
| `response.output_audio_transcript.delta` | Fills in the reply word by word |
| `output_audio_buffer.started` / `stopped` | Orb: *speaking* / back to *listening* |
| `error` | Shows the message on screen |

On phones, the in-call audio is forced to the loudspeaker (`react-native-incall-manager`), otherwise iOS plays it from the earpiece.

## Hold-to-talk mode

```
┌───────────┐  audio + history  ┌────────────┐ ──▶ Groq Whisper (speech → text)
│  Phone    │ ────────────────▶ │  Node      │ ──▶ Llama 3.3 70B on Groq (reply)
│  (Expo)   │ ◀── text + mp3 ── │  server    │ ──▶ ElevenLabs (text → speech)
└───────────┘                   └────────────┘
```

1. The app records audio while the mic button is held (`expo-audio`).
2. The app uploads the recording and the chat history to `POST /api/turn`.
3. The server sends the audio to Groq Whisper and gets back the transcript.
4. The server sends the history plus the transcript to Llama on Groq and gets back the reply.
5. The server sends the reply to ElevenLabs and gets back MP3 audio.
6. The server returns the transcript, the reply and the audio.
7. The app shows both messages and plays the audio.

ElevenLabs is only called from one server function, so it can be swapped for another voice provider later.

## App screens

- **Tabs:** Realtime (default) and Hold to talk. Switching tabs ends any live call.
- **Realtime:** animated orb with its state, live transcript, Start / End and Mute.
- **Hold to talk:** chat bubbles and a hold-to-talk mic button with *listening*, *thinking* and *speaking* states.
- **Settings (later):** pick a voice, set the server URL.

## Server configuration

All settings, with defaults, are listed in the README under "Configuration" and in `server/.env.example`.
