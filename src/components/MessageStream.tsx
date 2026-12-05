import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Brain,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  ExternalLink,
  FileText,
  Sparkles,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ChatMessage, GeneratedMediaArtifact, Language, PremiereClipItem } from '../types';
import { ArasLogo } from './ArasLogo';
import { ArasCodeStudio } from './ArasCodeStudio';

interface MessageStreamProps {
  messages: ChatMessage[];
  isGenerating: boolean;
  onAddToPremiere: (clip: Omit<PremiereClipItem, 'id' | 'startSec'>) => void;
  onExportPremiereBundle: (opts?: { jsxScript?: string; motionHtml?: string }) => void;
  onSendImageToVideo: (url: string, title?: string) => void;
  lang: Language;
  t: Translations;
}

const ThinkingTraceBlock: React.FC<{
  thinking: string;
  thinkingMs?: number;
  t: Translations;
}> = ({ thinking, thinkingMs, t }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mb-3 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-[#171717] hover:bg-[#F2F2F2] transition-colors"
      >
        <span className="flex items-center gap-2 font-medium">
          <Brain className="w-3.5 h-3.5 text-[#007A4D]" />
          <span>{t.thinkingTrace}</span>
          {typeof thinkingMs === 'number' && thinkingMs > 0 && (
            <span className="text-[#737373] font-mono tabular-nums">
              · {(thinkingMs / 1000).toFixed(1)}s
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#737373]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#737373]" />
        )}
      </button>
      {expanded && (
        <div className="px-3.5 pb-3 pt-1 text-xs text-[#525252] whitespace-pre-wrap leading-relaxed border-t border-[#EAEAEA] max-h-64 overflow-y-auto">
          {thinking}
        </div>
      )}
    </div>
  );
};

