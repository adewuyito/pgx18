# Roadmap

## Phase 1: basic voice chat
- [x] Backend: `/api/turn` with Groq Whisper, the chat model, and ElevenLabs
- [x] App: hold-to-talk recording, upload, play the reply, show messages
- [ ] Run it on a phone (development build)

## Phase 2: feel
- [x] Realtime audio-to-audio mode (OpenAI `gpt-realtime-2.1-mini` over WebRTC)
- [x] Hands-free turns and interrupting (OpenAI voice activity detection)
- [x] Animated orb for listening / thinking / speaking
- [ ] Test realtime on a real phone with a real key
- [ ] Orb that follows the actual audio level
- [ ] Voice picker

## Open questions
- ~~Which chat model?~~ Decided: Llama 3.3 70B on Groq.
- **Is ElevenLabs only for now?** If it gets swapped out later, keep TTS behind one function.
- ~~Where will the backend be hosted?~~ Decided: Cloudflare Workers.
