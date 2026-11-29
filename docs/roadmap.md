# Roadmap

## Phase 1: basic voice chat
- [x] Backend: `/api/turn` with Groq Whisper, the chat model, and ElevenLabs
- [x] App: hold-to-talk recording, upload, play the reply, show messages
- [ ] Run it on a phone with Expo Go

## Phase 2: feel
- [ ] Streaming replies and audio
- [ ] Interrupt the model while it is speaking
- [ ] Voice picker

## Open questions
- ~~Which chat model?~~ Decided: Llama 3.3 70B on Groq.
- **Is ElevenLabs only for now?** If it gets swapped out later, keep TTS behind one function.
- **Where will the backend be hosted?**
