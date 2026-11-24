# pgx18

A voice chat app. You talk to an AI model, and it talks back.

> **Status:** documentation only. No code yet.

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
| Chat model | **Not chosen yet.** Suggested: Llama on Groq |
| TTS | ElevenLabs (for now) |

## Docs

- [Architecture](docs/architecture.md): the parts and how a voice turn moves through them
- [API](docs/api.md): the backend endpoints
- [Roadmap](docs/roadmap.md): build order and open questions
