import React from 'react';
import { CheckCircle2, Globe, Loader2, RefreshCw, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Language, ModelsRegistryState } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  onSetLang: (lang: Language) => void;
  registry: ModelsRegistryState | null;
  syncing: boolean;
  onSyncNow: () => void;
  t: Translations;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  lang,
  onSetLang,
  registry,
  syncing,
  onSyncNow,
  t,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E5E5E5] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEFEF]">
          <h2 className="text-base font-semibold text-[#0D0D0D]">{t.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F5F5F5] text-[#525252]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Language & RTL/LTR */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D0D0D]">
              <Globe className="w-4 h-4 text-[#007A4D]" />
              <span>{t.languageTitle}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSetLang('en')}
                className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  lang === 'en'
                    ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                    : 'bg-white text-[#171717] border-[#E5E5E5] hover:bg-[#F5F5F5]'
                }`}
              >
                English (LTR)
              </button>
              <button
                type="button"
                onClick={() => onSetLang('fa')}
                className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  lang === 'fa'
                    ? 'bg-[#007A4D] text-white border-[#007A4D]'
                    : 'bg-white text-[#171717] border-[#E5E5E5] hover:bg-[#F5F5F5]'
                }`}
              >
                فارسی (RTL · Peyda)
              </button>
            </div>
          </div>

          <div className="border-t border-[#EFEFEF]" />

          {/* 24-Hour Model Registry Sync */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0D0D0D]">
                  {t.modelSyncTitle}
                </h3>
                <div className="text-xs text-[#737373] mt-0.5 space-x-2 rtl:space-x-reverse tabular-nums">
                  <span>
                    {t.lastSynced}:{' '}
                    {registry?.lastSyncAt
                      ? new Date(registry.lastSyncAt).toLocaleString()
                      : t.neverSynced}
                  </span>
                  {registry && registry.syncDurationMs > 0 && (
                    <span>
                      · {t.syncDuration}: {(registry.syncDurationMs / 1000).toFixed(2)}s
                    </span>
                  )}
                  <span>· {registry?.models.length ?? 0} models</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-xl bg-[#007A4D] hover:bg-[#006640] disabled:opacity-60 px-3.5 py-2 text-xs font-medium text-white transition-colors"
              >
                {syncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{syncing ? t.syncing : t.syncNow}</span>
              </button>
            </div>

            {/* Read-only Provider Environment Status */}
            <div>
              <div className="text-xs font-medium text-[#525252] mb-2">
                {t.providerStatusTitle}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {registry?.providerStatuses.map((p) => (
                  <div
                    key={p.provider}
                    className="flex items-center justify-between rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#0D0D0D] truncate">
                        {p.label}
                      </div>
                      <div className="text-[11px] font-mono text-[#737373] truncate">
                        {p.envVar}
                      </div>
                    </div>
                    {p.configured ? (
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#007A4D] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.configured}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#8E8E8E] shrink-0">
                        {t.missingKey}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end px-5 py-3.5 border-t border-[#EFEFEF] bg-[#FAFAFA]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0D0D0D] hover:bg-[#262626] px-4 py-2 text-xs font-medium text-white"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
