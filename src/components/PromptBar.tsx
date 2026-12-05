import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Brain,
  Check,
  ChevronDown,
  Cpu,
  FileCode2,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Music,
  Paperclip,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Language, ModelEntry, ReasoningEffort, UploadedAttachment, WorkspaceId } from '../types';

export interface PromptOptions {
  aspectRatio: string;
  imageSize: string;
  duration: string;
  resolution: string;
  voiceName: string;
  voiceStyle: string;
  codeMode: 'software' | 'motion';
}

interface PromptBarProps {
  workspace: WorkspaceId;
  models: ModelEntry[];
  selectedModelId: string;
  onSelectModel: (modelId: string, targetWorkspace?: WorkspaceId) => void;
  reasoningEffort: ReasoningEffort;
  onChangeReasoningEffort: (effort: ReasoningEffort) => void;
  prompt: string;
  onChangePrompt: (val: string) => void;
  think: boolean;
  onToggleThink: () => void;
  isGenerating: boolean;
  onSubmit: () => void;
  onStop: () => void;
  attachments: UploadedAttachment[];
  onAddAttachments: (files: UploadedAttachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  options: PromptOptions;
  onChangeOptions: (next: PromptOptions) => void;
  lang: Language;
  t: Translations;
  centered?: boolean;
}

const CHUNK_THRESHOLD_BYTES = 8 * 1024 * 1024; // 8 MB chunks for large videos/archives/Premiere projects
const CHUNK_SIZE_BYTES = 4 * 1024 * 1024;

export const PromptBar: React.FC<PromptBarProps> = ({
  workspace,
  models,
  selectedModelId,
  onSelectModel,
  reasoningEffort,
  onChangeReasoningEffort,
  prompt,
  onChangePrompt,
  think,
  onToggleThink,
  isGenerating,
  onSubmit,
  onStop,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  options,
  onChangeOptions,
  lang,
  t,
  centered = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelPickerRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [modelFilterScope, setModelFilterScope] = useState<'workspace' | 'all'>('workspace');
  const [modelSearch, setModelSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target as Node)) {
        setModelPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentModel = models.find((m) => m.id === selectedModelId);
  const displayedModels = models.filter((m) => {
    const matchesScope =
      modelFilterScope === 'all' ? true : m.workspaces.includes(workspace);
    const q = modelSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.providerLabel.toLowerCase().includes(q);
    return matchesScope && matchesSearch;
  });
  const groupedModels = displayedModels.reduce<Record<string, ModelEntry[]>>((acc, m) => {
    if (!acc[m.providerLabel]) acc[m.providerLabel] = [];
    acc[m.providerLabel].push(m);
    return acc;
  }, {});

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setUploadProgress(0);
    setMicError(null);

    try {
      const files = Array.from(fileList);
      const smallFiles = files.filter((f) => f.size <= CHUNK_THRESHOLD_BYTES);
      const largeFiles = files.filter((f) => f.size > CHUNK_THRESHOLD_BYTES);

      const uploadedResults: UploadedAttachment[] = [];

      if (smallFiles.length > 0) {
        const form = new FormData();
        for (const f of smallFiles) {
          form.append('files', f);
        }
        const res = await fetch('/api/uploads', {
          method: 'POST',
          body: form,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Upload failed');
        }
        const data = await res.json();
        if (Array.isArray(data.attachments)) {
          uploadedResults.push(...data.attachments);
        }
      }

      for (const file of largeFiles) {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);
        const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        for (let idx = 0; idx < totalChunks; idx++) {
          const start = idx * CHUNK_SIZE_BYTES;
          const end = Math.min(file.size, start + CHUNK_SIZE_BYTES);
          const slice = file.slice(start, end);
          const form = new FormData();
          form.append('chunk', slice, file.name);
          form.append('uploadId', uploadId);
          form.append('chunkIndex', String(idx));
          form.append('totalChunks', String(totalChunks));
          form.append('filename', file.name);
          form.append('mimeType', file.type || 'application/octet-stream');

          const res = await fetch('/api/uploads/chunk', {
            method: 'POST',
            body: form,
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || 'Chunk upload failed');
          }
          const data = await res.json();
          setUploadProgress(Math.round(((idx + 1) / totalChunks) * 100));
          if (data.complete && data.attachment) {
            uploadedResults.push(data.attachment);
          }
        }
      }

      if (uploadedResults.length > 0) {
        onAddAttachments(uploadedResults);
      }
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'File upload error');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleRecording = async () => {
    setMicError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append('audio', blob, 'voice-input.webm');
          const res = await fetch('/api/audio/transcribe', {
            method: 'POST',
            body: form,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Transcription failed');
          }
          if (data.text) {
            onChangePrompt(prompt ? `${prompt} ${data.text}` : data.text);
          }
        } catch (err) {
          setMicError(err instanceof Error ? err.message : 'Transcription error');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : 'Microphone access denied or unavailable.',
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && (prompt.trim() || attachments.length > 0)) {
        onSubmit();
      }
    }
  };

  const renderAttachmentIcon = (kind: UploadedAttachment['kind']) => {
    switch (kind) {
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-[#007A4D]" />;
      case 'video':
      case 'premiere':
        return <Film className="w-3.5 h-3.5 text-[#007A4D]" />;
      case 'audio':
        return <Music className="w-3.5 h-3.5 text-[#007A4D]" />;
      case 'code':
        return <FileCode2 className="w-3.5 h-3.5 text-[#007A4D]" />;
      default:
        return <Paperclip className="w-3.5 h-3.5 text-[#525252]" />;
    }
  };

  const showThinkToggle = workspace === 'chat' || workspace === 'search' || workspace === 'code';

  return (
    <div className={`w-full ${centered ? 'max-w-[760px]' : 'max-w-[840px]'} mx-auto relative`}>
      {/* Prompt Settings Popover */}
      {settingsOpen && (
        <div className="mb-2.5 rounded-2xl bg-white border border-[#E5E5E5] shadow-lg p-3.5 text-xs text-[#171717]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-semibold text-[#0D0D0D]">{t.promptSettings}</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-1 rounded hover:bg-[#F5F5F5]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {(workspace === 'image' || workspace === 'video') && (
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">
                  {lang === 'fa' ? 'نسبت تصویر' : 'Aspect Ratio'}
                </label>
                <select
                  value={options.aspectRatio}
                  onChange={(e) =>
                    onChangeOptions({ ...options, aspectRatio: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="1:1">1:1</option>
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="4:3">4:3</option>
                  <option value="3:4">3:4</option>
                </select>
              </div>
            )}

            {workspace === 'image' && (
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">
                  {lang === 'fa' ? 'کیفیت' : 'Resolution'}
                </label>
                <select
                  value={options.imageSize}
                  onChange={(e) =>
                    onChangeOptions({ ...options, imageSize: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K (Max)</option>
                </select>
              </div>
            )}

            {workspace === 'video' && (
              <>
                <div>
                  <label className="block text-[11px] text-[#737373] mb-1">
                    {lang === 'fa' ? 'مدت زمان' : 'Duration'}
                  </label>
                  <select
                    value={options.duration}
                    onChange={(e) =>
                      onChangeOptions({ ...options, duration: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="5s">5s</option>
                    <option value="10s">10s</option>
                    <option value="15s">15s (Max)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#737373] mb-1">
                    {lang === 'fa' ? 'رزولوشن' : 'Resolution'}
                  </label>
                  <select
                    value={options.resolution}
                    onChange={(e) =>
                      onChangeOptions({ ...options, resolution: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="4k">4K</option>
                  </select>
                </div>
              </>
            )}

            {workspace === 'voice' && (
              <>
                <div>
                  <label className="block text-[11px] text-[#737373] mb-1">
                    {lang === 'fa' ? 'انتخاب صدا' : 'Voice Persona'}
                  </label>
                  <select
                    value={options.voiceName}
                    onChange={(e) =>
                      onChangeOptions({ ...options, voiceName: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="Kore">Kore</option>
                    <option value="Puck">Puck</option>
                    <option value="Charon">Charon</option>
                    <option value="Fenrir">Fenrir</option>
                    <option value="Zephyr">Zephyr</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-[#737373] mb-1">
                    {lang === 'fa' ? 'سبک بیان' : 'Delivery Style'}
                  </label>
                  <input
                    type="text"
                    value={options.voiceStyle}
                    onChange={(e) =>
                      onChangeOptions({ ...options, voiceStyle: e.target.value })
                    }
                    placeholder="e.g., Warm documentary narrator"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </>
            )}

            {workspace === 'code' && (
              <div className="col-span-2 sm:col-span-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeOptions({ ...options, codeMode: 'software' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    options.codeMode === 'software'
                      ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                      : 'bg-white text-[#525252] border-[#E5E5E5] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {t.softwareMode}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOptions({ ...options, codeMode: 'motion' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    options.codeMode === 'motion'
                      ? 'bg-[#007A4D] text-white border-[#007A4D]'
                      : 'bg-white text-[#525252] border-[#E5E5E5] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {t.motionMode}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Select Model + Unlimited Effort Popover */}
      {modelPickerOpen && (
        <div
          ref={modelPickerRef}
          className="mb-2.5 rounded-2xl bg-white border border-[#E5E5E5] shadow-xl p-3.5 text-xs text-[#171717]"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFEFEF]">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#007A4D]" />
              <span className="font-semibold text-[#0D0D0D]">{t.selectModel}</span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#007A4D]/10 text-[#007A4D]">
                {t.unlimited}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setModelPickerOpen(false)}
              className="p-1 rounded hover:bg-[#F5F5F5]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reasoning Effort Selector */}
          <div className="py-2.5 border-b border-[#EFEFEF]">
            <div className="text-[11px] font-medium text-[#737373] mb-1.5">
              {t.effortLabel}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['low', 'medium', 'high', 'xhigh'] as ReasoningEffort[]).map((lvl) => {
                const active = reasoningEffort === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeReasoningEffort(lvl)}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-[#007A4D] text-white border-[#007A4D]'
                        : 'bg-[#FAFAFA] text-[#171717] border-[#E5E5E5] hover:bg-[#F0F0F0]'
                    }`}
                  >
                    {t.effortLevels[lvl]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope Tabs + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 pb-2">
            <div className="flex items-center gap-1 bg-[#F5F5F5] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setModelFilterScope('workspace')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  modelFilterScope === 'workspace'
                    ? 'bg-white text-[#0D0D0D] shadow-sm'
                    : 'text-[#666666] hover:text-[#0D0D0D]'
                }`}
              >
                {t.workspaceModelsTab}
              </button>
              <button
                type="button"
                onClick={() => setModelFilterScope('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  modelFilterScope === 'all'
                    ? 'bg-white text-[#0D0D0D] shadow-sm'
                    : 'text-[#666666] hover:text-[#0D0D0D]'
                }`}
              >
                {t.allModelsTab} ({models.length})
              </button>
            </div>

            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#8E8E8E] absolute top-1/2 -translate-y-1/2 start-2.5" />
              <input
                type="text"
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder={t.searchModelsPlaceholder}
                className="w-full rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] ps-8 pe-2.5 py-1 text-[11px] text-[#0D0D0D] focus:outline-none focus:border-[#007A4D]"
              />
            </div>
          </div>

          {/* Models List */}
          <div className="max-h-[250px] overflow-y-auto space-y-2 pe-1">
            {Object.entries(groupedModels).map(([providerLabel, list]) => (
              <div key={providerLabel}>
                <div className="px-2 py-1 text-[10.5px] font-semibold text-[#737373]">
                  {providerLabel}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {list.map((m) => {
                    const active = m.id === selectedModelId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const targetWs = m.workspaces.includes(workspace)
                            ? workspace
                            : m.workspaces[0];
                          onSelectModel(m.id, targetWs);
                          setModelPickerOpen(false);
                        }}
                        className={`flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-start border transition-colors ${
                          active
                            ? 'bg-[#007A4D]/6 border-[#007A4D]/40 text-[#0D0D0D]'
                            : 'bg-white border-transparent hover:bg-[#F7F7F7] text-[#171717]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium truncate">{m.name}</span>
                            {m.isNew && (
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-[#007A4D]/12 text-[#007A4D] shrink-0">
                                {t.newBadge}
                              </span>
                            )}
                          </div>
                          {m.description && (
                            <div className="text-[10.5px] text-[#737373] line-clamp-1 mt-0.5">
                              {m.description}
                            </div>
                          )}
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-[#007A4D] shrink-0 mt-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error feedback (mic / upload) */}
      {micError && (
        <div className="mb-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center justify-between">
          <span>{micError}</span>
          <button type="button" onClick={() => setMicError(null)} className="p-0.5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Pill/Rounded Prompt Container */}
      <div className="rounded-[26px] bg-white border border-[#E2E2E2] shadow-[0_4px_24px_rgba(0,0,0,0.06)] px-4 pt-3 pb-2.5 focus-within:border-[#C8C8C8] transition-colors">
        {/* Attached Files Strip */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-xl bg-[#F7F7F7] border border-[#E6E6E6] px-2.5 py-1.5 text-xs text-[#171717] max-w-[220px]"
              >
                {att.kind === 'image' ? (
                  <img
                    src={att.url}
                    alt={att.name}
                    className="w-5 h-5 rounded object-cover shrink-0"
                  />
                ) : (
                  renderAttachmentIcon(att.kind)
                )}
                <span className="truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="text-[#737373] hover:text-[#0D0D0D] shrink-0"
                  aria-label="Remove attachment"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={centered ? 2 : 1}
          value={prompt}
          onChange={(e) => {
            onChangePrompt(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
          }}
          onKeyDown={handleKeyDown}
          placeholder={t.workspaces[workspace].placeholder}
          className="w-full resize-none bg-transparent text-[15px] text-[#0D0D0D] placeholder-[#8E8E8E] focus:outline-none leading-relaxed max-h-[180px]"
        />

        {/* Bottom Action Row */}
        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* + Unlimited File Upload */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#525252] hover:bg-[#F4F4F4] hover:text-[#0D0D0D] transition-colors"
              title={t.attachFiles}
              aria-label={t.attachFiles}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#007A4D]" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </button>

            {uploading && uploadProgress > 0 && (
              <span className="text-[11px] font-mono text-[#007A4D] tabular-nums">
                {uploadProgress}%
              </span>
            )}

            {/* Prompt Settings */}
            {(workspace === 'image' ||
              workspace === 'video' ||
              workspace === 'voice' ||
              workspace === 'code') && (
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  settingsOpen
                    ? 'bg-[#ECECEC] text-[#0D0D0D]'
                    : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#ECECEC] hover:text-[#0D0D0D]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {workspace === 'code'
                    ? options.codeMode === 'motion'
                      ? t.motionMode
                      : t.softwareMode
                    : t.promptSettings}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Select Model + Effort Button next to Deep Think */}
            <button
              type="button"
              onClick={() => setModelPickerOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                modelPickerOpen
                  ? 'bg-[#ECECEC] text-[#0D0D0D] border border-[#D4D4D4]'
                  : 'bg-[#F5F5F5] text-[#171717] hover:bg-[#ECECEC] border border-transparent'
              }`}
              title={`${t.selectModel}: ${currentModel?.name || selectedModelId}`}
            >
              <Cpu className="w-3.5 h-3.5 text-[#007A4D]" />
              <span>{t.selectModel}</span>
              <span className="hidden sm:inline text-[#737373] font-normal truncate max-w-[115px]">
                · {currentModel?.name || selectedModelId}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#007A4D]/12 text-[#007A4D] uppercase">
                {reasoningEffort}
              </span>
              <ChevronDown className="w-3 h-3 text-[#737373]" />
            </button>

            {/* Think Toggle */}
            {showThinkToggle && (
              <button
                type="button"
                onClick={onToggleThink}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  think
                    ? 'bg-[#007A4D]/12 text-[#007A4D] border border-[#007A4D]/30'
                    : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#ECECEC] hover:text-[#0D0D0D] border border-transparent'
                }`}
              >
                <Brain className="w-3.5 h-3.5" />
                <span>{t.deepThink}</span>
              </button>
            )}

            {/* Mic Transcription */}
            <button
              type="button"
              onClick={toggleRecording}
              disabled={transcribing}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                recording
                  ? 'bg-red-600 text-white'
                  : 'text-[#525252] hover:bg-[#F4F4F4] hover:text-[#0D0D0D]'
              }`}
              title={recording ? t.stopRecording : t.recordVoice}
              aria-label={recording ? t.stopRecording : t.recordVoice}
            >
              {transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#007A4D]" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            {/* Circular Jade Green Send / Stop Button */}
            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                className="w-9 h-9 rounded-full bg-[#007A4D] hover:bg-[#006640] text-white flex items-center justify-center transition-colors shrink-0"
                title={t.stop}
                aria-label={t.stop}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSubmit}
                disabled={!prompt.trim() && attachments.length === 0}
                className="w-9 h-9 rounded-full bg-[#007A4D] hover:bg-[#006640] disabled:bg-[#007A4D]/40 text-white flex items-center justify-center transition-colors shrink-0"
                title={t.send}
                aria-label={t.send}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
