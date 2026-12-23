import { useEffect } from 'react';
import { Bell, BellOff, Music, Play, RotateCcw, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { sound } from '../game/sound';
import { DEFAULT_AUDIO_SETTINGS } from '../game/storage';
import { AudioSettings, BgmScene } from '../game/types';

interface AudioSettingsModalProps {
  audio: AudioSettings;
  bgmScene: BgmScene;
  onChange: (next: AudioSettings) => void;
  onClose: () => void;
}

const SCENE_LABELS: Record<BgmScene, string> = {
  menu: '当前曲目：主菜单 · 舒缓以太',
  battle: '当前曲目：防线 · 战术脉冲',
  boss: '当前曲目：首领战 · 高能警报',
};

const PRESETS: Array<{ label: string; values: AudioSettings }> = [
  {
    label: '标准均衡',
    values: { ...DEFAULT_AUDIO_SETTINGS },
  },
  {
    label: '沉浸战斗',
    values: {
      masterVolume: 1,
      sfxVolume: 1,
      bgmVolume: 0.72,
      masterMuted: false,
      sfxMuted: false,
      bgmMuted: false,
    },
  },
  {
    label: '轻声护耳',
    values: {
      masterVolume: 0.45,
      sfxVolume: 0.6,
      bgmVolume: 0.35,
      masterMuted: false,
      sfxMuted: false,
      bgmMuted: false,
    },
  },
  {
    label: '仅留音效',
    values: {
      masterVolume: 0.85,
      sfxVolume: 0.9,
      bgmVolume: 0.55,
      masterMuted: false,
      sfxMuted: false,
      bgmMuted: true,
    },
  },
  {
    label: '全部静音',
    values: {
      masterVolume: 0.85,
      sfxVolume: 0.9,
      bgmVolume: 0.55,
      masterMuted: true,
      sfxMuted: false,
      bgmMuted: false,
    },
  },
];

function pct(val: number): string {
  return `${Math.round(Math.max(0, Math.min(1, val)) * 100)}%`;
}

export function AudioSettingsModal({ audio, bgmScene, onChange, onClose }: AudioSettingsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const masterActive = !audio.masterMuted && audio.masterVolume > 0;
  const bgmActive = masterActive && !audio.bgmMuted && audio.bgmVolume > 0;
  const sfxActive = masterActive && !audio.sfxMuted && audio.sfxVolume > 0;

  const update = (patch: Partial<AudioSettings>) => {
    sound.unlock();
    onChange({ ...audio, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="音频设置"
    >
      <div
        className="w-full max-w-md max-h-[94dvh] overflow-y-auto tactical-scroll bg-[#111926] border border-slate-700/80 rounded-xl shadow-2xl text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 [@media(max-height:500px)]:py-2 border-b border-slate-800 bg-[#0d141f]">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">音频设置</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="关闭音频设置"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sliders */}
        <div className="px-4 sm:px-5 py-3.5 [@media(max-height:500px)]:py-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {/* Master */}
          <div className="p-3 [@media(max-height:500px)]:p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => update({ masterMuted: !audio.masterMuted })}
                  className={`p-1.5 rounded-md border transition-colors shrink-0 ${
                    audio.masterMuted
                      ? 'bg-red-500/20 border-red-400/50 text-red-300'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                  }`}
                  aria-label={audio.masterMuted ? '取消总静音' : '总静音'}
                  title={audio.masterMuted ? '点击恢复总声音' : '点击总静音'}
                >
                  {audio.masterMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-slate-100 leading-tight">
                    主音量
                  </div>
                  <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                    {audio.masterMuted ? '已全局静音' : '控制所有音效与音乐输出'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-mono tabular-nums font-bold ${
                    masterActive ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {audio.masterMuted ? '静音' : pct(audio.masterVolume)}
                </span>
                <button
                  onClick={() => update({ masterMuted: !audio.masterMuted })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                    audio.masterMuted
                      ? 'bg-red-500/20 border-red-500/40 text-red-200 hover:bg-red-500/30'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {audio.masterMuted ? '已静音' : '开启'}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(audio.masterVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                update({ masterVolume: v, ...(v > 0 && audio.masterMuted ? { masterMuted: false } : {}) });
              }}
              aria-label="主音量调节"
              className={`audio-slider w-full ${audio.masterMuted ? 'audio-slider-muted' : 'audio-slider-amber'}`}
            />
          </div>

          {/* BGM */}
          <div className="p-3 [@media(max-height:500px)]:p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => update({ bgmMuted: !audio.bgmMuted })}
                  className={`p-1.5 rounded-md border transition-colors shrink-0 ${
                    audio.bgmMuted
                      ? 'bg-red-500/20 border-red-400/50 text-red-300'
                      : 'bg-sky-500/15 border-sky-400/40 text-sky-300 hover:bg-sky-500/25'
                  }`}
                  aria-label={audio.bgmMuted ? '开启背景音乐' : '静音背景音乐'}
                  title={audio.bgmMuted ? '点击开启背景音乐' : '点击静音背景音乐'}
                >
                  <Music className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-slate-100 leading-tight">
                    背景音乐 (BGM)
                  </div>
                  <div className="text-[11px] text-slate-400 leading-tight mt-0.5 truncate">
                    {audio.bgmMuted
                      ? '背景音乐已独立静音'
                      : audio.masterMuted
                        ? '受主静音影响'
                        : SCENE_LABELS[bgmScene]}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-mono tabular-nums font-bold ${
                    bgmActive ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {audio.bgmMuted ? '静音' : pct(audio.bgmVolume)}
                </span>
                <button
                  onClick={() => update({ bgmMuted: !audio.bgmMuted })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                    audio.bgmMuted
                      ? 'bg-red-500/20 border-red-500/40 text-red-200 hover:bg-red-500/30'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {audio.bgmMuted ? '已静音' : '开启'}
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(audio.bgmVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                update({ bgmVolume: v, ...(v > 0 && audio.bgmMuted ? { bgmMuted: false } : {}) });
              }}
              aria-label="背景音乐音量调节"
              className={`audio-slider w-full ${!bgmActive ? 'audio-slider-muted' : 'audio-slider-sky'}`}
            />
          </div>

          {/* SFX */}
          <div className="p-3 [@media(max-height:500px)]:p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => update({ sfxMuted: !audio.sfxMuted })}
                  className={`p-1.5 rounded-md border transition-colors shrink-0 ${
                    audio.sfxMuted
                      ? 'bg-red-500/20 border-red-400/50 text-red-300'
                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                  aria-label={audio.sfxMuted ? '开启音效' : '静音音效'}
                  title={audio.sfxMuted ? '点击开启音效' : '点击静音音效'}
                >
                  {audio.sfxMuted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </button>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-slate-100 leading-tight">
                    战斗与界面音效 (SFX)
                  </div>
                  <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                    {audio.sfxMuted
                      ? '音效已独立静音'
                      : audio.masterMuted
                        ? '受主静音影响'
                        : '部署、攻击、元素反应与按键反馈'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-mono tabular-nums font-bold ${
                    sfxActive ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {audio.sfxMuted ? '静音' : pct(audio.sfxVolume)}
                </span>
                <button
                  onClick={() => update({ sfxMuted: !audio.sfxMuted })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                    audio.sfxMuted
                      ? 'bg-red-500/20 border-red-500/40 text-red-200 hover:bg-red-500/30'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {audio.sfxMuted ? '已静音' : '开启'}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(audio.sfxVolume * 100)}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100;
                  update({ sfxVolume: v, ...(v > 0 && audio.sfxMuted ? { sfxMuted: false } : {}) });
                }}
                onPointerUp={() => sound.playTestSfx()}
                onKeyUp={() => sound.playTestSfx()}
                aria-label="音效音量调节"
                className={`audio-slider flex-1 ${!sfxActive ? 'audio-slider-muted' : 'audio-slider-emerald'}`}
              />
              <button
                onClick={() => {
                  if (audio.masterMuted || audio.sfxMuted) {
                    update({ masterMuted: false, sfxMuted: false });
                    window.setTimeout(() => sound.playTestSfx(), 30);
                  } else {
                    sound.playTestSfx();
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                试听
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="pt-0.5">
            <div className="text-[11px] font-medium text-slate-400 mb-1.5">快捷预设</div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => {
                const isMatch =
                  Math.abs(audio.masterVolume - preset.values.masterVolume) < 0.01 &&
                  Math.abs(audio.sfxVolume - preset.values.sfxVolume) < 0.01 &&
                  Math.abs(audio.bgmVolume - preset.values.bgmVolume) < 0.01 &&
                  audio.masterMuted === preset.values.masterMuted &&
                  audio.sfxMuted === preset.values.sfxMuted &&
                  audio.bgmMuted === preset.values.bgmMuted;
                return (
                  <button
                    key={preset.label}
                    onClick={() => {
                      update(preset.values);
                      if (!preset.values.masterMuted && !preset.values.sfxMuted) {
                        window.setTimeout(() => sound.playSelect(), 35);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                      isMatch
                        ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-t border-slate-800 bg-[#0c131f]/75">
          <button
            onClick={() => {
              update({ ...DEFAULT_AUDIO_SETTINGS });
              window.setTimeout(() => sound.playSelect(), 30);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认
          </button>
          <button
            onClick={() => {
              sound.playSelect();
              onClose();
            }}
            className="px-4 py-1.5 bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs rounded-lg transition-colors"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
