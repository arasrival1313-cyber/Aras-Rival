export type Language = 'en' | 'fa';

export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh';

export type WorkspaceId =
  | 'chat'
  | 'image'
  | 'video'
  | 'voice'
  | 'music'
  | 'search'
  | 'code';

export type ProviderId =
  | 'google'
  | 'openai'
  | 'anthropic'
  | 'xai'
  | 'deepseek'
  | 'perplexity'
  | 'elevenlabs'
  | 'cartesia'
  | 'bytedance'
  | 'kling'
  | 'runway'
  | 'bfl'
  | 'ideogram'
  | 'midjourney'
  | 'suno'
  | 'udio'
  | 'stability';

export interface ModelEntry {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  workspaces: WorkspaceId[];
  supportsThinking?: boolean;
  supportsWebSearch?: boolean;
  supportsVision?: boolean;
  supportsAudioIn?: boolean;
  isNew?: boolean;
  isLatestAlias?: boolean;
  maxContext?: string;
  description?: string;
  descriptionFa?: string;
  addedAt: string;
}

export interface SyncProviderStatus {
  provider: ProviderId;
  label: string;
  envVar: string;
  configured: boolean;
  status: 'updated' | 'skipped_no_key' | 'error';
  discoveredCount: number;
  addedCount: number;
  message?: string;
}

export interface ModelsRegistryState {
  version: number;
  lastSyncAt: string | null;
  nextSyncAt: string | null;
  syncDurationMs: number;
  models: ModelEntry[];
  providerStatuses: SyncProviderStatus[];
}

export interface UploadedAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  kind: 'image' | 'video' | 'audio' | 'document' | 'code' | 'premiere' | 'archive' | 'other';
  uploadProgress?: number;
  extractedText?: string;
}

export interface GroundingCitation {
  title: string;
  url: string;
  snippet?: string;
}

export interface GeneratedMediaArtifact {
  id: string;
  type: 'image' | 'video' | 'audio' | 'music';
  url: string;
  mimeType: string;
  title?: string;
  lyrics?: string;
  durationSec?: number;
  width?: number;
  height?: number;
  modelId: string;
}

export interface CodeProjectFile {
  path: string;
  language: string;
  content: string;
}

export interface EssentialGraphicParam {
  key: string;
  label: string;
  labelFa?: string;
  type: 'color' | 'text' | 'number' | 'select';
  value: string | number;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
}

export interface ArasCodeArtifact {
  mode: 'software' | 'motion';
  projectTitle: string;
  summary: string;
  framework: string;
  files: CodeProjectFile[];
  entryHtml?: string;
  motionEngine?: 'canvas2d' | 'svg' | 'gsap' | 'threejs' | 'lottie';
  motionScript?: string;
  jsxScript?: string;
  lottieJson?: Record<string, unknown>;
  durationSec?: number;
  fps?: number;
  width?: number;
  height?: number;
  essentialParams?: EssentialGraphicParam[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  thinkingMs?: number;
  modelId?: string;
  providerLabel?: string;
  attachments?: UploadedAttachment[];
  media?: GeneratedMediaArtifact[];
  citations?: GroundingCitation[];
  codeArtifact?: ArasCodeArtifact;
  error?: {
    message: string;
    missingEnvVar?: string;
    provider?: string;
  };
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  workspace: WorkspaceId;
  modelId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface PremiereClipItem {
  id: string;
  name: string;
  trackType: 'video' | 'graphics' | 'voice' | 'music';
  mediaUrl: string;
  mimeType: string;
  durationSec: number;
  startSec: number;
}
