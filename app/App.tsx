import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  AudioPlayer,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File, Paths } from 'expo-file-system';

const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://localhost:3000';
const APP_SECRET = process.env.EXPO_PUBLIC_APP_SECRET;
const MIN_RECORDING_MS = 400;

type Message = { id: string; role: 'user' | 'assistant'; content: string };
type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

const PHASE_LABEL: Record<Phase, string> = {
  idle: 'Hold to talk',
  listening: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
};

export default function App() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useRef<AudioPlayer | null>(null);
  const pressedAt = useRef(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) setError('Microphone permission is needed to talk.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    })();
    return () => player.current?.remove();
  }, []);

  async function startRecording() {
    if (phase !== 'idle') return;
    setError(null);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      pressedAt.current = Date.now();
      setPhase('listening');
    } catch (e) {
      setError(`Couldn't start the mic: ${String(e)}`);
    }
  }

  async function stopRecording() {
    if (phase !== 'listening') return;
    await recorder.stop();
    const uri = recorder.uri;
    if (!uri || Date.now() - pressedAt.current < MIN_RECORDING_MS) {
      setPhase('idle');
      setError('Hold the button while you speak.');
      return;
    }
    setPhase('thinking');
    try {
      await sendTurn(uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase('idle');
    }
  }

  async function sendTurn(uri: string) {
    const form = new FormData();
    if (Platform.OS === 'web') {
      // On web the recorder gives a blob: URL, so upload the actual Blob.
      const blob = await (await fetch(uri)).blob();
      form.append('audio', blob, 'speech.webm');
    } else {
      form.append('audio', { uri, name: 'speech.m4a', type: 'audio/m4a' } as unknown as Blob);
    }
    form.append('history', JSON.stringify(messages.map(({ role, content }) => ({ role, content }))));

    const res = await fetch(`${SERVER_URL}/api/turn`, {
      method: 'POST',
      body: form,
      headers: APP_SECRET ? { 'x-app-secret': APP_SECRET } : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Server error ${res.status}`);

    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `${now}-u`, role: 'user', content: data.transcript },
      { id: `${now}-a`, role: 'assistant', content: data.reply },
    ]);
    await play(data.audio);
  }

  async function play(base64: string) {
    // Web has no file cache, so play straight from a data URL there.
    const file = Platform.OS === 'web' ? null : new File(Paths.cache, `reply-${Date.now()}.mp3`);
    await file?.write(base64, { encoding: 'base64' });
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

    player.current?.remove();
    const p = createAudioPlayer(file ? file.uri : `data:audio/mpeg;base64,${base64}`);
    player.current = p;
    setPhase('speaking');
    const sub = p.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) {
        sub.remove();
        file?.delete();
        setPhase('idle');
      }
    });
    p.play();
  }

  const busy = phase === 'thinking' || phase === 'speaking';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <Text style={styles.title}>pgx18</Text>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={messages}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={<Text style={styles.empty}>Hold the button and say hello.</Text>}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.user : styles.assistant]}>
            <Text style={styles.bubbleText}>{item.content}</Text>
          </View>
        )}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.footer}>
        <Pressable
          onPressIn={startRecording}
          onPressOut={stopRecording}
          disabled={busy}
          style={[styles.mic, phase === 'listening' && styles.micActive, busy && styles.micBusy]}
        >
          {phase === 'thinking' ? (
            <ActivityIndicator color="#fff" size="large" />
          ) : (
            <Text style={styles.micIcon}>{phase === 'speaking' ? '🔊' : '🎙️'}</Text>
          )}
        </Pressable>
        <Text style={styles.phase}>{PHASE_LABEL[phase]}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1115' },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', textAlign: 'center', paddingVertical: 16 },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10 },
  empty: { color: '#7a7f8a', textAlign: 'center', marginTop: 48 },
  bubble: { maxWidth: '80%', padding: 12, borderRadius: 16 },
  user: { alignSelf: 'flex-end', backgroundColor: '#3b5bdb' },
  assistant: { alignSelf: 'flex-start', backgroundColor: '#22262e' },
  bubbleText: { color: '#fff', fontSize: 16, lineHeight: 22 },
  error: { color: '#ff6b6b', textAlign: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  footer: { alignItems: 'center', paddingBottom: 32, paddingTop: 8 },
  mic: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#3b5bdb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micActive: { backgroundColor: '#e03131', transform: [{ scale: 1.1 }] },
  micBusy: { backgroundColor: '#495057' },
  micIcon: { fontSize: 36 },
  phase: { color: '#adb5bd', marginTop: 12, fontSize: 14 },
});
