/**
 * Subtle procedural Web Audio sound cues to make Desa Kabut's Voice Over
 * feel soft, atmospheric, and studio-crafted — zero external assets needed.
 */

export type SoundCue =
  | 'soft-chime'
  | 'night-swell'
  | 'blood-pulse'
  | 'dawn-chime'
  | 'vote-lock'
  | 'vote-reveal'
  | 'kill-slash'
  | 'death-toll'
  | 'card-grab';

class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public play(cue: SoundCue, enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    try {
      switch (cue) {
        case 'soft-chime':
          this.playTone(ctx, 528, now, 0.55, 0.045, 'sine');
          this.playTone(ctx, 792, now + 0.04, 0.45, 0.02, 'triangle');
          break;

        case 'night-swell':
          this.playTone(ctx, 146.83, now, 1.2, 0.06, 'sine');
          this.playTone(ctx, 220, now + 0.08, 1.1, 0.035, 'triangle');
          break;

        case 'blood-pulse':
          this.playTone(ctx, 98, now, 0.5, 0.075, 'sine');
          this.playTone(ctx, 92.5, now + 0.34, 0.65, 0.06, 'sine');
          break;

        case 'dawn-chime':
          this.playTone(ctx, 392, now, 0.8, 0.045, 'sine');
          this.playTone(ctx, 493.88, now + 0.14, 0.9, 0.04, 'sine');
          this.playTone(ctx, 587.33, now + 0.28, 1.0, 0.035, 'triangle');
          break;

        case 'vote-lock':
          this.playTone(ctx, 440, now, 0.14, 0.04, 'sine');
          this.playTone(ctx, 660, now + 0.05, 0.18, 0.025, 'sine');
          break;

        case 'vote-reveal':
          this.playTone(ctx, 196, now, 0.9, 0.065, 'triangle');
          this.playTone(ctx, 293.66, now + 0.06, 0.85, 0.04, 'sine');
          break;

        case 'kill-slash':
          // Swift crimson claw strike sweep + low visceral thump
          this.playSweep(ctx, 880, 140, now, 0.24, 0.075, 'sawtooth');
          this.playSweep(ctx, 640, 95, now + 0.09, 0.28, 0.06, 'triangle');
          this.playTone(ctx, 72, now + 0.06, 0.65, 0.09, 'sine');
          break;

        case 'death-toll':
          // Solemn deep village death bell
          this.playTone(ctx, 130.81, now, 1.45, 0.085, 'sine');
          this.playTone(ctx, 155.56, now + 0.04, 1.35, 0.045, 'triangle');
          this.playTone(ctx, 65.41, now + 0.08, 1.5, 0.07, 'sine');
          break;

        case 'card-grab':
          this.playSweep(ctx, 320, 620, now, 0.11, 0.045, 'sine');
          break;
      }
    } catch {
      // Ignore Web Audio errors on locked contexts
    }
  }

  private playSweep(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.08, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();

