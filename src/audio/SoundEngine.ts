import type { FaultType, GovernanceAction } from '../config/balance';

type WaveType = OscillatorType;

interface ToneSpec {
  freq: number;
  endFreq?: number;
  durationSec: number;
  delaySec?: number;
  gain?: number;
  type?: WaveType;
}

/**
 * Zero-dependency Web Audio API procedural SFX engine.
 * Safe in headless/test environments (no-ops cleanly if AudioContext is unavailable).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  playClick(): void {
    this.playSequence([{ freq: 520, endFreq: 380, durationSec: 0.035, gain: 0.06, type: 'square' }]);
  }

  playSelect(): void {
    this.playSequence([{ freq: 440, endFreq: 560, durationSec: 0.04, gain: 0.05, type: 'triangle' }]);
  }

  playYell(): void {
    this.playSequence([
      { freq: 240, endFreq: 130, durationSec: 0.09, gain: 0.11, type: 'sawtooth' },
      { freq: 340, endFreq: 180, durationSec: 0.08, delaySec: 0.05, gain: 0.09, type: 'square' },
    ]);
  }

  playTip(): void {
    this.playSequence([
      { freq: 523.25, durationSec: 0.06, gain: 0.07, type: 'triangle' },
      { freq: 659.25, durationSec: 0.09, delaySec: 0.055, gain: 0.07, type: 'triangle' },
    ]);
  }

  playStop(): void {
    this.playSequence([
      { freq: 620, endFreq: 210, durationSec: 0.1, gain: 0.08, type: 'square' },
    ]);
  }

  playGovern(action: GovernanceAction): void {
    if (action === 'COMPACT') {
      this.playSequence([
        { freq: 640, endFreq: 320, durationSec: 0.09, gain: 0.07, type: 'triangle' },
        { freq: 480, endFreq: 260, durationSec: 0.08, delaySec: 0.07, gain: 0.06, type: 'triangle' },
      ]);
    } else if (action === 'HANDOFF') {
      this.playSequence([
        { freq: 392, durationSec: 0.06, gain: 0.07, type: 'triangle' },
        { freq: 523.25, durationSec: 0.06, delaySec: 0.06, gain: 0.07, type: 'triangle' },
        { freq: 659.25, durationSec: 0.09, delaySec: 0.12, gain: 0.07, type: 'triangle' },
      ]);
    } else {
      this.playSequence([
        { freq: 300, endFreq: 160, durationSec: 0.11, gain: 0.07, type: 'sine' },
      ]);
    }
  }

  playRetry(wokeUp: boolean): void {
    if (wokeUp) {
      this.playSequence([
        { freq: 440, durationSec: 0.05, gain: 0.07, type: 'square' },
        { freq: 660, durationSec: 0.09, delaySec: 0.05, gain: 0.08, type: 'square' },
      ]);
    } else {
      this.playSequence([{ freq: 340, endFreq: 420, durationSec: 0.045, gain: 0.07, type: 'square' }]);
    }
  }

  playShip(profitable: boolean): void {
    if (profitable) {
      this.playSequence([
        { freq: 587.33, durationSec: 0.06, gain: 0.08, type: 'triangle' },
        { freq: 880, durationSec: 0.08, delaySec: 0.055, gain: 0.09, type: 'triangle' },
        { freq: 1174.66, durationSec: 0.12, delaySec: 0.11, gain: 0.08, type: 'triangle' },
      ]);
    } else {
      this.playSequence([
        { freq: 220, endFreq: 165, durationSec: 0.12, gain: 0.09, type: 'sawtooth' },
        { freq: 165, endFreq: 120, durationSec: 0.14, delaySec: 0.1, gain: 0.09, type: 'sawtooth' },
      ]);
    }
  }

  playTrash(): void {
    this.playSequence([
      { freq: 210, endFreq: 95, durationSec: 0.11, gain: 0.09, type: 'sawtooth' },
    ]);
  }

  playFault(fault: FaultType | null): void {
    if (fault === 'SERVER_BUSY' || fault === 'OVER_OPT') {
      this.playSequence([
        { freq: 740, durationSec: 0.055, gain: 0.07, type: 'square' },
        { freq: 740, durationSec: 0.07, delaySec: 0.08, gain: 0.07, type: 'square' },
      ]);
    } else if (fault === 'CONFIDENT_SLOP') {
      this.playSequence([
        { freq: 520, durationSec: 0.05, gain: 0.06, type: 'triangle' },
        { freq: 310, durationSec: 0.09, delaySec: 0.05, gain: 0.07, type: 'sawtooth' },
      ]);
    } else {
      this.playSequence([
        { freq: 360, endFreq: 260, durationSec: 0.1, gain: 0.06, type: 'triangle' },
      ]);
    }
  }

  playReady(): void {
    this.playSequence([
      { freq: 659.25, durationSec: 0.05, gain: 0.06, type: 'sine' },
      { freq: 783.99, durationSec: 0.07, delaySec: 0.05, gain: 0.06, type: 'sine' },
    ]);
  }

  playAllHands(): void {
    this.playSequence([
      { freq: 392, durationSec: 0.06, gain: 0.09, type: 'square' },
      { freq: 523.25, durationSec: 0.06, delaySec: 0.055, gain: 0.09, type: 'square' },
      { freq: 659.25, durationSec: 0.07, delaySec: 0.11, gain: 0.09, type: 'square' },
      { freq: 783.99, durationSec: 0.14, delaySec: 0.17, gain: 0.1, type: 'triangle' },
    ]);
  }

  playDayEnd(passed: boolean): void {
    if (passed) {
      this.playSequence([
        { freq: 523.25, durationSec: 0.08, gain: 0.09, type: 'triangle' },
        { freq: 659.25, durationSec: 0.08, delaySec: 0.08, gain: 0.09, type: 'triangle' },
        { freq: 783.99, durationSec: 0.09, delaySec: 0.16, gain: 0.09, type: 'triangle' },
        { freq: 1046.5, durationSec: 0.2, delaySec: 0.25, gain: 0.1, type: 'triangle' },
      ]);
    } else {
      this.playSequence([
        { freq: 392, durationSec: 0.11, gain: 0.09, type: 'sawtooth' },
        { freq: 349.23, durationSec: 0.11, delaySec: 0.12, gain: 0.09, type: 'sawtooth' },
        { freq: 293.66, durationSec: 0.18, delaySec: 0.24, gain: 0.09, type: 'sawtooth' },
      ]);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private playSequence(tones: ToneSpec[]): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const baseTime = ctx.currentTime;
    for (const tone of tones) {
      try {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const start = baseTime + (tone.delaySec ?? 0);
        const end = start + tone.durationSec;
        const peakGain = tone.gain ?? 0.07;

        osc.type = tone.type ?? 'triangle';
        osc.frequency.setValueAtTime(tone.freq, start);
        if (tone.endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, tone.endFreq), end);
        }

        gainNode.gain.setValueAtTime(0.0001, start);
        gainNode.gain.linearRampToValueAtTime(peakGain, start + 0.008);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(start);
        osc.stop(end + 0.01);
      } catch {
        // Ignore audio scheduling errors in restricted browser contexts
      }
    }
  }
}
