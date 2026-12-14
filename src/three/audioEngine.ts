/**
 * 100% Procedural Web Audio API sound engine for:
 * 1. Capacitive LCD touch confirmation beeps
 * 2. Realistic brushless jet hand dryer turbine & high-velocity airflow acoustics
 */
export class DryerAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private motorOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private airflowGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private isInitialized = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initTurbineGraph(ctx: AudioContext): void {
    if (this.isInitialized) return;
    this.isInitialized = true;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(ctx.destination);

    // Filtered pink/white noise for high-speed jet air sheet
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    this.noiseNode = ctx.createBufferSource();
    this.noiseNode.buffer = buffer;
    this.noiseNode.loop = true;

    this.filterNode = ctx.createBiquadFilter();
    this.filterNode.type = 'bandpass';
    this.filterNode.frequency.value = 1150;
    this.filterNode.Q.value = 0.75;

    this.airflowGain = ctx.createGain();
    this.airflowGain.gain.value = 0.22;

    this.noiseNode.connect(this.filterNode);
    this.filterNode.connect(this.airflowGain);
    this.airflowGain.connect(this.masterGain);
    this.noiseNode.start();

    // Subtle brushless high-RPM motor whine
    this.motorOsc = ctx.createOscillator();
    this.motorOsc.type = 'triangle';
    this.motorOsc.frequency.value = 310;

    this.motorGain = ctx.createGain();
    this.motorGain.gain.value = 0.032;

    this.motorOsc.connect(this.motorGain);
    this.motorGain.connect(this.masterGain);
    this.motorOsc.start();
  }

  public playTouchBeep(pitchHz = 1320, enabled = true): void {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public updateAirflow(isDrying: boolean, windSpeed: number, enabled: boolean): void {
    if (!isDrying && !this.isInitialized) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.isInitialized) {
      this.initTurbineGraph(ctx);
    }
    if (!this.masterGain || !this.filterNode || !this.motorOsc) return;

    const now = ctx.currentTime;
    const speedRatio = Math.max(0, Math.min(1, (windSpeed - 60) / 40));
    const targetGain = isDrying && enabled ? 0.14 + speedRatio * 0.14 : 0.0;

    this.masterGain.gain.setTargetAtTime(targetGain, now, isDrying ? 0.12 : 0.18);
    this.filterNode.frequency.setTargetAtTime(950 + speedRatio * 950, now, 0.12);
    this.motorOsc.frequency.setTargetAtTime(260 + speedRatio * 185, now, 0.12);
  }

  public dispose(): void {
    try {
      this.noiseNode?.stop();
      this.motorOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.isInitialized = false;
  }
}
