import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Orb } from './realtime/Orb';
import { type Status, useRealtime } from './realtime/useRealtime';

const LABEL: Record<Status, string> = {
  idle: 'Tap Start to talk',
  connecting: 'Connecting…',
  listening: 'Listening',
  userSpeaking: 'Hearing you…',
  thinking: 'Thinking…',
  speaking: 'Speaking (talk to interrupt)',
};

export default function RealtimeScreen() {
  const { status, messages, error, muted, start, stop, setMuted } = useRealtime();
  const list = useRef<FlatList>(null);
  const live = status !== 'idle';
  const shown = messages.filter((m) => m.text.trim());

  useEffect(() => {
    if (shown.length) list.current?.scrollToEnd({ animated: true });
  }, [shown.length, shown.at(-1)?.text]);

  return (
    <View style={styles.container}>
      <View style={styles.stage}>
        <Orb status={muted && live ? 'idle' : status} />
        <Text style={styles.label}>{muted && live ? 'Muted' : LABEL[status]}</Text>
      </View>

      <FlatList
        ref={list}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={shown}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => (
          <Text style={[styles.line, item.role === 'user' ? styles.user : styles.assistant]}>
            {item.text}
          </Text>
        )}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.controls}>
        {live && (
          <Pressable onPress={() => setMuted(!muted)} style={[styles.button, styles.secondary]}>
            <Text style={styles.buttonText}>{muted ? 'Unmute' : 'Mute'}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={live ? stop : start}
          disabled={status === 'connecting'}
          style={[styles.button, live ? styles.end : styles.startBtn]}
        >
          <Text style={styles.buttonText}>{live ? 'End' : 'Start'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  stage: { alignItems: 'center', paddingTop: 24, paddingBottom: 8 },
  label: { color: '#adb5bd', fontSize: 15, marginTop: 8 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 24, paddingVertical: 12, gap: 10 },
  line: { fontSize: 16, lineHeight: 23 },
  user: { color: '#91a7ff', textAlign: 'right' },
  assistant: { color: '#f1f3f5' },
  error: { color: '#ff6b6b', textAlign: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingBottom: 32, paddingTop: 8 },
  button: { paddingVertical: 16, paddingHorizontal: 36, borderRadius: 32 },
  startBtn: { backgroundColor: '#3b5bdb' },
  end: { backgroundColor: '#e03131' },
  secondary: { backgroundColor: '#343a40' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
