import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clapperboard, Code2, Cpu, Globe, Image as ImageIcon, Music, Sparkles, Zap } from 'lucide-react';
import { ArasLogo } from './components/ArasLogo';
import { Header } from './components/Header';
import { MessageStream } from './components/MessageStream';
import { PremierePipelineModal } from './components/PremierePipelineModal';
import { PromptBar, type PromptOptions } from './components/PromptBar';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TRANSLATIONS } from './i18n/translations';
import type {
  ChatMessage,
  ChatSession,
  Language,
  ModelsRegistryState,
  PremiereClipItem,
  ReasoningEffort,
  UploadedAttachment,
  WorkspaceId,
} from './types';

const DEFAULT_MODEL_BY_WORKSPACE: Record<WorkspaceId, string> = {
  chat: 'gemini-4-neon',
  image: 'gemini-nano-banana-2.1',
  video: 'veo-3.1',
  voice: 'gemini-3.8-flash-tts',
  music: 'lyria-3.5',
  search: 'gemini-4-neon',
  code: 'gemini-4-neon',
};

function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('aras_lang');
    return saved === 'fa' ? 'fa' : 'en';
  });
  const t = TRANSLATIONS[lang];

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('chat');

  const [registry, setRegistry] = useState<ModelsRegistryState | null>(null);
  const [syncingModels, setSyncingModels] = useState(false);
  const [selectedModelByWs, setSelectedModelByWs] = useState<Record<WorkspaceId, string>>(
    DEFAULT_MODEL_BY_WORKSPACE,
  );

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const [prompt, setPrompt] = useState('');
  const [think, setThink] = useState(false);
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>('xhigh');
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [options, setOptions] = useState<PromptOptions>({
    aspectRatio: '16:9',
    imageSize: '2K',
    duration: '10s',
    resolution: '720p',
    voiceName: 'Kore',
    voiceStyle: '',
    codeMode: 'software',
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [premiereOpen, setPremiereOpen] = useState(false);
  const [premiereClips, setPremiereClips] = useState<PremiereClipItem[]>([]);
  const [premiereExtras, setPremiereExtras] = useState<{
    jsxScript?: string;
    motionHtml?: string;
  }>({});

  // Sync HTML dir & lang
  useEffect(() => {
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('aras_lang', lang);
  }, [lang]);

  // Load models registry & persisted sessions
  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((data: ModelsRegistryState) => setRegistry(data))
      .catch((err) => console.error('Failed to load models registry:', err));

    fetch('/api/sessions')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.sessions)) {
          setSessions(data.sessions);
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  const persistSessions = useCallback((next: ChatSession[]) => {
    setSessions(next);
    fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions: next }),
    }).catch(() => {});
  }, []);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId],
  );

  const currentModelId = useMemo(() => {
    const models = registry?.models || [];
    const wsModels = models.filter((m) => m.workspaces.includes(activeWorkspace));
    const preferred = selectedModelByWs[activeWorkspace];
    if (wsModels.some((m) => m.id === preferred)) return preferred;
    return wsModels[0]?.id || preferred;
  }, [registry, activeWorkspace, selectedModelByWs]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isGenerating]);

  const handleSyncModelsNow = async () => {
    setSyncingModels(true);
    try {
      const res = await fetch('/api/models/sync', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as ModelsRegistryState;
        setRegistry(data);
      }
    } finally {
      setSyncingModels(false);
    }
  };

  const handleSelectWorkspace = (ws: WorkspaceId) => {
    setActiveWorkspace(ws);
    if (activeSession && activeSession.workspace !== ws) {
      setActiveSessionId(null);
    }
    if (ws === 'code') {
      setThink(true);
    }
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setPrompt('');
    setAttachments([]);
  };

  const handleAddToPremiere = (clip: Omit<PremiereClipItem, 'id' | 'startSec'>) => {
    setPremiereClips((prev) => {
      const sameTrackEnd = prev
        .filter((c) => c.trackType === clip.trackType)
        .reduce((acc, c) => Math.max(acc, c.startSec + c.durationSec), 0);
      return [
        ...prev,
        {
          ...clip,
          id: createId('clip'),
          startSec: sameTrackEnd,
        },
      ];
    });
  };

  const handleOpenPremiereWithExtras = (extras?: {
    jsxScript?: string;
    motionHtml?: string;
  }) => {
    if (extras) setPremiereExtras(extras);
    setPremiereOpen(true);
  };

  const handleSendImageToVideo = (url: string, title?: string) => {
    const filename = decodeURIComponent(url.split('/').pop() || 'image.png');
    setActiveWorkspace('video');
    setActiveSessionId(null);
    setAttachments([
      {
        id: filename,
        name: title ? `${title.slice(0, 24)}.png` : filename,
        mimeType: 'image/png',
        size: 0,
        url,
        kind: 'image',
      },
    ]);
    setPrompt(
      lang === 'fa'
        ? 'این تصویر را با حرکت دوربین سینمایی نرم انیمیت کن'
        : 'Animate this image with smooth cinematic camera movement',
    );
  };

  const updateAssistantMessage = (
    sessionId: string,
    assistantId: string,
    updater: (msg: ChatMessage) => ChatMessage,
  ) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id !== sessionId
          ? s
          : {
              ...s,
              updatedAt: new Date().toISOString(),
              messages: s.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
            },
      ),
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleSubmit = async (overridePrompt?: string, overrideWorkspace?: WorkspaceId) => {
    const ws = overrideWorkspace || activeWorkspace;
    const textPrompt = (overridePrompt ?? prompt).trim();
    if (!textPrompt && attachments.length === 0) return;

    const modelId =
      registry?.models.find(
        (m) => m.id === selectedModelByWs[ws] && m.workspaces.includes(ws),
      )?.id ||
      registry?.models.find((m) => m.workspaces.includes(ws))?.id ||
      DEFAULT_MODEL_BY_WORKSPACE[ws];

    const modelMeta = registry?.models.find((m) => m.id === modelId);

    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: textPrompt,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
      createdAt: new Date().toISOString(),
    };

    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      modelId,
      providerLabel: modelMeta?.providerLabel,
      createdAt: new Date().toISOString(),
    };

    let targetSessionId = activeSessionId;
    let baseSessions = sessions;
    let priorHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    if (!targetSessionId || (activeSession && activeSession.workspace !== ws)) {
      const newSession: ChatSession = {
        id: createId('ses'),
        title: textPrompt.slice(0, 48) || t.workspaces[ws].label,
        workspace: ws,
        modelId,
        messages: [userMsg, assistantMsg],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      targetSessionId = newSession.id;
      baseSessions = [newSession, ...sessions];
      setActiveSessionId(targetSessionId);
    } else {
      const existing = sessions.find((s) => s.id === targetSessionId);
      priorHistory = (existing?.messages || [])
        .filter((m) => m.content && !m.error)
        .map((m) => ({ role: m.role, content: m.content }));
      baseSessions = sessions.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              modelId,
              updatedAt: new Date().toISOString(),
              messages: [...s.messages, userMsg, assistantMsg],
            }
          : s,
      );
    }

    setSessions(baseSessions);
    const currentAttachments = [...attachments];
    if (!overridePrompt) setPrompt('');
    setAttachments([]);
    setIsGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (ws === 'chat' || ws === 'search') {
        const res = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            modelId,
            workspace: ws,
            prompt: textPrompt,
            history: priorHistory,
            attachments: currentAttachments,
            think,
            reasoningEffort,
            webSearch: ws === 'search',
            language: lang,
          }),
        });

        if (!res.ok || !res.body) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const lines = frame.split('\n');
            let evType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) evType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            const payload = JSON.parse(dataStr);

            if (evType === 'thought') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                thinking: (m.thinking || '') + payload.text,
              }));
            } else if (evType === 'delta') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                content: m.content + payload.text,
              }));
            } else if (evType === 'done') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                citations: payload.citations,
                thinkingMs: payload.thinkingMs,
              }));
            } else if (evType === 'error') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                error: {
                  message: payload.error,
                  missingEnvVar: payload.missingEnvVar,
                  provider: payload.provider,
                },
              }));
            }
          }
        }
      } else if (ws === 'code') {
        const inferredMotion =
          options.codeMode === 'motion' ||
          /motion|premiere|prproj|mogrt|jsx|extendscript|after effects|موشن|پریمیر/i.test(
            textPrompt,
          );

        const res = await fetch('/api/code/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            modelId,
            prompt: textPrompt,
            mode: inferredMotion ? 'motion' : 'software',
            attachments: currentAttachments,
            think,
            reasoningEffort,
          }),
        });

        if (!res.ok || !res.body) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const lines = frame.split('\n');
            let evType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) evType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            const payload = JSON.parse(dataStr);

            if (evType === 'thought') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                thinking: (m.thinking || '') + payload.text,
              }));
            } else if (evType === 'done') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                content: payload.summary || '',
                codeArtifact: payload.artifact,
                thinkingMs: payload.thinkingMs,
              }));
            } else if (evType === 'error') {
              updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
                ...m,
                error: {
                  message: payload.error,
                  missingEnvVar: payload.missingEnvVar,
                  provider: payload.provider,
                },
              }));
            }
          }
        }
      } else {
        // Image, Video, Voice, Music Studios
        const res = await fetch('/api/studio/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            workspace: ws,
            modelId,
            prompt: textPrompt,
            attachments: currentAttachments,
            options: {
              aspectRatio: options.aspectRatio,
              imageSize: options.imageSize,
              duration: options.duration,
              resolution: options.resolution,
              voiceName: options.voiceName,
              voiceStyle: options.voiceStyle,
              useWebSearch: true,
            },
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
            ...m,
            error: {
              message: data.error || 'Studio generation failed',
              missingEnvVar: data.missingEnvVar,
              provider: data.provider,
            },
          }));
        } else {
          updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
            ...m,
            content: data.text || '',
            media: data.media || [],
          }));
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        updateAssistantMessage(targetSessionId!, assistantMsg.id, (m) => ({
          ...m,
          error: {
            message: err instanceof Error ? err.message : 'Request failed',
          },
        }));
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
      // Persist latest sessions state
      setSessions((latest) => {
        persistSessions(latest);
        return latest;
      });
    }
  };

  const quickActionIcons = [Sparkles, Code2, Clapperboard, Globe, Music];
  const cardIcons = [Zap, ImageIcon, Cpu];

  const isEmptyWelcome = !activeSession || activeSession.messages.length === 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-[#0D0D0D]">
      <Sidebar
        isOpen={sidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapse={() => setSidebarOpen((v) => !v)}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={handleSelectWorkspace}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={(session) => {
          setActiveWorkspace(session.workspace);
          setActiveSessionId(session.id);
        }}
        onDeleteSession={(id) => {
          const next = sessions.filter((s) => s.id !== id);
          persistSessions(next);
          if (activeSessionId === id) setActiveSessionId(null);
        }}
        onNewChat={handleNewChat}
        onOpenSettings={() => setSettingsOpen(true)}
        lang={lang}
        t={t}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full bg-white">
        <Header
          sidebarOpen={sidebarOpen}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          activeWorkspace={activeWorkspace}
          models={registry?.models || []}
          selectedModelId={currentModelId}
          onSelectModel={(modelId) =>
            setSelectedModelByWs((prev) => ({ ...prev, [activeWorkspace]: modelId }))
          }
          lang={lang}
          onToggleLanguage={() => setLang((l) => (l === 'en' ? 'fa' : 'en'))}
          onOpenSettings={() => setSettingsOpen(true)}
          premiereClipCount={premiereClips.length}
          onOpenPremierePipeline={() => setPremiereOpen(true)}
          t={t}
        />

        {/* Main Pure White Canvas */}
        {isEmptyWelcome ? (
          <main className="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center justify-center">
            <div className="w-full max-w-[820px] flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] flex items-center justify-center mb-5">
                <ArasLogo size={26} />
              </div>

              <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[#0D0D0D] text-balance">
                {activeWorkspace === 'chat'
                  ? t.welcomeTitle
                  : t.workspaces[activeWorkspace].label}
              </h1>
              <p className="mt-2 text-sm sm:text-[15px] text-[#666666] max-w-xl">
                {activeWorkspace === 'chat'
                  ? t.welcomeSubtitle
                  : t.workspaces[activeWorkspace].desc}
              </p>

              {/* Centered Floating Prompt Bar */}
              <div className="w-full mt-7">
                <PromptBar
                  workspace={activeWorkspace}
                  models={registry?.models || []}
                  selectedModelId={currentModelId}
                  onSelectModel={(modelId, targetWs) => {
                    const wsTarget = targetWs || activeWorkspace;
                    if (wsTarget !== activeWorkspace) setActiveWorkspace(wsTarget);
                    setSelectedModelByWs((prev) => ({ ...prev, [wsTarget]: modelId }));
                  }}
                  reasoningEffort={reasoningEffort}
                  onChangeReasoningEffort={setReasoningEffort}
                  prompt={prompt}
                  onChangePrompt={setPrompt}
                  think={think}
                  onToggleThink={() => setThink((v) => !v)}
                  isGenerating={isGenerating}
                  onSubmit={() => handleSubmit()}
                  onStop={handleStop}
                  attachments={attachments}
                  onAddAttachments={(files) =>
                    setAttachments((prev) => [...prev, ...files])
                  }
                  onRemoveAttachment={(id) =>
                    setAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                  options={options}
                  onChangeOptions={setOptions}
                  lang={lang}
                  t={t}
                  centered
                />
              </div>

              {/* Quick Action Buttons */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
                {t.quickActions.map((qa, idx) => {
                  const Icon = quickActionIcons[idx] || Sparkles;
                  return (
                    <button
                      key={qa.label}
                      type="button"
                      onClick={() => {
                        setActiveWorkspace(qa.workspace);
                        if (qa.workspace === 'code' && qa.prompt.toLowerCase().includes('premiere')) {
                          setOptions((prev) => ({ ...prev, codeMode: 'motion' }));
                        }
                        setPrompt(qa.prompt);
                      }}
                      className="flex items-center gap-1.5 rounded-full border border-[#E6E6E6] bg-white hover:bg-[#F7F7F7] px-3.5 py-1.5 text-xs font-medium text-[#171717] transition-colors whitespace-nowrap"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#007A4D]" />
                      <span>{qa.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 3 Clean Capability Cards */}
              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-3.5 w-full text-start">
                {t.cards.map((card, idx) => {
                  const Icon = cardIcons[idx] || Zap;
                  return (
                    <div
                      key={card.title}
                      className="rounded-2xl border border-[#EAEAEA] bg-white p-4 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-lg bg-[#F7F7F7] flex items-center justify-center">
                          <Icon className="w-4 h-4 text-[#007A4D]" />
                        </div>
                        <span className="text-[11px] font-medium text-[#737373]">
                          {card.badge}
                        </span>
                      </div>
                      <div>
                        <div className="text-[13.5px] font-semibold text-[#0D0D0D]">
                          {card.title}
                        </div>
                        <p className="text-xs text-[#666666] mt-1 leading-relaxed">
                          {card.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>
        ) : (
          <>
            <main className="flex-1 overflow-y-auto bg-white">
              <MessageStream
                messages={activeSession.messages}
                isGenerating={isGenerating}
                onAddToPremiere={handleAddToPremiere}
                onExportPremiereBundle={handleOpenPremiereWithExtras}
                onSendImageToVideo={handleSendImageToVideo}
                lang={lang}
                t={t}
              />
              <div ref={scrollBottomRef} />
            </main>

            <div className="shrink-0 bg-white px-4 pb-4 pt-2 border-t border-[#F4F4F4]">
              <PromptBar
                workspace={activeWorkspace}
                models={registry?.models || []}
                selectedModelId={currentModelId}
                onSelectModel={(modelId, targetWs) => {
                  const wsTarget = targetWs || activeWorkspace;
                  if (wsTarget !== activeWorkspace) setActiveWorkspace(wsTarget);
                  setSelectedModelByWs((prev) => ({ ...prev, [wsTarget]: modelId }));
                }}
                reasoningEffort={reasoningEffort}
                onChangeReasoningEffort={setReasoningEffort}
                prompt={prompt}
                onChangePrompt={setPrompt}
                think={think}
                onToggleThink={() => setThink((v) => !v)}
                isGenerating={isGenerating}
                onSubmit={() => handleSubmit()}
                onStop={handleStop}
                attachments={attachments}
                onAddAttachments={(files) =>
                  setAttachments((prev) => [...prev, ...files])
                }
                onRemoveAttachment={(id) =>
                  setAttachments((prev) => prev.filter((a) => a.id !== id))
                }
                options={options}
                onChangeOptions={setOptions}
                lang={lang}
                t={t}
              />
            </div>
          </>
        )}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        onSetLang={setLang}
        registry={registry}
        syncing={syncingModels}
        onSyncNow={handleSyncModelsNow}
        t={t}
      />

      <PremierePipelineModal
        open={premiereOpen}
        onClose={() => setPremiereOpen(false)}
        clips={premiereClips}
        onRemoveClip={(id) =>
          setPremiereClips((prev) => prev.filter((c) => c.id !== id))
        }
        onUpdateClip={(id, patch) =>
          setPremiereClips((prev) =>
            prev.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          )
        }
        jsxScript={premiereExtras.jsxScript}
        motionHtml={premiereExtras.motionHtml}
        lang={lang}
        t={t}
      />
    </div>
  );
}
