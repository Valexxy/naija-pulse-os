/**
 * Serverless Local Hotspot / LAN WebRTC Media Mirroring Engine
 * Captures <video> or <audio> MediaStream and streams directly to another device
 * on the same Wi-Fi / Hotspot without requiring internet on the receiving device.
 */

export function encodeSignal(prefix: "NP-OFFER" | "NP-ANSWER", desc: RTCSessionDescriptionInit): string {
  const json = JSON.stringify({ t: desc.type, s: desc.sdp });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return `${prefix}:${btoa(bin)}`;
}

export function decodeSignal(raw: string): RTCSessionDescriptionInit | null {
  try {
    const cleaned = raw.trim().replace(/^NP-(OFFER|ANSWER):/i, "");
    const bin = atob(cleaned);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { t?: RTCSdpType; s?: string };
    if (!parsed.t || !parsed.s) return null;
    return { type: parsed.t, sdp: parsed.s };
  } catch {
    return null;
  }
}

export function captureElementStream(el: HTMLMediaElement): MediaStream | null {
  try {
    const cap = el as HTMLMediaElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    if (typeof cap.captureStream === "function") return cap.captureStream();
    if (typeof cap.mozCaptureStream === "function") return cap.mozCaptureStream();
  } catch {}
  return null;
}

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 1800): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pc.removeEventListener("icegatheringstatechange", onChange);
      resolve();
    }, timeoutMs);
    const onChange = () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", onChange);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", onChange);
  });
}

export async function createMirrorHost(
  mediaEl: HTMLMediaElement,
  onStateChange?: (state: RTCPeerConnectionState) => void
): Promise<{
  pc: RTCPeerConnection;
  offerCode: string;
  acceptAnswer: (answerCode: string) => Promise<boolean>;
  close: () => void;
}> {
  const stream = captureElementStream(mediaEl);
  if (!stream) {
    throw new Error("Stream capture blocked (enable proxy or play a CORS-ready stream first).");
  }

  // Empty iceServers works directly over local Wi-Fi / Phone Hotspot without internet
  const pc = new RTCPeerConnection({ iceServers: [] });
  pc.onconnectionstatechange = () => onStateChange?.(pc.connectionState);

  stream.getTracks().forEach((track) => {
    pc.addTrack(track, stream);
  });

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceComplete(pc);

  const localDesc = pc.localDescription || offer;
  const offerCode = encodeSignal("NP-OFFER", localDesc);

  return {
    pc,
    offerCode,
    acceptAnswer: async (answerCode: string) => {
      const desc = decodeSignal(answerCode);
      if (!desc) return false;
      await pc.setRemoteDescription(new RTCSessionDescription(desc));
      return true;
    },
    close: () => {
      try {
        pc.close();
      } catch {}
    },
  };
}

export async function joinMirrorOffer(
  offerCode: string,
  onStream: (stream: MediaStream) => void,
  onStateChange?: (state: RTCPeerConnectionState) => void
): Promise<{
  pc: RTCPeerConnection;
  answerCode: string;
  close: () => void;
}> {
  const desc = decodeSignal(offerCode);
  if (!desc) throw new Error("Invalid mirror offer code.");

  const pc = new RTCPeerConnection({ iceServers: [] });
  pc.onconnectionstatechange = () => onStateChange?.(pc.connectionState);
  pc.ontrack = (ev) => {
    if (ev.streams?.[0]) {
      onStream(ev.streams[0]);
    }
  };

  await pc.setRemoteDescription(new RTCSessionDescription(desc));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIceComplete(pc);

  const localDesc = pc.localDescription || answer;
  return {
    pc,
    answerCode: encodeSignal("NP-ANSWER", localDesc),
    close: () => {
      try {
        pc.close();
      } catch {}
    },
  };
}
