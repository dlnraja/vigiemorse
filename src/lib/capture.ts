import { encodeWav } from "./wav";

const WORKLET = `
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.parts = [];
    this.count = 0;
    this.limit = Math.floor(sampleRate * 0.8);
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      const copy = new Float32Array(channel);
      this.parts.push(copy);
      this.count += copy.length;
      if (this.count >= this.limit) {
        const merged = new Float32Array(this.count);
        let offset = 0;
        for (const part of this.parts) {
          merged.set(part, offset);
          offset += part.length;
        }
        this.port.postMessage(merged);
        this.parts = [];
        this.count = 0;
      }
    }
    return true;
  }
}
registerProcessor("vigie-capture", CaptureProcessor);
`;

export async function startAmbientCapture(onWav: (bytes: Uint8Array, rms: number) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
  const context = new AudioContext();
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const source = context.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(context, "vigie-capture");
  node.port.onmessage = (event: MessageEvent<Float32Array>) => {
    let sum = 0;
    for (const sample of event.data) sum += sample * sample;
    const rms = Math.sqrt(sum / Math.max(1, event.data.length));
    onWav(encodeWav(event.data, context.sampleRate), rms);
  };
  source.connect(node);
  return () => {
    source.disconnect();
    node.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };
}
