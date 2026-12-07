import React, { useEffect, useState } from 'react';
import { Check, Headphones, Sparkles, Volume2, X } from 'lucide-react';
import {
  narrator,
  type RankedBrowserVoice,
  type VoiceProfile,
  type VoiceSpeedPreset,
} from '../engine/narrator';
import { GENERAL_SCRIPTS } from '../engine/narratorScripts';

interface VoiceSettingsModalProps {
  open: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onSelectProfile: (profile: VoiceProfile) => void;
  onSelectBrowserVoice: (uri: string) => void;
  onClose: () => void;
}

const PROFILES: Array<{
  id: VoiceProfile;
  name: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'studio-gadis',
    name: 'Gadis — Soft & Santai',
    badge: 'Rekomendasi',
    desc: 'Suara narator wanita yang hangat, halus, dan ngobrol santai — dibalut warm EQ supaya lembut di telinga.',
  },
  {
    id: 'studio-ardi',
    name: 'Ardi — Hangat & Relaks',
    badge: 'Studio Pria',
    desc: 'Suara narator pria bernada rendah yang kalem dan mengalir cepat tanpa terasa kaku.',
  },
  {
    id: 'browser',
    name: 'Suara Bawaan Browser',
    badge: 'Cadangan',
    desc: 'Memakai suara Indonesia yang tersedia di perangkat (otomatis memprioritaskan suara paling natural).',
  },
];

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  open,
  voiceProfile,
  browserVoiceURI,
  onSelectProfile,
  onSelectBrowserVoice,
  onClose,
}) => {
  const [browserVoices, setBrowserVoices] = useState<RankedBrowserVoice[]>([]);
  const [speedPreset, setSpeedPreset] = useState<VoiceSpeedPreset>(() =>
    narrator.getSpeedPreset()
  );

  useEffect(() => {
    if (!open) return;
    const refresh = () => setBrowserVoices(narrator.getRankedIndonesianVoices());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
      };
    }
  }, [open]);

  if (!open) return null;

  const handleTest = (profileToTest: VoiceProfile = voiceProfile) => {
    narrator.speakEntry(GENERAL_SCRIPTS.voiceSample, {
      enabled: true,
      humanNarrator: false,
      profile: profileToTest,
      browserVoiceURI,
      cue: 'soft-chime',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Suara Narator"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0a1a]/82 backdrop-blur-md anim-mist-wipe"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#f0b45a]/35 bg-[#120d26] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#2a1650] border border-[#f0b45a]/40 flex items-center justify-center text-[#f0b45a]">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-storybook text-2xl text-[#e9e6f4] leading-tight">
                Pilih Suara Narator
              </h2>
              <p className="text-xs text-[#e9e6f4]/65">
                Voice Over studio lembut &amp; natural untuk Desa Kabut
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              narrator.stop();
              onClose();
            }}
            aria-label="Tutup pengaturan suara"
            className="w-10 h-10 rounded-xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/60 flex items-center justify-center text-[#e9e6f4]/80 hover:text-[#e9e6f4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {PROFILES.map((item) => {
            const active = voiceProfile === item.id;
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  onSelectProfile(item.id);
                  handleTest(item.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProfile(item.id);
                    handleTest(item.id);
                  }
                }}
                className={`rounded-2xl border p-3.5 transition cursor-pointer ${
                  active
                    ? 'border-[#f0b45a] bg-[#2a1650]/85 ring-1 ring-[#f0b45a]/60'
                    : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 hover:border-[#e9e6f4]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#e9e6f4]">{item.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#5a1d4e]/85 text-[#fde68a] border border-[#f0b45a]/30">
                      {item.badge}
                    </span>
                  </div>
                  {active && <Check className="w-4 h-4 text-[#f0b45a] shrink-0" />}
                </div>
                <p className="text-xs text-[#e9e6f4]/75 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Tempo / Kecepatan Bicara */}
        <div className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/65 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#f0b45a]">Tempo Bicara</span>
            <span className="text-[11px] text-[#e9e6f4]/60">Warm Soft EQ Aktif</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['relaxed', 'Kalem'],
                ['normal', 'Santai'],
                ['brisk', 'Cepat'],
              ] as Array<[VoiceSpeedPreset, string]>
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setSpeedPreset(preset);
                  narrator.setSpeedPreset(preset);
                  handleTest(voiceProfile);
                }}
                className={`min-h-[38px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  speedPreset === preset
                    ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#fde68a]'
                    : 'border-[#e9e6f4]/15 bg-[#120d26] text-[#e9e6f4]/75 hover:border-[#f0b45a]/45'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {voiceProfile === 'browser' && (
          <div className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/65 p-3 space-y-2">
            <label
              htmlFor="browserVoiceSelect"
              className="block text-xs font-semibold text-[#f0b45a]"
            >
              Suara Bahasa Indonesia di Browser Ini:
            </label>
            {browserVoices.length === 0 ? (
              <p className="text-xs text-[#e9e6f4]/65">
                Browser ini belum menyediakan suara Bahasa Indonesia terpisah. Disarankan memilih{' '}
                <strong>Gadis</strong> atau <strong>Ardi</strong> di atas.
              </p>
            ) : (
              <select
                id="browserVoiceSelect"
                value={browserVoiceURI || browserVoices[0].voice.voiceURI}
                onChange={(e) => onSelectBrowserVoice(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#e9e6f4]/20 bg-[#181132] px-3 text-xs text-[#e9e6f4]"
              >
                {browserVoices.map((rv) => (
                  <option key={rv.voice.voiceURI} value={rv.voice.voiceURI}>
                    {rv.voice.name} (
                    {rv.quality === 'natural'
                      ? 'Natural'
                      : rv.quality === 'robotic'
                        ? 'Agak Kaku'
                        : 'Standar'}
                    )
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleTest(voiceProfile)}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl font-semibold text-sm text-[#0b0a1a] flex items-center justify-center gap-2 cursor-pointer hover:brightness-105 transition"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            <Volume2 className="w-4 h-4" />
            <span>Tes Suara</span>
          </button>
          <button
            type="button"
            onClick={() => {
              narrator.stop();
              onClose();
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/70 text-sm font-medium text-[#e9e6f4] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#f0b45a]" />
            <span>Simpan</span>
          </button>
        </div>
      </div>
    </div>
  );
};

