/**
 * Audio Reactive Engine for Pixel Popper 3D
 * Supports Microphone input, Procedural Synth Beat generation, and Audio File playback.
 * Analyzes audio frequency bands (Bass, Mids, Treble, Overall) and transient beats.
 */

export type AudioSourceMode = 'microphone' | 'procedural_beat' | 'audio_file';

export interface AudioLevels {
  overall: number; // 0.0 to 1.0
  bass: number;    // 0.0 to 1.0
  mids: number;    // 0.0 to 1.0
  treble: number;  // 0.0 to 1.0
  peak: boolean;   // beat attack detected
  rawSpectrum: Uint8Array;
}

export class AudioReactiveManager {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private mediaElementSource: MediaElementAudioSourceNode | null = null;

  // Procedural Synth loop timer
  private synthIntervalId: number | null = null;
  private synthStep = 0;
  private isSynthRunning = false;

  private currentSource: AudioSourceMode = 'procedural_beat';
  private isEnabled = false;

  private frequencyData: Uint8Array = new Uint8Array(128);
  private smoothedBass = 0;
  private smoothedMids = 0;
  private smoothedTreble = 0;
  private smoothedOverall = 0;
  private prevBass = 0;

  constructor() {
    // Lazy AudioContext creation on start
  }

  private initContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;
      this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    return this.audioCtx;
  }

  public async setSource(source: AudioSourceMode, audioFileBlobUrl?: string): Promise<boolean> {
    this.stopCurrent();
    this.currentSource = source;

    if (!this.isEnabled) return true;

    try {
      const ctx = this.initContext();
      if (!this.analyser) return false;

      if (source === 'microphone') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.micStream = stream;
        this.micSource = ctx.createMediaStreamSource(stream);
        this.micSource.connect(this.analyser);
        return true;
      } else if (source === 'procedural_beat') {
        this.startProceduralSynth();
        return true;
      } else if (source === 'audio_file' && audioFileBlobUrl) {
        if (!this.audioElement) {
          this.audioElement = new Audio();
          this.audioElement.crossOrigin = 'anonymous';
          this.audioElement.loop = true;
        }
        this.audioElement.src = audioFileBlobUrl;
        if (!this.mediaElementSource) {
          this.mediaElementSource = ctx.createMediaElementSource(this.audioElement);
          this.mediaElementSource.connect(this.analyser);
          this.analyser.connect(ctx.destination);
        }
        await this.audioElement.play();
        return true;
      }
      return false;
    } catch (err) {
      console.warn('Audio initialization warning:', err);
      // Fallback to procedural beat if mic permission denied
      if (source === 'microphone') {
        this.currentSource = 'procedural_beat';
        this.startProceduralSynth();
      }
      return false;
    }
  }

  public async startMicrophone(): Promise<boolean> {
    this.isEnabled = true;
    return this.setSource('microphone');
  }

  public stopMicrophone(): void {
    if (this.currentSource === 'microphone') {
      this.stopCurrent();
    }
  }

  public startProceduralBeat(): void {
    this.isEnabled = true;
    this.setSource('procedural_beat');
  }

  public stopProceduralBeat(): void {
    if (this.currentSource === 'procedural_beat') {
      this.stopProceduralSynth();
    }
  }

  public async loadAudioFile(file: File): Promise<boolean> {
    this.isEnabled = true;
    const url = URL.createObjectURL(file);
    return this.setSource('audio_file', url);
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (enabled) {
      this.initContext();
      if (this.currentSource === 'procedural_beat' && !this.isSynthRunning) {
        this.startProceduralSynth();
      }
    } else {
      this.stopCurrent();
    }
  }

  public getIsEnabled(): boolean {
    return this.isEnabled;
  }

  public getSource(): AudioSourceMode {
    return this.currentSource;
  }

  /**
   * Procedural Web Audio electronic drum & bass synth generator
   * Plays a rhythmically rich 120 BPM pattern with sub-bass kick, snappy snare, and synth arpeggio
   */
  private startProceduralSynth(): void {
    if (this.isSynthRunning) return;
    const ctx = this.initContext();
    if (!this.analyser) return;

    this.isSynthRunning = true;
    const bpm = 124;
    const stepDurationMs = (60 / bpm / 4) * 1000; // 16th notes

    // Master bus to analyser and subtle speaker output
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.7, ctx.currentTime);
    masterGain.connect(this.analyser);
    // Connect softly to speakers so user can hear the groove
    masterGain.connect(ctx.destination);

    // Arpeggio notes (Pentatonic / Minor scale)
    const arpNotes = [130.81, 155.56, 174.61, 196.00, 233.08, 261.63, 311.13, 349.23];

    const playKick = (time: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(35, time + 0.15);
      gain.gain.setValueAtTime(1.0, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.25);
    };

    const playSnare = (time: number) => {
      // Noise burst
      const bufferSize = ctx.sampleRate * 0.12;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1000;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      noise.start(time);
      noise.stop(time + 0.15);
    };

    const playSynthArp = (time: number, freq: number) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, time);
      filter.frequency.exponentialRampToValueAtTime(400, time + 0.18);
      gain.gain.setValueAtTime(0.25, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(time);
      osc.stop(time + 0.22);
    };

    const interval = window.setInterval(() => {
      if (!this.isSynthRunning || !this.audioCtx) return;
      const t = this.audioCtx.currentTime;
      const step = this.synthStep % 16;

      // 4-on-the-floor kick with syncopated accents
      if (step === 0 || step === 4 || step === 8 || step === 12 || step === 14) {
        playKick(t);
      }

      // Snare on 4 and 12
      if (step === 4 || step === 12) {
        playSnare(t);
      }

      // Melodic synth arpeggio
      if (step % 2 === 0 || step === 7 || step === 15) {
        const noteIdx = (this.synthStep * 3) % arpNotes.length;
        playSynthArp(t, arpNotes[noteIdx]);
      }

      this.synthStep++;
    }, stepDurationMs);

    this.synthIntervalId = interval;
  }

  private stopProceduralSynth(): void {
    this.isSynthRunning = false;
    if (this.synthIntervalId !== null) {
      clearInterval(this.synthIntervalId);
      this.synthIntervalId = null;
    }
  }

  private stopCurrent(): void {
    this.stopProceduralSynth();
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
    }
  }

  /**
   * Sample current frequency spectra and calculate normalized band amplitudes
   */
  public getLevels(sensitivity = 1.0): AudioLevels {
    if (!this.isEnabled || !this.analyser) {
      return {
        overall: 0,
        bass: 0,
        mids: 0,
        treble: 0,
        peak: false,
        rawSpectrum: this.frequencyData
      };
    }

    (this.analyser as any).getByteFrequencyData(this.frequencyData);
    const binCount = this.analyser.frequencyBinCount; // 128

    // Bins division (approx @ 44.1kHz sampling rate):
    // Bin width ~ 172 Hz
    // Bass: bins 1 - 5 (~30Hz - 860Hz)
    // Mids: bins 6 - 28 (~1kHz - 4.8kHz)
    // Treble: bins 29 - 80 (~5kHz - 14kHz)
    let sumBass = 0;
    let countBass = 0;
    for (let i = 1; i <= 5 && i < binCount; i++) {
      sumBass += this.frequencyData[i];
      countBass++;
    }
    const rawBass = countBass ? (sumBass / countBass / 255) * sensitivity : 0;

    let sumMids = 0;
    let countMids = 0;
    for (let i = 6; i <= 28 && i < binCount; i++) {
      sumMids += this.frequencyData[i];
      countMids++;
    }
    const rawMids = countMids ? (sumMids / countMids / 255) * sensitivity : 0;

    let sumTreble = 0;
    let countTreble = 0;
    for (let i = 29; i <= 80 && i < binCount; i++) {
      sumTreble += this.frequencyData[i];
      countTreble++;
    }
    const rawTreble = countTreble ? (sumTreble / countTreble / 255) * sensitivity : 0;

    const rawOverall = (rawBass * 0.45 + rawMids * 0.35 + rawTreble * 0.2);

    // Smooth smoothing
    this.smoothedBass += (rawBass - this.smoothedBass) * 0.35;
    this.smoothedMids += (rawMids - this.smoothedMids) * 0.3;
    this.smoothedTreble += (rawTreble - this.smoothedTreble) * 0.3;
    this.smoothedOverall += (rawOverall - this.smoothedOverall) * 0.35;

    // Transient attack peak
    const peak = rawBass - this.prevBass > 0.28;
    this.prevBass = rawBass;

    return {
      overall: Math.min(1.0, Math.max(0, this.smoothedOverall)),
      bass: Math.min(1.0, Math.max(0, this.smoothedBass)),
      mids: Math.min(1.0, Math.max(0, this.smoothedMids)),
      treble: Math.min(1.0, Math.max(0, this.smoothedTreble)),
      peak,
      rawSpectrum: this.frequencyData
    };
  }

  public dispose(): void {
    this.stopCurrent();
    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
