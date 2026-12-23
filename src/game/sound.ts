import { AudioSettings, BgmScene, ElementType, MilestoneTier, ReactionId } from './types';

const MAX_ACTIVE_VOICES = 8;
const MAX_BGM_VOICES = 4;

const DEFAULT_AUDIO: AudioSettings = {
  masterVolume: 0.85,
  sfxVolume: 0.9,
  bgmVolume: 0.55,
  masterMuted: false,
  sfxMuted: false,
  bgmMuted: false,
};

// Note frequency helper (MIDI -> Hz)
function midiHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Atmospheric procedural BGM sequences per scene (MIDI notes, 0 = rest)
const BGM_PATTERNS: Record<
  BgmScene,
  {
    stepMs: number;
    lead: number[];
    bass: number[];
    pad: number[][];
    leadType: OscillatorType;
    bassType: OscillatorType;
    leadVol: number;
    bassVol: number;
    padVol: number;
    cutoff: number;
  }
> = {
  menu: {
    stepMs: 620,
    // Calm D minor 9 / Fmaj7 airy pentatonic motif
    lead: [62, 0, 69, 65, 64, 0, 67, 0, 60, 0, 67, 64, 62, 0, 69, 0],
    bass: [38, 0, 0, 0, 41, 0, 0, 0, 36, 0, 0, 0, 33, 0, 0, 0],
    pad: [
      [50, 57, 62],
      [53, 57, 60],
      [48, 55, 60],
      [45, 52, 57],
    ],
    leadType: 'sine',
    bassType: 'triangle',
    leadVol: 0.048,
    bassVol: 0.065,
    padVol: 0.022,
    cutoff: 1350,
  },
  battle: {
    stepMs: 265,
    // Crisp tactical D Dorian pulse
    lead: [62, 0, 69, 0, 65, 67, 69, 0, 64, 0, 72, 0, 67, 65, 64, 0],
    bass: [38, 0, 38, 45, 41, 0, 41, 0, 36, 0, 36, 43, 40, 0, 38, 0],
    pad: [
      [50, 57, 62],
      [53, 57, 64],
      [48, 55, 62],
      [45, 52, 60],
    ],
    leadType: 'triangle',
    bassType: 'triangle',
    leadVol: 0.04,
    bassVol: 0.072,
    padVol: 0.018,
    cutoff: 1750,
  },
  boss: {
    stepMs: 225,
    // Urgent low D Phrygian/harmonic minor drive
    lead: [62, 65, 69, 62, 70, 69, 65, 0, 61, 64, 69, 61, 67, 65, 64, 61],
    bass: [38, 38, 41, 38, 34, 34, 38, 34, 37, 37, 40, 37, 33, 33, 37, 40],
    pad: [
      [50, 53, 57],
      [46, 53, 58],
      [49, 52, 57],
      [45, 49, 55],
    ],
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    leadVol: 0.024,
    bassVol: 0.045,
    padVol: 0.018,
    cutoff: 1180,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;

  private settings: AudioSettings = { ...DEFAULT_AUDIO };
  private bgmScene: BgmScene = 'menu';
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private activeBgmVoices = 0;
  private activeVoices = 0;
  private lastPlayed: Record<string, number> = {};
  private visibilityBound = false;

  private effectiveMaster(): number {
    return this.settings.masterMuted ? 0 : Math.max(0, Math.min(1, this.settings.masterVolume));
  }

  private effectiveSfx(): number {
    return this.settings.sfxMuted ? 0 : Math.max(0, Math.min(1, this.settings.sfxVolume));
  }

  private effectiveBgm(): number {
    return this.settings.bgmMuted ? 0 : Math.max(0, Math.min(1, this.settings.bgmVolume));
  }

  private isSfxAudible(): boolean {
    return !this.settings.masterMuted && !this.settings.sfxMuted && this.settings.masterVolume > 0.001 && this.settings.sfxVolume > 0.001;
  }

  private isBgmAudible(): boolean {
    return !this.settings.masterMuted && !this.settings.bgmMuted && this.settings.masterVolume > 0.001 && this.settings.bgmVolume > 0.001;
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  applyAudioSettings(next: AudioSettings) {
    this.settings = {
      masterVolume: Math.max(0, Math.min(1, next.masterVolume)),
      sfxVolume: Math.max(0, Math.min(1, next.sfxVolume)),
      bgmVolume: Math.max(0, Math.min(1, next.bgmVolume)),
      masterMuted: Boolean(next.masterMuted),
      sfxMuted: Boolean(next.sfxMuted),
      bgmMuted: Boolean(next.bgmMuted),
    };
    this.syncGainNodes();
    if (this.isBgmAudible()) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  setMuted(muted: boolean) {
    this.applyAudioSettings({ ...this.settings, masterMuted: muted });
  }

  isMuted(): boolean {
    return this.settings.masterMuted;
  }

  setBgmScene(scene: BgmScene) {
    if (this.bgmScene === scene) return;
    this.bgmScene = scene;
    this.bgmStep = 0;
    if (this.bgmFilter && this.ctx && this.ctx.state === 'running') {
      try {
        this.bgmFilter.frequency.setTargetAtTime(BGM_PATTERNS[scene].cutoff, this.ctx.currentTime, 0.25);
      } catch {
        // ignore filter ramp errors
      }
    }
    if (this.bgmTimer !== null) {
      this.stopBgmLoop();
      if (this.isBgmAudible()) {
        this.startBgmLoop();
      }
    }
  }

  getBgmScene(): BgmScene {
    return this.bgmScene;
  }

  unlock() {
    const ctx = this.ensureCtx(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        this.syncGainNodes();
        if (this.isBgmAudible()) this.startBgmLoop();
      }).catch(() => {});
    } else if (this.isBgmAudible()) {
      this.startBgmLoop();
    }
  }

  private bindVisibility() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopBgmLoop();
      } else if (this.isBgmAudible()) {
        this.startBgmLoop();
      }
    });
  }

  private syncGainNodes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.bgmGain) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.effectiveMaster(), now, 0.025);
      this.sfxGain.gain.setTargetAtTime(this.effectiveSfx(), now, 0.02);
      // Scale BGM slightly softer so SFX stay crisp and readable over music
      this.bgmGain.gain.setTargetAtTime(this.effectiveBgm() * 0.72, now, 0.06);
    } catch {
      // ignore gain sync errors
    }
  }

  private ensureCtx(allowWhenMuted = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!allowWhenMuted && !this.isSfxAudible() && !this.isBgmAudible()) return null;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass';
        this.bgmFilter.frequency.value = BGM_PATTERNS[this.bgmScene].cutoff;
        this.bgmFilter.Q.value = 0.7;

        this.sfxGain.connect(this.masterGain);
        this.bgmFilter.connect(this.bgmGain);
        this.bgmGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.masterGain.gain.value = this.effectiveMaster();
        this.sfxGain.gain.value = this.effectiveSfx();
        this.bgmGain.gain.value = this.effectiveBgm() * 0.72;
        this.bindVisibility();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private startBgmLoop() {
    if (this.bgmTimer !== null) return;
    if (typeof window === 'undefined' || (typeof document !== 'undefined' && document.hidden)) return;
    if (!this.isBgmAudible()) return;
    const tick = () => {
      this.bgmTimer = null;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.isBgmAudible()) return;
      this.playBgmStep();
      const pat = BGM_PATTERNS[this.bgmScene];
      this.bgmTimer = window.setTimeout(tick, pat.stepMs);
    };
    const pat = BGM_PATTERNS[this.bgmScene];
    this.bgmTimer = window.setTimeout(tick, pat.stepMs);
  }

  private stopBgmLoop() {
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private bgmTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    attack = 0.025
  ) {
    if (this.activeBgmVoices >= MAX_BGM_VOICES) return;
    const ctx = this.ctx;
    const dest = this.bgmFilter;
    if (!ctx || !dest || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.04, duration));
      osc.connect(gain);
      gain.connect(dest);
      this.activeBgmVoices += 1;
      osc.onended = () => {
        this.activeBgmVoices = Math.max(0, this.activeBgmVoices - 1);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore disconnect errors
        }
      };
      osc.start(t);
      osc.stop(t + duration + 0.05);
    } catch {
      // swallow audio errors
    }
  }

  private playBgmStep() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.bgmFilter) return;
    const pat = BGM_PATTERNS[this.bgmScene];
    const step = this.bgmStep % 16;
    this.bgmStep += 1;

    const durSec = pat.stepMs / 1000;
    const leadNote = pat.lead[step];
    if (leadNote > 0) {
      this.bgmTone(midiHz(leadNote), durSec * 1.45, pat.leadType, pat.leadVol, 0.018);
    }

    const bassNote = pat.bass[step];
    if (bassNote > 0) {
      this.bgmTone(midiHz(bassNote), durSec * (this.bgmScene === 'menu' ? 3.2 : 1.65), pat.bassType, pat.bassVol, 0.02);
    }

    // Gentle chord pad every 4 steps (stays within MAX_BGM_VOICES)
    if (step % 4 === 0) {
      const chord = pat.pad[(step / 4) % pat.pad.length];
      for (let i = 0; i < chord.length && this.activeBgmVoices < MAX_BGM_VOICES; i++) {
        this.bgmTone(midiHz(chord[i]), durSec * 3.8, 'sine', pat.padVol, 0.16);
      }
    }
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlayed[key] ?? 0) < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    if (!this.isSfxAudible() || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const ctx = this.ensureCtx();
    const dest = this.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + Math.max(0.02, duration));
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, duration));
      osc.connect(gain);
      gain.connect(dest);
      this.activeVoices += 1;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore disconnect errors
        }
      };
      osc.start(t);
      osc.stop(t + duration + 0.03);
    } catch {
      // swallow audio errors so gameplay never crashes
    }
  }

  playTestSfx() {
    if (!this.canPlay('test_sfx', 140)) return;
    this.unlock();
    this.tone(440, 660, 0.12, 'triangle', 0.1);
    this.tone(660, 880, 0.16, 'sine', 0.085, 0.055);
    this.tone(1320, 1180, 0.12, 'sine', 0.045, 0.11);
  }

  playDeploy() {
    if (!this.canPlay('deploy', 60)) return;
    this.tone(180, 95, 0.14, 'triangle', 0.14);
    this.tone(420, 560, 0.1, 'sine', 0.06, 0.04);
  }

  playRetreat() {
    if (!this.canPlay('retreat', 60)) return;
    this.tone(460, 260, 0.14, 'sine', 0.08);
    this.tone(330, 220, 0.12, 'triangle', 0.06, 0.06);
  }

  playHit(element: ElementType) {
    if (!this.canPlay('hit_global', 95)) return;
    if (!this.canPlay(`hit_${element}`, 145)) return;
    switch (element) {
      case 'pyro':
        this.tone(240, 120, 0.09, 'sawtooth', 0.04);
        break;
      case 'cryo':
        this.tone(920, 620, 0.08, 'sine', 0.04);
        break;
      case 'electro':
        this.tone(680, 320, 0.07, 'square', 0.025);
        break;
      case 'hydro':
        this.tone(380, 540, 0.09, 'sine', 0.035);
        break;
      case 'anemo':
        this.tone(520, 800, 0.09, 'triangle', 0.035);
        break;
      case 'geo':
        this.tone(140, 75, 0.11, 'triangle', 0.06);
        break;
      default:
        this.tone(300, 140, 0.06, 'triangle', 0.045);
    }
  }

  playReaction(id: ReactionId) {
    if (!this.canPlay(`rx_${id}`, 160)) return;
    switch (id) {
      case 'overload':
        this.tone(190, 55, 0.25, 'sawtooth', 0.1);
        this.tone(110, 48, 0.28, 'triangle', 0.11);
        break;
      case 'vaporize':
      case 'melt':
        this.tone(380, 780, 0.18, 'triangle', 0.08);
        this.tone(600, 980, 0.16, 'sine', 0.06, 0.05);
        break;
      case 'frozen':
        this.tone(1180, 1520, 0.2, 'sine', 0.07);
        this.tone(880, 1320, 0.18, 'triangle', 0.05, 0.05);
        break;
      case 'electro_charged':
        this.tone(760, 410, 0.12, 'sawtooth', 0.05);
        this.tone(940, 510, 0.12, 'square', 0.03, 0.05);
        break;
      case 'superconduct':
        this.tone(640, 220, 0.2, 'sawtooth', 0.055);
        break;
      case 'swirl':
        this.tone(420, 980, 0.22, 'sine', 0.06);
        break;
      case 'crystallize':
        this.tone(520, 780, 0.18, 'triangle', 0.07);
        this.tone(780, 1040, 0.16, 'sine', 0.06, 0.06);
        break;
    }
  }

  playShieldBreak() {
    if (!this.canPlay('shield_break', 120)) return;
    this.tone(520, 160, 0.22, 'sawtooth', 0.08);
    this.tone(960, 320, 0.18, 'triangle', 0.07, 0.03);
  }

  playSkill() {
    if (!this.canPlay('skill', 100)) return;
    this.tone(330, 660, 0.16, 'triangle', 0.09);
    this.tone(495, 990, 0.22, 'sine', 0.08, 0.06);
  }

  playHeal() {
    if (!this.canPlay('heal', 120)) return;
    this.tone(523, 659, 0.14, 'sine', 0.05);
    this.tone(659, 784, 0.14, 'sine', 0.04, 0.06);
  }

  playLeak() {
    if (!this.canPlay('leak', 200)) return;
    this.tone(240, 140, 0.28, 'sawtooth', 0.12);
    this.tone(180, 100, 0.3, 'sawtooth', 0.1, 0.12);
  }

  playBossWarn() {
    this.tone(120, 95, 0.48, 'sawtooth', 0.1);
    this.tone(160, 110, 0.48, 'triangle', 0.1, 0.22);
    this.tone(120, 88, 0.55, 'sawtooth', 0.11, 0.48);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.32, 'triangle', 0.08, i * 0.1);
    });
  }

  playDefeat() {
    const notes = [330, 293.66, 261.63, 196];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.96, 0.35, 'sawtooth', 0.06, i * 0.14);
    });
  }

  playAchievement(tier: MilestoneTier = 'silver') {
    if (!this.canPlay('achievement', 180)) return;
    // Ascending crystalline chime fanfare (respects SFX & Master volume/mute)
    const arpeggio =
      tier === 'mythic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : tier === 'gold'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
    arpeggio.forEach((freq, idx) => {
      const delay = idx * 0.068;
      this.tone(freq, freq * 1.006, 0.28, 'triangle', 0.085, delay);
      this.tone(freq * 2, freq * 2.01, 0.2, 'sine', 0.032, delay + 0.015);
    });
  }

  playSelect() {
    if (!this.canPlay('select', 40)) return;
    this.tone(520, 620, 0.05, 'sine', 0.04);
  }
}

export const sound = new SoundEngine();
