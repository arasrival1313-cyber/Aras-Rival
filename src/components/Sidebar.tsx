import React, { useState } from 'react';
import {
  Code2,
  Film,
  Globe,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Music,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ChatSession, Language, WorkspaceId } from '../types';
import { ArasLogo } from './ArasLogo';

interface SidebarProps {
  isOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  activeWorkspace: WorkspaceId;
  onSelectWorkspace: (ws: WorkspaceId) => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession: (id: string) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  lang: Language;
  t: Translations;
}

const WORKSPACE_ICONS: Record<WorkspaceId, React.FC<{ className?: string }>> = {
  chat: MessageSquare,
  image: ImageIcon,
  video: Film,
  voice: Mic,
  music: Music,
  search: Globe,
  code: Code2,
};

const WORKSPACE_ORDER: WorkspaceId[] = [
  'chat',
  'image',
  'video',
  'voice',
  'music',
  'search',
  'code',
];

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  mobileOpen,
  onCloseMobile,
  onToggleCollapse,
  activeWorkspace,
  onSelectWorkspace,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onNewChat,
  onOpenSettings,
  lang,
  t,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const filteredSessions = searchTerm.trim()
    ? sessions.filter((s) =>
        s.title.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    : sessions;

  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * oneDayMs;

  const todaySessions = filteredSessions.filter(
    (s) => now - new Date(s.updatedAt).getTime() < oneDayMs,
  );
  const weekSessions = filteredSessions.filter((s) => {
    const diff = now - new Date(s.updatedAt).getTime();
    return diff >= oneDayMs && diff < sevenDaysMs;
  });
  const olderSessions = filteredSessions.filter(
    (s) => now - new Date(s.updatedAt).getTime() >= sevenDaysMs,
  );

  const renderSessionGroup = (label: string, items: ChatSession[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4">
        <div className="px-3 py-1.5 text-[11px] font-medium text-[#737373] select-none">
          {label}
        </div>
        <div className="space-y-0.5">
          {items.map((session) => {
            const active = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#ECECEC] text-[#0D0D0D] font-medium'
                    : 'text-[#171717] hover:bg-[#ECECEC]/70'
                }`}
                onClick={() => {
                  onSelectSession(session);
                  onCloseMobile();
                }}
              >
                <span className="truncate flex-1">{session.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-black/5 text-[#737373] hover:text-[#0D0D0D] transition-opacity"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[264px] bg-[#F9F9F9] border-e border-[#EBEBEB] text-[#0D0D0D] select-none">
      {/* Top Brand + Controls */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
        <button
          type="button"
          onClick={onNewChat}
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-[#ECECEC]/70 transition-colors text-start"
        >
          <ArasLogo size={26} />
          <div className="leading-tight">
            <div className="text-[14px] font-semibold text-[#0D0D0D] whitespace-nowrap">
              {t.brandName}
            </div>
            <div className="text-[11px] text-[#737373] whitespace-nowrap">
              {t.brandSub}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSearch((v) => !v)}
            className="p-2 rounded-lg text-[#525252] hover:bg-[#ECECEC] hover:text-[#0D0D0D] transition-colors"
            title="Search history"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
            className="p-2 rounded-lg text-[#525252] hover:bg-[#ECECEC] hover:text-[#0D0D0D] transition-colors"
            title="Collapse sidebar"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Optional History Search */}
      {showSearch && (
        <div className="px-3 pb-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={lang === 'fa' ? 'جستجو در تاریخچه...' : 'Search history...'}
            className="w-full rounded-lg bg-white border border-[#E5E5E5] px-2.5 py-1.5 text-xs text-[#0D0D0D] placeholder-[#8E8E8E] focus:outline-none focus:border-[#007A4D]"
          />
        </div>
      )}

      {/* New Chat Button */}
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#0D0D0D] bg-white border border-[#E5E5E5] hover:bg-[#ECECEC]/60 transition-colors"
        >
          <Plus className="w-4 h-4 text-[#007A4D]" />
          <span>{t.newChat}</span>
        </button>
      </div>

      {/* 7 Workspaces */}
      <div className="px-2.5 py-1 space-y-0.5">
        {WORKSPACE_ORDER.map((ws) => {
          const Icon = WORKSPACE_ICONS[ws];
          const isActive = activeWorkspace === ws;
          return (
            <button
              key={ws}
              type="button"
              onClick={() => {
                onSelectWorkspace(ws);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-[13.5px] transition-colors ${
                isActive
                  ? 'bg-[#ECECEC] font-semibold text-[#0D0D0D]'
                  : 'text-[#171717] hover:bg-[#ECECEC]/60 font-normal'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#007A4D]' : 'text-[#525252]'
                  }`}
                />
                <span className="truncate">{t.workspaces[ws].label}</span>
              </span>
              {ws === 'code' && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#007A4D] text-white shrink-0">
                  Pro
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mx-3 my-2.5 border-t border-[#E6E6E6]" />

      {/* Scrollable History */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3">
        {filteredSessions.length === 0 ? (
          <div className="px-3 py-4 text-xs text-[#8E8E8E]">{t.noHistory}</div>
        ) : (
          <>
            {renderSessionGroup(t.today, todaySessions)}
            {renderSessionGroup(t.previous7Days, weekSessions)}
            {renderSessionGroup(t.recentProjects, olderSessions)}
          </>
        )}
      </div>

      {/* Sidebar Footer */}
      <div className="border-t border-[#E6E6E6] p-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#0D0D0D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            AR
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-[13px] font-medium text-[#0D0D0D] truncate">
              Aras Rasouli
            </div>
            <div className="text-[11px] text-[#007A4D] font-medium truncate">
              {t.unlimited}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="p-2 rounded-lg text-[#525252] hover:bg-[#ECECEC] hover:text-[#0D0D0D] transition-colors"
          aria-label={t.settings}
          title={t.settings}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      {isOpen && <div className="hidden md:block h-full shrink-0">{sidebarContent}</div>}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
