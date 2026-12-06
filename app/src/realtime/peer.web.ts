import type { Peer } from './peer';

export async function openPeer(): Promise<Peer> {
  const pc = new RTCPeerConnection();
  const audio = document.createElement('audio');
  audio.autoplay = true;
  pc.ontrack = (event) => {
    audio.srcObject = event.streams[0];
  };

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => pc.addTrack(track, stream));

  return {
    pc,
    setMuted(muted) {
      stream.getAudioTracks().forEach((track) => (track.enabled = !muted));
    },
    close() {
      stream.getTracks().forEach((track) => track.stop());
      pc.close();
      audio.srcObject = null;
    },
  };
}
