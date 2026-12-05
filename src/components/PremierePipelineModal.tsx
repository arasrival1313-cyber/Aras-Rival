import React, { useState } from 'react';
import { Clapperboard, Download, Film, Layers, Loader2, Mic, Music, Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Language, PremiereClipItem } from '../types';

interface PremierePipelineModalProps {
  open: boolean;
  onClose: () => void;
  clips: PremiereClipItem[];
  onRemoveClip: (id: string) => void;
  onUpdateClip: (id: string, patch: Partial<PremiereClipItem>) => void;
  jsxScript?: string;
  motionHtml?: string;
  lang: Language;
  t: Translations;
}

export const PremierePipelineModal: React.FC<PremierePipelineModalProps> = ({
  open,
  onClose,
  clips,
  onRemoveClip,
  onUpdateClip,
  jsxScript,
  motionHtml,
  lang,
  t,
}) => {
  const [projectName, setProjectName] = useState('Aras_Production_Timeline');
  const [fps, setFps] = useState(30);
  const [resolution, setResolution] = useState<'1920x1080' | '3840x2160' | '1080x1920'>('1920x1080');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const trackMeta: Record<PremiereClipItem['trackType'], { label: string; icon: React.FC<{ className?: string }> }> = {
    video: { label: 'V1 · Video Track', icon: Film },
    graphics: { label: 'V2 · Motion Graphics (Alpha)', icon: Layers },
    voice: { label: 'A1 · Voiceover Track', icon: Mic },
    music: { label: 'A2 · Music Track', icon: Music },
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const [widthStr, heightStr] = resolution.split('x');
      const res = await fetch('/api/premiere/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName,
          fps,
          width: Number(widthStr),
          height: Number(heightStr),
          clips,
          jsxScript,
          motionHtml,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to generate Premiere Pro bundle');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName.replace(/[^a-zA-Z0-9._-]/g, '_')}_PremierePro_Bundle.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E5E5E5] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-2.5">
            <Clapperboard className="w-5 h-5 text-[#007A4D]" />
            <div>
              <h2 className="text-base font-semibold text-[#0D0D0D]">
                {t.premierePipeline}
              </h2>
              <p className="text-xs text-[#737373]">
                {lang === 'fa'
                  ? 'خروجی یکپارچه .prproj + timeline.xml + .edl + اسکریپت JSX و پوشه مدیا بدون فایل گمشده'
                  : 'Packages .prproj, XMEML timeline.xml, .edl, ExtendScript .jsx & organized ./media/ folders'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F5F5F5] text-[#525252]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#737373] mb-1">
                {lang === 'fa' ? 'نام پروژه' : 'Project Name'}
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] px-3 py-1.5 text-xs text-[#0D0D0D]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#737373] mb-1">FPS</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-full rounded-lg border border-[#E5E5E5] px-3 py-1.5 text-xs text-[#0D0D0D]"
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#737373] mb-1">
                {lang === 'fa' ? 'ابعاد سکانس' : 'Sequence Size'}
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as typeof resolution)}
                className="w-full rounded-lg border border-[#E5E5E5] px-3 py-1.5 text-xs text-[#0D0D0D]"
              >
                <option value="1920x1080">1920 × 1080 (1080p)</option>
                <option value="3840x2160">3840 × 2160 (4K UHD)</option>
                <option value="1080x1920">1080 × 1920 (9:16 Vertical)</option>
              </select>
            </div>
          </div>

          {clips.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCDCDC] p-6 text-center text-xs text-[#737373]">
              {lang === 'fa'
                ? 'هنوز کلیپی به تایم‌لاین اضافه نشده است. می‌توانید خروجی استودیوهای ویدیو، موشن گرافیک، صدا و موزیک را اضافه کنید یا همین حالا ساختار پروژه پریمیر را دانلود کنید.'
                : 'No clips queued yet. Add clips from Video Studio, Voice, Music, or Motion Graphics—or export the Premiere Pro project skeleton now.'}
            </div>
          ) : (
            <div className="space-y-2">
              {clips.map((clip) => {
                const Meta = trackMeta[clip.trackType];
                const Icon = Meta.icon;
                return (
                  <div
                    key={clip.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#007A4D] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-[#0D0D0D] truncate max-w-[200px]">
                          {clip.name}
                        </div>
                        <div className="text-[11px] text-[#737373]">{Meta.label}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-[#737373]">Start(s)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={clip.startSec}
                        onChange={(e) =>
                          onUpdateClip(clip.id, { startSec: Number(e.target.value) })
                        }
                        className="w-16 rounded border border-[#E2E2E2] bg-white px-2 py-1 text-xs tabular-nums"
                      />
                      <label className="text-[11px] text-[#737373]">Dur(s)</label>
                      <input
                        type="number"
                        min={1}
                        step={0.5}
                        value={clip.durationSec}
                        onChange={(e) =>
                          onUpdateClip(clip.id, { durationSec: Number(e.target.value) })
                        }
                        className="w-16 rounded border border-[#E2E2E2] bg-white px-2 py-1 text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveClip(clip.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-[#737373] hover:text-red-600"
                        aria-label="Remove clip"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#EFEFEF] bg-[#FAFAFA]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-4 py-2 text-xs font-medium text-[#171717]"
          >
            {t.close}
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 rounded-lg bg-[#007A4D] hover:bg-[#006640] px-4 py-2 text-xs font-medium text-white transition-colors"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{t.exportPremiere}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
