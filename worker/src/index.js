// pgx18 backend as a Cloudflare Worker. Same endpoints as server/index.js:
//   GET  /health
//   POST /api/realtime/session   short-lived OpenAI Realtime key (realtime mode)
//   POST /api/turn               Groq Whisper -> Llama on Groq -> ElevenLabs (hold-to-talk mode)
//
// Secrets (set with `npx wrangler secret put NAME`): OPENAI_API_KEY, GROQ_API_KEY,
// ELEVENLABS_API_KEY, APP_SECRET. Plain settings live in wrangler.jsonc "vars".

const SYSTEM_PROMPT =
  'You are a friendly voice assistant. Your replies are spoken aloud, so keep them short ' +
  '(one to three sentences), conversational, and free of markdown, lists, or emoji.';

const MAX_HISTORY = 20;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-app-secret',
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });

const modes = (env) => ({
  realtime: Boolean(env.OPENAI_API_KEY),
  classic: Boolean(env.GROQ_API_KEY && env.ELEVENLABS_API_KEY),
});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (pathname === '/health' && request.method === 'GET') {
      return json({ ok: true, modes: modes(env) });
    }

    if (pathname.startsWith('/api/')) {
      // Optional shared secret so strangers can't spend your API credit before real auth exists.
      if (env.APP_SECRET && request.headers.get('x-app-secret') !== env.APP_SECRET) {
        return json({ error: 'Unauthorized' }, 401);
      }
      if (pathname === '/api/realtime/session' && request.method === 'POST') {
        return realtimeSession(env);
      }
      if (pathname === '/api/turn' && request.method === 'POST') {
        return turn(request, env);
      }
    }

    return json({ error: 'Not found' }, 404);
  },
};

// Realtime mode: mint a short-lived OpenAI key so the phone can open a WebRTC call
// straight to OpenAI. The real OPENAI_API_KEY never leaves Cloudflare.
async function realtimeSession(env) {
  if (!modes(env).realtime) {
    return json({ error: 'Realtime mode is off: set the OPENAI_API_KEY secret' }, 503);
  }
  const model = env.REALTIME_MODEL || 'gpt-realtime-2.1-mini';
  try {
    const r = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session: {
          type: 'realtime',
          model,
          instructions: SYSTEM_PROMPT,
          audio: {
            input: {
              transcription: { model: env.REALTIME_TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe' },
              turn_detection: { type: 'semantic_vad' },
            },
            output: { voice: env.REALTIME_VOICE || 'marin' },
          },
        },
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const message = data.error?.message ?? `OpenAI ${r.status}`;
      console.error('realtime session failed:', message);
      return json({ error: message }, 502);
    }
    return json({ clientSecret: data.value, expiresAt: data.expires_at, model });
  } catch (err) {
    console.error('realtime session failed:', err.message);
    return json({ error: err.message }, 502);
  }
}

class StageError extends Error {
  constructor(stage, cause) {
    super(cause?.message ?? String(cause));
    this.stage = stage;
  }
}

async function stage(name, fn) {
  try {
    return await fn();
  } catch (err) {
    throw new StageError(name, err);
  }
}

async function transcribe(env, audio) {
  const form = new FormData();
  form.append('file', audio, audio.name || 'audio.m4a');
  form.append('model', env.STT_MODEL || 'whisper-large-v3-turbo');
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: form,
  });
  if (!r.ok) throw new Error(`Groq STT ${r.status}: ${await r.text()}`);
  return ((await r.json()).text ?? '').trim();
}

async function chat(env, history, userText) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.CHAT_MODEL || 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...history.slice(-MAX_HISTORY),
        { role: 'user', content: userText },
      ],
    }),
  });
  if (!r.ok) throw new Error(`Groq chat ${r.status}: ${await r.text()}`);
  return (await r.json()).choices[0].message.content.trim();
}

// The only place that knows about ElevenLabs, so the TTS provider can be swapped later.
async function speak(env, text) {
  const voice = env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb';
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5' }),
    },
  );
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${await r.text()}`);
  return toBase64(new Uint8Array(await r.arrayBuffer()));
}

// btoa needs a binary string; build it in chunks so large MP3s don't blow the call stack.
function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function parseHistory(raw) {
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('history must be an array');
  return parsed
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(({ role, content }) => ({ role, content }));
}

async function turn(request, env) {
  if (!modes(env).classic) {
    return json(
      { error: 'Classic mode is off: set the GROQ_API_KEY and ELEVENLABS_API_KEY secrets' },
      503,
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'Expected multipart/form-data' }, 400);
  }
  const audio = form.get('audio');
  if (!(audio instanceof File) || !audio.size) return json({ error: 'No audio received' }, 400);
  if (audio.size > MAX_AUDIO_BYTES) return json({ error: 'Audio too large' }, 413);

  let history;
  try {
    history = parseHistory(form.get('history'));
  } catch (err) {
    return json({ error: `Bad history: ${err.message}` }, 400);
  }

  const started = Date.now();
  try {
    const transcript = await stage('stt', () => transcribe(env, audio));
    if (!transcript) return json({ error: "Couldn't hear anything", stage: 'stt' }, 400);

    const reply = await stage('chat', () => chat(env, history, transcript));
    const audioB64 = await stage('tts', () => speak(env, reply));

    console.log(`turn ok in ${Date.now() - started}ms`);
    return json({ transcript, reply, audio: audioB64 });
  } catch (err) {
    console.error(`turn failed at ${err.stage ?? 'unknown'}:`, err.message);
    return json({ error: err.message, stage: err.stage }, 502);
  }
}