export const MessageStream: React.FC<MessageStreamProps> = ({
  messages,
  isGenerating,
  onAddToPremiere,
  onExportPremiereBundle,
  onSendImageToVideo,
  lang,
  t,
}) => {
  const renderMediaItem = (item: GeneratedMediaArtifact) => {
    if (item.type === 'image') {
      return (
        <div
          key={item.id}
          className="rounded-2xl border border-[#E8E8E8] bg-white overflow-hidden max-w-lg"
        >
          <img
            src={item.url}
            alt={item.title || 'Generated image'}
            className="w-full h-auto object-contain bg-[#FAFAFA]"
            referrerPolicy="no-referrer"
          />
          <div className="flex items-center justify-between px-3 py-2 border-t border-[#EFEFEF] text-xs">
            <span className="text-[#737373] truncate">{item.modelId}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSendImageToVideo(item.url, item.title)}
                className="flex items-center gap-1 text-[#007A4D] hover:underline font-medium"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'انیمیت ویدیو' : 'Animate'}</span>
              </button>
              <a
                href={item.url}
                download={`${item.id}.png`}
                className="flex items-center gap-1 text-[#0D0D0D] hover:underline font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'دانلود' : 'Download'}</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    if (item.type === 'video') {
      return (
        <div
          key={item.id}
          className="rounded-2xl border border-[#E8E8E8] bg-white overflow-hidden max-w-2xl"
        >
          <video
            src={item.url}
            controls
            playsInline
            className="w-full max-h-[420px] bg-black"
          />
          <div className="flex items-center justify-between px-3.5 py-2.5 border-t border-[#EFEFEF] text-xs">
            <span className="text-[#737373] truncate">{item.modelId}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onAddToPremiere({
                    name: item.title || 'Aras Video Clip',
                    trackType: 'video',
                    mediaUrl: item.url,
                    mimeType: item.mimeType,
                    durationSec: item.durationSec || 10,
                  })
                }
                className="flex items-center gap-1 text-[#007A4D] hover:underline font-medium"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>{t.addToPremiere}</span>
              </button>
              <a
                href={item.url}
                download={`${item.id}.mp4`}
                className="flex items-center gap-1 text-[#0D0D0D] hover:underline font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'دانلود MP4' : 'Download MP4'}</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    // Audio or Music
    return (
      <div
        key={item.id}
        className="rounded-2xl border border-[#E8E8E8] bg-[#FAFAFA] p-3.5 max-w-xl space-y-2.5"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#0D0D0D] truncate">
            {item.title || (item.type === 'music' ? 'Generated Track' : 'Synthesized Voice')}
          </span>
          <span className="text-[#737373]">{item.modelId}</span>
        </div>
        <audio src={item.url} controls className="w-full" />
        <div className="flex items-center justify-between pt-1 text-xs">
          <button
            type="button"
            onClick={() =>
              onAddToPremiere({
                name: item.title || (item.type === 'music' ? 'Music Track' : 'Voiceover'),
                trackType: item.type === 'music' ? 'music' : 'voice',
                mediaUrl: item.url,
                mimeType: item.mimeType,
                durationSec: item.durationSec || 15,
              })
            }
            className="flex items-center gap-1 text-[#007A4D] hover:underline font-medium"
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>{t.addToPremiere}</span>
          </button>
          <a
            href={item.url}
            download={item.id}
            className="flex items-center gap-1 text-[#0D0D0D] hover:underline font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'fa' ? 'دانلود صدا' : 'Download Audio'}</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 py-6 space-y-6">
      {messages.map((msg, idx) => {
        const isLast = idx === messages.length - 1;
        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[82%] rounded-2xl bg-[#F4F4F4] border border-[#EAEAEA] px-4 py-3 text-[15px] text-[#0D0D0D] leading-relaxed">
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.attachments.map((att) =>
                      att.kind === 'image' ? (
                        <img
                          key={att.id}
                          src={att.url}
                          alt={att.name}
                          className="w-28 h-28 rounded-xl object-cover border border-[#E2E2E2]"
                        />
                      ) : (
                        <div
                          key={att.id}
                          className="flex items-center gap-1.5 rounded-lg bg-white border border-[#E2E2E2] px-2.5 py-1 text-xs"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#007A4D]" />
                          <span className="truncate max-w-[160px]">{att.name}</span>
                        </div>
                      ),
                    )}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            </div>
          );
        }

        // Assistant message
        return (
          <div key={msg.id} className="flex items-start gap-3.5">
            <div className="w-8 h-8 rounded-full border border-[#E6E6E6] bg-white flex items-center justify-center shrink-0 mt-0.5">
              <ArasLogo size={18} />
            </div>

            <div className="flex-1 min-w-0">
              {msg.modelId && (
                <div className="flex items-center gap-2 text-[11px] text-[#737373] mb-1.5">
                  <span className="font-medium text-[#171717]">{msg.modelId}</span>
                  {msg.providerLabel && <span>· {msg.providerLabel}</span>}
                </div>
              )}

              {msg.thinking && (
                <ThinkingTraceBlock
                  thinking={msg.thinking}
                  thinkingMs={msg.thinkingMs}
                  t={t}
                />
              )}

              {msg.error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-800 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {msg.error.provider
                        ? `${msg.error.provider} Configuration Required`
                        : 'Request Error'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{msg.error.message}</p>
                  {msg.error.missingEnvVar && (
                    <div className="text-xs font-mono bg-white/80 border border-red-200 rounded-lg px-2.5 py-1.5 inline-block text-red-900">
                      Env Var: {msg.error.missingEnvVar}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {msg.content && (
                    <div className="prose prose-sm max-w-none text-[#0D0D0D] prose-headings:text-[#0D0D0D] prose-p:leading-relaxed prose-pre:bg-[#111315] prose-pre:text-[#E8EAED] prose-pre:rounded-xl prose-code:text-[#007A4D]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  )}

                  {isGenerating && isLast && !msg.content && !msg.thinking && !msg.codeArtifact && (
                    <div className="flex items-center gap-2 text-xs text-[#737373] py-2">
                      <span className="inline-block w-2 h-2 rounded-full bg-[#007A4D] animate-pulse" />
                      <span>
                        {lang === 'fa' ? 'در حال پردازش...' : 'Generating response...'}
                      </span>
                    </div>
                  )}
                </>
              )}

              {/* Media Gallery */}
              {msg.media && msg.media.length > 0 && (
                <div className="mt-3 space-y-3">
                  {msg.media.map(renderMediaItem)}
                </div>
              )}

              {/* Web Search Grounding Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#EFEFEF]">
                  <div className="text-xs font-semibold text-[#0D0D0D] mb-2">
                    {t.sources}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {msg.citations.map((c, i) => (
                      <a
                        key={`${c.url}_${i}`}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-[#F0F0F0] px-2.5 py-1.5 text-xs text-[#171717] transition-colors max-w-[260px]"
                      >
                        <span className="truncate">{c.title || c.url}</span>
                        <ExternalLink className="w-3 h-3 text-[#737373] shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Aras Code & Motion Studio Artifact */}
              {msg.codeArtifact && (
                <div className="mt-4">
                  <ArasCodeStudio
                    artifact={msg.codeArtifact}
                    onAddToPremiere={onAddToPremiere}
                    onExportPremiereBundle={onExportPremiereBundle}
                    lang={lang}
                    t={t}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
