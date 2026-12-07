import type { ScriptEntry } from './narratorScripts';
import { soundEngine, type SoundCue } from './soundEffects';

export type VoiceProfile = 'studio-gadis' | 'studio-ardi' | 'browser';

export interface NarratorOptions {
  enabled: boolean;
  humanNarrator: boolean;
  profile?: VoiceProfile;
  browserVoiceURI?: string;
  cue?: SoundCue;
  /**
   * Optional extra dynamic sentence (e.g., player name) spoken after studio intro.
   * Spoken only if a natural non-robotic browser voice is available (or in browser mode).
   */
  dynamicTailText?: string;
  /** Called with current entry index as each item in a sequence begins playing */
  onEntryStart?: (index: number, entry: ScriptEntry) => void;
  /** Called once the entire sequence completes naturally (not cancelled) */
  onComplete?: () => void;
}

export interface RankedBrowserVoice {
  voice: SpeechSynthesisVoice;
  quality: 'natural' | 'standard' | 'robotic';
  score: number;
}

const STORAGE_PROFILE_KEY = 'desa_kabut_voice_profile';
const STORAGE_BROWSER_VOICE_KEY = 'desa_kabut_browser_voice';

function scoreIndonesianVoice(v: SpeechSynthesisVoice): RankedBrowserVoice {
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();
  let score = 0;

  if (lang === 'id-id') score += 50;
  else if (lang.startsWith('id')) score += 35;

  // Prefer soft/natural neural voices strongly
  if (name.includes('natural') || name.includes('neural')) score += 60;
  if (name.includes('gadis')) score += 28; // Soft Indonesian neural female
  if (name.includes('google bahasa indonesia') || (name.includes('google') && lang.startsWith('id'))) {
    score += 52;
  }
  if (name.includes('damayanti')) score += 40; // Apple macOS/iOS Indonesian
  if (name.includes('ardi') && name.includes('online')) score += 22;
  if (name.includes('enhanced') || name.includes('premium')) score += 25;
  if (!v.localService) score += 12; // Cloud/online voices are usually neural

  // Strongly deprioritize stiff legacy Windows SAPI voice (Microsoft Andika Desktop)
  const isLegacyRobotic =
    (name.includes('andika') && !name.includes('natural') && !name.includes('online')) ||
    (name.includes('microsoft') && v.localService && !name.includes('natural'));

  if (isLegacyRobotic) {
    score -= 45;
  }

  const quality: RankedBrowserVoice['quality'] = isLegacyRobotic
    ? 'robotic'
    : score >= 85
      ? 'natural'
      : 'standard';

  return { voice: v, quality, score };
}

