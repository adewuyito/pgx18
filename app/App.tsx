import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import RealtimeScreen from './src/RealtimeScreen';
import ClassicScreen from './src/ClassicScreen';

type Mode = 'realtime' | 'classic';

export default function App() {
  const [mode, setMode] = useState<Mode>('realtime');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <Text style={styles.title}>pgx18</Text>
      <View style={styles.tabs}>
        {(['realtime', 'classic'] as const).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} style={[styles.tab, mode === m && styles.tabOn]}>
            <Text style={[styles.tabText, mode === m && styles.tabTextOn]}>
              {m === 'realtime' ? 'Realtime' : 'Hold to talk'}
            </Text>
          </Pressable>
        ))}
      </View>
      {/* Switching tabs unmounts the other screen, which ends any live call. */}
      {mode === 'realtime' ? <RealtimeScreen /> : <ClassicScreen />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1115' },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', textAlign: 'center', paddingTop: 16 },
  tabs: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: '#1a1d23',
    borderRadius: 20,
    padding: 4,
    marginTop: 12,
  },
  tab: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 16 },
  tabOn: { backgroundColor: '#343a40' },
  tabText: { color: '#868e96', fontSize: 14, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
});
