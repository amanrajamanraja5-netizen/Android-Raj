import { arrayBufferToBase64, base64ToArrayBuffer, floatTo16BitPCM, pcm16BitToFloat32 } from "./audio-utils";

export class AudioStreamer {
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private microhoneBuffer: Float32Array[] = [];
  private onAudioInput: ((base64Data: string) => void) | null = null;
  private mediaStream: MediaStream | null = null;

  private playbackQueue: Float32Array[] = [];
  private isPlaying = false;
  private nextStartTime = 0;

  constructor() {}

  async startMonitoring(onAudioInput: (base64Data: string) => void) {
    this.onAudioInput = onAudioInput;
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 16000,
    });

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      
      // ScriptProcessor is deprecated but often easier for custom PCM handling in these demos
      // Worklet would be better but requires a separate file
      this.processor = this.audioContext.createScriptProcessor(2048, 1, 1);
      
      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);

      this.processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = floatTo16BitPCM(inputData);
        const base64 = arrayBufferToBase64(pcm16.buffer);
        if (this.onAudioInput) {
          this.onAudioInput(base64);
        }
      };
    } catch (err) {
      console.error("Error accessing microphone:", err);
      throw err;
    }
  }

  stopMonitoring() {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.onAudioInput = null;
  }

  // Speaker logic
  // For output, Gemini returns 24kHz PCM
  private speakerContext: AudioContext | null = null;

  initSpeaker() {
    if (!this.speakerContext) {
      this.speakerContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 24000,
      });
      this.nextStartTime = this.speakerContext.currentTime;
    }
  }

  addAudioChunk(base64Data: string) {
    if (!this.speakerContext) this.initSpeaker();
    const buffer = base64ToArrayBuffer(base64Data);
    const pcm16 = new Int16Array(buffer);
    const float32 = pcm16BitToFloat32(pcm16);
    this.playbackQueue.push(float32);
    this.processQueue();
  }

  private async processQueue() {
    if (this.isPlaying || this.playbackQueue.length === 0 || !this.speakerContext) return;

    this.isPlaying = true;
    const chunk = this.playbackQueue.shift()!;
    
    const audioBuffer = this.speakerContext.createBuffer(1, chunk.length, 24000);
    audioBuffer.getChannelData(0).set(chunk);

    const source = this.speakerContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.speakerContext.destination);

    // Schedule slightly ahead to avoid gaps
    const startTime = Math.max(this.speakerContext.currentTime, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + audioBuffer.duration;

    source.onended = () => {
      this.isPlaying = false;
      this.processQueue();
    };
  }

  stopPlayback() {
    this.playbackQueue = [];
    this.isPlaying = false;
    // We can't easily cancel scheduled buffers on AudioContext without keeping track of all sources
    // But clearing the queue prevents new ones.
    if (this.speakerContext) {
      // Re-init context or just let it be. 
      // A full reset might be better to clear scheduled sound.
      this.speakerContext.close();
      this.speakerContext = null;
      this.nextStartTime = 0;
    }
  }
}
