import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import Groq, { toFile } from 'groq-sdk';

const {
  GROQ_API_KEY,
  ELEVENLABS_API_KEY,
  ELEVENLABS_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb',
  CHAT_MODEL = 'llama-3.3-70b-versatile',
  STT_MODEL = 'whisper-large-v3-turbo',
  APP_SECRET,
  PORT = 3000,
} = process.env;

for (const [name, value] of Object.entries({ GROQ_API_KEY, ELEVENLABS_API_KEY })) {
  if (!value) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const SYSTEM_PROMPT =
  'You are a friendly voice assistant. Your replies are spoken aloud, so keep them short ' +
  '(one to three sentences), conversational, and free of markdown, lists, or emoji.';

const MAX_HISTORY = 20;

const groq = new Groq({ apiKey: GROQ_API_KEY });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
const app = express();
app.use(cors());

// Optional shared secret so strangers can't spend your API credit before real auth exists.
app.use('/api', (req, res, next) => {
  if (APP_SECRET && req.get('x-app-secret') !== APP_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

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

async function transcribe(buffer, filename) {
  const result = await groq.audio.transcriptions.create({
    file: await toFile(buffer, filename),
    model: STT_MODEL,
  });
  return result.text.trim();
}

async function chat(history, userText) {
  const completion = await groq.chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-MAX_HISTORY),
      { role: 'user', content: userText },
    ],
  });
  return completion.choices[0].message.content.trim();
}

// The only place that knows about ElevenLabs, so the TTS provider can be swapped later.
async function speak(text) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5' }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer()).toString('base64');
}

function parseHistory(raw) {
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('history must be an array');
  return parsed
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(({ role, content }) => ({ role, content }));
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/turn', upload.single('audio'), async (req, res) => {
  if (!req.file?.size) return res.status(400).json({ error: 'No audio received' });

  let history;
  try {
    history = parseHistory(req.body.history);
  } catch (err) {
    return res.status(400).json({ error: `Bad history: ${err.message}` });
  }

  const started = Date.now();
  try {
    const transcript = await stage('stt', () =>
      transcribe(req.file.buffer, req.file.originalname || 'audio.m4a'),
    );
    if (!transcript) return res.status(400).json({ error: "Couldn't hear anything", stage: 'stt' });

    const reply = await stage('chat', () => chat(history, transcript));
    const audio = await stage('tts', () => speak(reply));

    console.log(`turn ok in ${Date.now() - started}ms: "${transcript}" -> "${reply}"`);
    res.json({ transcript, reply, audio });
  } catch (err) {
    console.error(`turn failed at ${err.stage ?? 'unknown'}:`, err.message);
    res.status(502).json({ error: err.message, stage: err.stage });
  }
});

app.listen(PORT, '0.0.0.0', () => console.log(`pgx18 server on http://0.0.0.0:${PORT}`));
