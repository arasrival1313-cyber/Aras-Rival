import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clapperboard,
  Languages,
  Menu,
  PanelLeftOpen,
  Settings,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Language, ModelEntry, WorkspaceId } from '../types';

interface HeaderProps {
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onOpenMobileSidebar: () => void;
  activeWorkspace: WorkspaceId;
  models: ModelEntry[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  lang: Language;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
  premiereClipCount: number;
  onOpenPremierePipeline: () => void;
  t: Translations;
}

export const Header: React.FC<HeaderProps> = ({
  sidebarOpen,
  onOpenSidebar,
  onOpenMobileSidebar,
  activeWorkspace,
  models,
  selectedModelId,
  onSelectModel,
  lang,
  onToggleLanguage,
  onOpenSettings,
  premiereClipCount,
  onOpenPremierePipeline,
  t,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const workspaceModels = models.filter((m) =>
    m.workspaces.includes(activeWorkspace),
  );
  const currentModel =
    workspaceModels.find((m) => m.id === selectedModelId) || workspaceModels[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Group models by providerLabel
  const grouped = workspaceModels.reduce<Record<string, ModelEntry[]>>((acc, m) => {
    if (!acc[m.providerLabel]) acc[m.providerLabel] = [];
    acc[m.providerLabel].push(m);
    return acc;
  }, {});

  return (
    <header className="h-14 shrink-0 bg-white border-b border-[#EFEFEF] px-3 sm:px-5 flex items-center justify-between gap-3">
      {/* Left: Sidebar toggles + Model Selector */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="md:hidden p-2 rounded-lg text-[#525252] hover:bg-[#F5F5F5] hover:text-[#0D0D0D]"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {!sidebarOpen && (
          <button
            type="button"
            onClick={onOpenSidebar}
            className="hidden md:flex p-2 rounded-lg text-[#525252] hover:bg-[#F5F5F5] hover:text-[#0D0D0D]"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {/* Model Selector */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-[14px] font-medium text-[#0D0D0D] hover:bg-[#F5F5F5] border border-transparent hover:border-[#E8E8E8] transition-colors whitespace-nowrap"
          >
            <span className="truncate max-w-[180px] sm:max-w-[260px]">
              {currentModel?.name || selectedModelId}
            </span>
            {currentModel?.isNew && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#007A4D]/10 text-[#007A4D]">
                {t.newBadge}
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-[#737373] shrink-0" />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full mt-1.5 start-0 z-40 w-[320px] sm:w-[360px] max-h-[70vh] overflow-y-auto rounded-2xl bg-white border border-[#E5E5E5] shadow-lg p-2">
              {Object.entries(grouped).map(([providerLabel, list]) => (
                <div key={providerLabel} className="mb-2 last:mb-0">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[#737373]">
                    {providerLabel}
                  </div>
                  <div className="space-y-0.5">
                    {list.map((model) => {
                      const active = model.id === (currentModel?.id || selectedModelId);
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => {
                            onSelectModel(model.id);
                            setDropdownOpen(false);
                          }}
                          className={`w-full flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-start transition-colors ${
                            active
                              ? 'bg-[#F5F5F5] text-[#0D0D0D]'
                              : 'hover:bg-[#F9F9F9] text-[#171717]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-medium truncate">
                                {model.name}
                              </span>
                              {model.isNew && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#007A4D]/10 text-[#007A4D] shrink-0">
                                  {t.newBadge}
                                </span>
                              )}
                            </div>
                            {model.description && (
                              <div className="text-[11px] text-[#737373] line-clamp-1 mt-0.5">
                                {model.description}
                              </div>
                            )}
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-[#007A4D] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Unlimited badge + Premiere Pipeline + EN/FA + Settings */}
      <div className="flex items-center gap-2 shrink-0">
        {premiereClipCount > 0 && (
          <button
            type="button"
            onClick={onOpenPremierePipeline}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0D0D0D] bg-[#F5F5F5] hover:bg-[#ECECEC] transition-colors whitespace-nowrap"
          >
            <Clapperboard className="w-3.5 h-3.5 text-[#007A4D]" />
            <span className="hidden sm:inline">{t.premierePipeline}</span>
            <span className="tabular-nums font-semibold text-[#007A4D]">
              ({premiereClipCount})
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="hidden sm:flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[#007A4D] bg-[#007A4D]/8 hover:bg-[#007A4D]/14 transition-colors whitespace-nowrap"
          title={t.modelSyncTitle}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#007A4D]" />
          <span>{t.unlimited}</span>
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5] border border-[#E8E8E8] transition-colors whitespace-nowrap"
          title="Switch English / فارسی"
        >
          <Languages className="w-3.5 h-3.5 text-[#525252]" />
          <span>{lang === 'en' ? 'EN / فا' : 'فا / EN'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-lg text-[#525252] hover:bg-[#F5F5F5] hover:text-[#0D0D0D] transition-colors"
          aria-label={t.settings}
          title={t.settings}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
