import { useCallback, useEffect, useRef, useState } from 'react';
import { authHeaders, SERVER_URL } from '../config';
import { openPeer, type Peer } from './peer';

export type Status =
  | 'idle'
  | 'connecting'
  | 'listening' // connected, waiting for the user
  | 'userSpeaking'
  | 'thinking'
  | 'speaking'; // the model's voice is playing

export type Message = { id: string; role: 'user' | 'assistant'; text: string };

const OPENAI_CALLS_URL = 'https://api.openai.com/v1/realtime/calls';

/**
 * A live audio-to-audio conversation with OpenAI's Realtime API over WebRTC.
 * Our server mints a short-lived key; the phone then talks to OpenAI directly.
 * Turn-taking and interrupting are handled by OpenAI's voice activity detection.
 */
export function useRealtime() {
  const [status, setStatus] = useState<Status>('idle');
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const peer = useRef<Peer | null>(null);

  // Insert a message in arrival order, or update it if we've already seen its item id.
  const upsert = useCallback(
    (id: string, role: Message['role'], update: (text: string) => string) => {
      setMessages((prev) => {
        const i = prev.findIndex((m) => m.id === id);
        if (i === -1) return [...prev, { id, role, text: update('') }];
        const next = prev.slice();
        next[i] = { ...next[i], text: update(next[i].text) };
        return next;
      });
    },
    [],
  );

  const handleEvent = useCallback(
    (event: any) => {
      switch (event.type) {
        case 'conversation.item.added':
        case 'conversation.item.created': {
          const item = event.item;
          if (item?.type === 'message' && (item.role === 'user' || item.role === 'assistant')) {
            upsert(item.id, item.role, (t) => t);
          }
          break;
        }
        case 'input_audio_buffer.speech_started':
          setStatus('userSpeaking');
          break;
        case 'input_audio_buffer.speech_stopped':
          setStatus('thinking');
          break;
        case 'conversation.item.input_audio_transcription.delta':
          upsert(event.item_id, 'user', (t) => t + (event.delta ?? ''));
          break;
        case 'conversation.item.input_audio_transcription.completed':
          upsert(event.item_id, 'user', () => (event.transcript ?? '').trim());
          break;
        case 'response.output_audio_transcript.delta':
        case 'response.audio_transcript.delta':
          upsert(event.item_id, 'assistant', (t) => t + (event.delta ?? ''));
          break;
        case 'response.output_audio_transcript.done':
        case 'response.audio_transcript.done':
          upsert(event.item_id, 'assistant', () => event.transcript ?? '');
          break;
        case 'output_audio_buffer.started':
          setStatus('speaking');
          break;
        case 'output_audio_buffer.stopped':
        case 'output_audio_buffer.cleared':
          setStatus((s) => (s === 'speaking' ? 'listening' : s));
          break;
        case 'error':
          setError(event.error?.message ?? 'Something went wrong');
          break;
      }
    },
    [upsert],
  );

  const stop = useCallback(() => {
    peer.current?.close();
    peer.current = null;
    setMutedState(false);
    setStatus('idle');
  }, []);

  const start = useCallback(async () => {
    if (peer.current) return;
    setError(null);
    setStatus('connecting');
    try {
      const sessionRes = await fetch(`${SERVER_URL}/api/realtime/session`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const session = await sessionRes.json().catch(() => ({}));
      if (!sessionRes.ok) throw new Error(session.error ?? `Server error ${sessionRes.status}`);

      const p = await openPeer();
      peer.current = p;
      const { pc } = p;

      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setError('Connection lost.');
          stop();
        }
      });

      const channel = pc.createDataChannel('oai-events');
      channel.addEventListener('open', () => setStatus('listening'));
      channel.addEventListener('message', (e: { data: string }) => {
        try {
          handleEvent(JSON.parse(e.data));
        } catch {
          // ignore anything that isn't JSON
        }
      });

      const offer = await pc.createOffer({});
      await pc.setLocalDescription(offer);
      const answerRes = await fetch(OPENAI_CALLS_URL, {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${session.clientSecret}`,
          'Content-Type': 'application/sdp',
        },
      });
      const answer = await answerRes.text();
      if (!answerRes.ok) throw new Error(`OpenAI ${answerRes.status}: ${answer.slice(0, 200)}`);
      await pc.setRemoteDescription({ type: 'answer', sdp: answer });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      stop();
    }
  }, [handleEvent, stop]);

  const setMuted = useCallback((value: boolean) => {
    peer.current?.setMuted(value);
    setMutedState(value);
  }, []);

  useEffect(() => () => peer.current?.close(), []);

  return { status, messages, error, muted, start, stop, setMuted };
}
