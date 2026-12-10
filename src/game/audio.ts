import type { RadioStationId } from './types';

export class CityAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private driftNoiseGain: GainNode | null = null;

  private radioInterval: number | null = null;
  private radioStep = 0;
  private station: RadioStationId = 'synth';
  private muted = false;
  private initialized = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    // Engine dual-oscillator synth
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 48;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 24;

    this.engineOsc.connect(this.engineFilter);
    this.engineSubOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc.start();
    this.engineSubOsc.start();

    // Police siren oscillator
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 650;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.masterGain);
    this.sirenOsc.start();

    // Tire drift noise loop
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1250;
    bandpass.Q.value = 4.5;

    this.driftNoiseGain = this.ctx.createGain();
    this.driftNoiseGain.gain.value = 0;

    noiseSrc.connect(bandpass);
    bandpass.connect(this.driftNoiseGain);
    this.driftNoiseGain.connect(this.masterGain);
    noiseSrc.start();

    this.initialized = true;
    this.startRadioLoop();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public setRadioStation(station: RadioStationId) {
    this.station = station;
    this.radioStep = 0;
  }

  public updateContinuous(
    inVehicle: boolean,
    speedAbs: number,
    maxSpeed: number,
    isDrifting: boolean,
    sirenActive: boolean,
    timeSec: number,
  ) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.engineGain && this.engineOsc && this.engineSubOsc && this.engineFilter) {
      if (inVehicle) {
        const rpmNorm = Math.min(1, speedAbs / Math.max(1, maxSpeed));
        const freq = 44 + rpmNorm * 118;
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(170 + rpmNorm * 620, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.08 + rpmNorm * 0.08, now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }

    if (this.driftNoiseGain) {
      this.driftNoiseGain.gain.setTargetAtTime(inVehicle && isDrifting ? 0.085 : 0, now, 0.05);
    }

    if (this.sirenGain && this.sirenOsc) {
      if (sirenActive) {
        const wail = 640 + Math.sin(timeSec * 5.2) * 240;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.03);
        this.sirenGain.gain.setTargetAtTime(0.075, now, 0.06);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  private startRadioLoop() {
    if (this.radioInterval !== null) return;
    this.radioInterval = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.station === 'off') return;
      if (this.ctx.state !== 'running') return;

      const step = this.radioStep % 16;
      this.radioStep++;
      const now = this.ctx.currentTime;

      if (this.station === 'synth') {
        // West Coast Synthwave 118 BPM driving bassline + shimmer arp
        const bassNotes = [55, 55, 65.4, 55, 73.4, 73.4, 82.4, 65.4];
        const freq = bassNotes[Math.floor(step / 2) % bassNotes.length];
        this.playSynthNote(freq, 'sawtooth', 0.055, 0.14, 380, now);
        if (step % 4 === 0) this.playDrumKick(now, 0.11);
        if (step % 4 === 2) this.playSnare(now, 0.045);
        if (step % 2 === 1) {
          const arp = [220, 261.6, 329.6, 392, 440][step % 5];
          this.playSynthNote(arp, 'triangle', 0.028, 0.11, 1400, now);
        }
      } else if (this.station === 'funk') {
        // Sunset 94.5 Groove Funk
        const funkBass = [65.4, 0, 65.4, 77.8, 87.3, 0, 98, 77.8];
        const freq = funkBass[step % funkBass.length];
        if (freq > 0) this.playSynthNote(freq, 'square', 0.045, 0.13, 520, now);
        if (step === 0 || step === 6 || step === 10) this.playDrumKick(now, 0.12);
        if (step === 4 || step === 12) this.playSnare(now, 0.055);
      } else if (this.station === 'lofi') {
        // Midnight Drive Lo-Fi
        if (step % 8 === 0) {
          const chords = [
            [196, 246.9, 293.7],
            [174.6, 220, 261.6],
          ];
          const chord = chords[Math.floor(this.radioStep / 16) % chords.length];
          for (const n of chord) {
            this.playSynthNote(n, 'sine', 0.028, 0.65, 800, now);
          }
        }
        if (step === 0 || step === 10) this.playDrumKick(now, 0.075);
        if (step === 8) this.playSnare(now, 0.03);
      }
    }, 150);
  }

  private playSynthNote(
    freq: number,
    type: OscillatorType,
    gainPeak: number,
    dur: number,
    cutoff: number,
    now: number,
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playDrumKick(now: number, peak: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private playSnare(now: number, peak: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHorn() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playSynthNote(311.1, 'sawtooth', 0.1, 0.22, 1200, now);
    this.playSynthNote(392.0, 'sawtooth', 0.09, 0.22, 1200, now);
  }

  public playCrash(intensity = 0.6) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playDrumKick(now, Math.min(0.28, 0.12 + intensity * 0.15));
    this.playSynthNote(110, 'sawtooth', Math.min(0.14, intensity * 0.12), 0.16, 400, now);
  }

  public playCash() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playSynthNote(587.3, 'triangle', 0.12, 0.12, 3000, now);
    this.playSynthNote(880.0, 'triangle', 0.14, 0.22, 3400, now + 0.08);
  }

  public playDoor() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playDrumKick(now, 0.12);
  }

  public playWantedAlert() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playSynthNote(523.25, 'square', 0.08, 0.14, 1800, now);
    this.playSynthNote(659.25, 'square', 0.08, 0.18, 2200, now + 0.12);
  }

  public playMissionComplete() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playSynthNote(f, 'triangle', 0.12, 0.25, 3200, now + idx * 0.09);
    });
  }

  public dispose() {
    if (this.radioInterval !== null) {
      clearInterval(this.radioInterval);
      this.radioInterval = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
