// Types for the platform-specific peer.native.ts / peer.web.ts (Metro picks the right file).

export type Peer = {
  /** An RTCPeerConnection (react-native-webrtc on phones, the browser's own on web). */
  pc: any;
  setMuted(muted: boolean): void;
  close(): void;
};

/** Opens a peer connection with the microphone attached and the remote audio routed to the speaker. */
export function openPeer(): Promise<Peer>;
