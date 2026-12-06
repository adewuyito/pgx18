# Backend API

## `POST /api/turn`

Runs one full voice turn: STT, then the chat model, then TTS.

**Request:** `multipart/form-data`
- `audio`: the recording file (m4a/webm/wav)
- `history`: JSON string, `[{ "role": "user" | "assistant", "content": "..." }]`

**Response:** `200 application/json`
```json
{
  "transcript": "what you said",
  "reply": "what the model said",
  "audio": "<base64 mp3>"
}
```

**Errors:** `400` if the audio is missing or empty. `502` if Groq or ElevenLabs fails, with `{ "error": "...", "stage": "stt" | "chat" | "tts" }`.

## `GET /health`

Returns `{ "ok": true }`.

## Later

- Stream the reply and audio so playback starts sooner.
- Split into `/api/stt`, `/api/chat` and `/api/tts` if the app needs them on their own.

## `POST /api/realtime/session`

Mints a short-lived OpenAI Realtime key for the app (realtime mode). Needs `OPENAI_API_KEY` on the server.

**Response:** `200 application/json`
```json
{ "clientSecret": "ek_...", "expiresAt": 1765000000, "model": "gpt-realtime-2.1-mini" }
```

The app then posts its WebRTC offer to `https://api.openai.com/v1/realtime/calls` with `Authorization: Bearer <clientSecret>` and gets the answer SDP back. Events (transcripts, speaking state) arrive on the `oai-events` data channel.

**Errors:** `503` if `OPENAI_API_KEY` isn't set. `502` if OpenAI refuses, with its message in `error`.
