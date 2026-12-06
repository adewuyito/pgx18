import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { Status } from './useRealtime';

// How the orb moves in each state: scale range, how fast it pulses, and its colour.
const LOOKS: Record<Status, { from: number; to: number; ms: number; color: string }> = {
  idle: { from: 1, to: 1, ms: 1000, color: '#343a40' },
  connecting: { from: 0.92, to: 1, ms: 700, color: '#495057' },
  listening: { from: 1, to: 1.05, ms: 1600, color: '#3b5bdb' },
  userSpeaking: { from: 1.05, to: 1.18, ms: 350, color: '#4c6ef5' },
  thinking: { from: 0.95, to: 1.02, ms: 500, color: '#7048e8' },
  speaking: { from: 1, to: 1.22, ms: 280, color: '#e8f0ff' },
};

export function Orb({ status, size = 180 }: { status: Status; size?: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const look = LOOKS[status];

  useEffect(() => {
    scale.setValue(look.from);
    if (look.from === look.to) return;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: look.to, duration: look.ms, easing: ease, useNativeDriver: true }),
        Animated.timing(scale, { toValue: look.from, duration: look.ms, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.wrap, { width: size * 1.4, height: size * 1.4 }]}>
      <Animated.View
        style={[
          styles.halo,
          { width: size * 1.3, height: size * 1.3, borderRadius: size, backgroundColor: look.color },
          { transform: [{ scale }] },
        ]}
      />
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: look.color,
          transform: [{ scale }],
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', opacity: 0.18 },
});
