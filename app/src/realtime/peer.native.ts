import { mediaDevices, RTCPeerConnection } from 'react-native-webrtc';
import InCallManager from 'react-native-incall-manager';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import type { Peer } from './peer';

export async function openPeer(): Promise<Peer> {
  const { granted } = await requestRecordingPermissionsAsync();
  if (!granted) throw new Error('Microphone permission is needed to talk.');

  const pc = new RTCPeerConnection({});
  const stream = await mediaDevices.getUserMedia({ audio: true, video: false });
  stream.getTracks().forEach((track) => pc.addTrack(track, stream));

  // react-native-webrtc plays the remote audio track by itself. Without this, iOS routes a
  // call's audio to the earpiece; force the loudspeaker like a speakerphone call.
  InCallManager.start({ media: 'audio' });
  InCallManager.setForceSpeakerphoneOn(true);

  return {
    pc,
    setMuted(muted) {
      stream.getAudioTracks().forEach((track) => (track.enabled = !muted));
    },
    close() {
      stream.getTracks().forEach((track) => track.stop());
      pc.close();
      InCallManager.stop();
    },
  };
}