class VoiceNarrator {
  private supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  private activeAudio: HTMLAudioElement | null = null;
  private playToken = 0;
  private pendingTimers: number[] = [];
  private profile: VoiceProfile = 'studio-gadis';
  private browserVoiceURI: string = '';

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_PROFILE_KEY) as VoiceProfile | null;
        if (saved === 'studio-gadis' || saved === 'studio-ardi' || saved === 'browser') {
          this.profile = saved;
        }
        this.browserVoiceURI = localStorage.getItem(STORAGE_BROWSER_VOICE_KEY) ?? '';
      } catch {
        // Ignore storage errors
      }
      if (this.supported) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.getVoices();
        };
      }
    }
  }

  public getProfile(): VoiceProfile {
    return this.profile;
  }

  public setProfile(profile: VoiceProfile) {
    this.profile = profile;
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, profile);
    } catch {
      // Ignore storage errors
    }
  }

  public getBrowserVoiceURI(): string {
    return this.browserVoiceURI;
  }

  public setBrowserVoiceURI(uri: string) {
    this.browserVoiceURI = uri;
    try {
      localStorage.setItem(STORAGE_BROWSER_VOICE_KEY, uri);
    } catch {
      // Ignore storage errors
    }
  }

  public getRankedIndonesianVoices(): RankedBrowserVoice[] {
    if (!this.supported) return [];
    const voices = window.speechSynthesis.getVoices();
    return voices
      .filter((v) => v.lang.toLowerCase().startsWith('id'))
      .map(scoreIndonesianVoice)
      .sort((a, b) => b.score - a.score);
  }

  public getBestBrowserVoice(preferredURI?: string): RankedBrowserVoice | null {
    const ranked = this.getRankedIndonesianVoices();
    if (ranked.length === 0) return null;
    const uri = preferredURI || this.browserVoiceURI;
    if (uri) {
      const match = ranked.find((r) => r.voice.voiceURI === uri);
      if (match) return match;
    }
    return ranked[0];
  }

  public hasNaturalBrowserVoice(): boolean {
    const best = this.getBestBrowserVoice();
    return Boolean(best && best.quality !== 'robotic');
  }

  public stop() {
    this.playToken += 1;
    for (const id of this.pendingTimers) {
      window.clearTimeout(id);
    }
    this.pendingTimers = [];

    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }

    if (this.supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private delay(ms: number, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      const id = window.setTimeout(() => {
        resolve(this.playToken === token);
      }, ms);
      this.pendingTimers.push(id);
    });
  }

  private playStudioClip(
    folder: 'gadis' | 'ardi',
    clipId: string,
    token: number
  ): Promise<boolean> {
    if (typeof window === 'undefined' || !clipId) return Promise.resolve(false);
    return new Promise((resolve) => {
      if (this.playToken !== token) {
        resolve(false);
        return;
      }
      const audio = new Audio(`/audio/vo/${folder}/${clipId}.mp3`);
      audio.volume = 0.94;
      this.activeAudio = audio;

      const finish = (ok: boolean) => {
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        resolve(ok);
      };

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => finish(false));
      }
    });
  }

  /**
   * Speaks text via browser SpeechSynthesis cleanly without metallic pitch-shift distortion.
   * Splits sentences into gentle breathing clauses so delivery never sounds monotone.
   */
  private async speakBrowserNatural(
    text: string,
    token: number,
    preferredURI?: string
  ): Promise<void> {
    if (!this.supported || !text.trim() || this.playToken !== token) return;

    const best = this.getBestBrowserVoice(preferredURI);
    // Split into natural sentence chunks for calm storyteller pacing
    const chunks = text
      .split(/(?<=[.!?])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);

    for (let i = 0; i < chunks.length; i++) {
      if (this.playToken !== token) return;
      const chunk = chunks[i];

      await new Promise<void>((resolve) => {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(chunk);
          utter.lang = 'id-ID';
          // Keep pitch at 1.0 (no robotic metallic pitch shifting!) & gentle natural rate
          utter.pitch = best?.quality === 'natural' ? 0.98 : 1.0;
          utter.rate = best?.quality === 'natural' ? 0.94 : 0.96;
          utter.volume = 0.95;
          if (best) {
            utter.voice = best.voice;
          }
          utter.onend = () => resolve();
          utter.onerror = () => resolve();
          window.speechSynthesis.speak(utter);
        } catch {
          resolve();
        }
      });

      if (i < chunks.length - 1) {
        const alive = await this.delay(240, token);
        if (!alive) return;
      }
    }
  }

  /**
   * Speaks a single ScriptEntry (using studio neural MP3 first when selected, falling back smoothly).
   */
  public speakEntry(entry: ScriptEntry, options: NarratorOptions) {
    this.speakSequence([entry], options);
  }

  /**
   * Speaks a sequence of ScriptEntries with natural storyteller pauses and optional studio chime.
   */
  public async speakSequence(entries: ScriptEntry[], options: NarratorOptions) {
    if (!options.enabled || options.humanNarrator) return;

    this.stop();
    const token = this.playToken;
    const activeProfile = options.profile ?? this.profile;

    // Optional soft atmospheric chime before narrator enters
    if (options.cue) {
      soundEngine.play(options.cue, true);
      const stillActive = await this.delay(180, token);
      if (!stillActive) return;
    }

    for (let i = 0; i < entries.length; i++) {
      if (this.playToken !== token) return;
      const entry = entries[i];
      if (!entry.text.trim()) continue;

      options.onEntryStart?.(i, entry);

      let playedStudio = false;
      if (activeProfile === 'studio-gadis' || activeProfile === 'studio-ardi') {
        const folder = activeProfile === 'studio-gadis' ? 'gadis' : 'ardi';
        playedStudio = await this.playStudioClip(folder, entry.id, token);
      }

      if (!playedStudio && this.playToken === token) {
        await this.speakBrowserNatural(entry.text, token, options.browserVoiceURI);
      }

      if (i < entries.length - 1) {
        const alive = await this.delay(340, token);
        if (!alive) return;
      }
    }

    // Optional dynamic tail (e.g., player names): only read aloud if browser voice is NOT stiff robotic SAPI
    if (options.dynamicTailText && this.playToken === token) {
      const canSpeakTail =
        activeProfile === 'browser' || this.hasNaturalBrowserVoice();
      if (canSpeakTail) {
        const alive = await this.delay(260, token);
        if (!alive) return;
        await this.speakBrowserNatural(
          options.dynamicTailText,
          token,
          options.browserVoiceURI
        );
      }
    }

    if (this.playToken === token) {
      options.onComplete?.();
    }
  }

  /**
   * Speaks raw dynamic text cleanly (used for player-specific announcements when requested).
   */
  public async speakDynamic(text: string, options: NarratorOptions) {
    if (!options.enabled || options.humanNarrator || !text.trim()) return;
    this.stop();
    const token = this.playToken;
    if (options.cue) {
      soundEngine.play(options.cue, true);
      const stillActive = await this.delay(180, token);
      if (!stillActive) return;
    }
    const activeProfile = options.profile ?? this.profile;
    if (activeProfile === 'browser' || this.hasNaturalBrowserVoice()) {
      await this.speakBrowserNatural(text, token, options.browserVoiceURI);
    }
  }
}

export const narrator = new VoiceNarrator();
