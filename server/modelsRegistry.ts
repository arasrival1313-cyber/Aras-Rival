import fs from 'fs';
import path from 'path';
import type { ModelEntry, ModelsRegistryState, ProviderId, SyncProviderStatus, WorkspaceId } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const REGISTRY_FILE = path.join(DATA_DIR, 'models_registry.json');
const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

const INITIAL_MODELS: ModelEntry[] = [
  // 1. Chat & Deep Thinking + 6. Search + 7. Aras Code
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    supportsVision: true,
    supportsAudioIn: true,
    isNew: true,
    isLatestAlias: true,
    maxContext: '2M',
    description: 'Flagship multimodal reasoning, search grounding, and Aras Code engineering',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    supportsVision: true,
    supportsAudioIn: true,
    isNew: true,
    maxContext: '1M',
    description: 'Ultra-fast frontier reasoning and real-time code synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-4-argon',
    name: 'Gemini 4 Argon',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    supportsVision: true,
    maxContext: '1M',
    description: 'Balanced efficiency with structured deep thinking',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    supportsVision: true,
    isNew: true,
    maxContext: '2M',
    description: 'Maximum depth reasoning for architecture, math, and root-cause debugging',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gpt-6.2-astra',
    name: 'GPT-6.2 Astra',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    maxContext: '1M',
    description: 'OpenAI flagship reasoning, web search, and full-stack software synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    supportsVision: true,
    maxContext: '512K',
    description: 'High-speed interactive coding and conversational model',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    maxContext: '1M',
    description: 'Anthropic flagship for deep architecture, ExtendScript JSX, and motion engineering',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    supportsVision: true,
    isNew: true,
    maxContext: '1M',
    description: 'Fast, precise engineering and web-grounded research model',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'claude-fable-5-1',
    name: 'Claude Fable 5.1',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    workspaces: ['chat'],
    supportsThinking: true,
    maxContext: '512K',
    description: 'Creative prose, narrative scripts, and bilingual editorial refinement',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'grok-4.7',
    name: 'Grok 4.7',
    provider: 'xai',
    providerLabel: 'xAI',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    maxContext: '2M',
    description: 'Real-time live web & social synthesis with sharp reasoning',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'grok-4.20-beta-reasoning',
    name: 'Grok 4.20 Beta Reasoning',
    provider: 'xai',
    providerLabel: 'xAI',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    isNew: true,
    maxContext: '2M',
    description: 'Extended chain-of-thought reasoning engine from xAI',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'deepseek-flash',
    name: 'DeepSeek V4.1 Flash',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    workspaces: ['chat', 'search', 'code'],
    supportsThinking: true,
    supportsWebSearch: true,
    isNew: true,
    isLatestAlias: true,
    maxContext: '256K',
    description: 'DeepSeek V4.1 Flash with native thinking mode and deepseek_web_search',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'deepseek-v4-pro',
    name: 'DeepSeek V4 Pro',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    workspaces: ['chat', 'code'],
    supportsThinking: true,
    maxContext: '256K',
    description: 'Heavyweight DeepSeek coding and formal reasoning model',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'sonar-pro',
    name: 'Perplexity Sonar Pro',
    provider: 'perplexity',
    providerLabel: 'Perplexity',
    workspaces: ['search'],
    supportsWebSearch: true,
    isLatestAlias: true,
    maxContext: '200K',
    description: 'Real-time cited web intelligence and multi-hop research',
    addedAt: '2026-11-28T00:00:00.000Z',
  },

  // 2. Image Studio
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['image'],
    supportsVision: true,
    supportsWebSearch: true,
    isNew: true,
    isLatestAlias: true,
    description: '4K photorealistic generation, image editing, and Google Image Search grounding',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['image'],
    supportsVision: true,
    supportsWebSearch: true,
    description: 'Studio-grade 4K typography, brand identity, and multi-subject compositions',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gpt-image-2.5-sunburst',
    name: 'GPT-Image 2.5 Sunburst',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['image'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: 'High-fidelity image generation and semantic multi-turn editing',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gpt-image-2.5-flare',
    name: 'GPT-Image 2.5 Flare',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['image'],
    supportsVision: true,
    description: 'Fast artistic concept renders and rapid visual iteration',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'flux-pro-1.1-ultra',
    name: 'Flux Pro 1.1 Ultra',
    provider: 'bfl',
    providerLabel: 'Black Forest Labs',
    workspaces: ['image'],
    isLatestAlias: true,
    description: 'Raw photorealism up to 4MP with natural lighting fidelity',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'ideogram-v3',
    name: 'Ideogram v3',
    provider: 'ideogram',
    providerLabel: 'Ideogram',
    workspaces: ['image'],
    isNew: true,
    description: 'Precision graphic design, posters, and embedded typography',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'midjourney-v7',
    name: 'Midjourney v7',
    provider: 'midjourney',
    providerLabel: 'Midjourney',
    workspaces: ['image'],
    isNew: true,
    description: 'Editorial art direction and cinematic visual storytelling',
    addedAt: '2026-11-28T00:00:00.000Z',
  },

  // 3. Video Studio
  {
    id: 'veo-3.1',
    name: 'Veo 3.1 / Gemini Omni',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['video'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: '4K cinematic video generation, image-to-video, and video extension',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'seedance-2.5',
    name: 'Seedance 2.5',
    provider: 'bytedance',
    providerLabel: 'ByteDance Seedance',
    workspaces: ['video'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: 'Fluid physics, multi-shot camera choreography, and 1080p motion',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'seedance-2.0',
    name: 'Seedance 2.0',
    provider: 'bytedance',
    providerLabel: 'ByteDance Seedance',
    workspaces: ['video'],
    supportsVision: true,
    description: 'Fast high-coherence narrative video synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'kling-3.0',
    name: 'Kling 3.0 Pro',
    provider: 'kling',
    providerLabel: 'Kling AI',
    workspaces: ['video'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: 'Photorealistic character motion and cinematic lighting',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'sora-2',
    name: 'Sora 2',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['video'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: 'World-consistent video synthesis with synchronized audio',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'grok-imagine-video-1.5-preview',
    name: 'Grok Imagine Video 1.5',
    provider: 'xai',
    providerLabel: 'xAI',
    workspaces: ['video'],
    supportsVision: true,
    isNew: true,
    description: 'Expressive generative video from xAI',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gen4_turbo',
    name: 'Runway Gen-4 Turbo',
    provider: 'runway',
    providerLabel: 'Runway',
    workspaces: ['video'],
    supportsVision: true,
    isLatestAlias: true,
    description: 'Director-grade camera control and image-to-video generation',
    addedAt: '2026-11-28T00:00:00.000Z',
  },

  // 4. Voice & Audio Studio
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['voice'],
    supportsAudioIn: true,
    isNew: true,
    isLatestAlias: true,
    description: 'Voice design, multi-speaker screenplay dialogue, and natural vocal bursts',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash Lite TTS',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['voice'],
    description: 'Low-latency multilingual narration and dubbing',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gemini-3.5-transcribe',
    name: 'Gemini 3.5 Transcribe',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['voice'],
    supportsAudioIn: true,
    description: 'High-accuracy multilingual speech-to-text transcription',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'grok-voice-2.0',
    name: 'Grok Voice 2.0',
    provider: 'xai',
    providerLabel: 'xAI',
    workspaces: ['voice'],
    isNew: true,
    isLatestAlias: true,
    description: 'Expressive real-time conversational voice synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'gpt-4o-mini-tts',
    name: 'OpenAI Realtime / TTS',
    provider: 'openai',
    providerLabel: 'OpenAI',
    workspaces: ['voice'],
    isLatestAlias: true,
    description: 'Steerable expressive speech synthesis and Whisper transcription',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'eleven_v3',
    name: 'ElevenLabs Multilingual v3',
    provider: 'elevenlabs',
    providerLabel: 'ElevenLabs',
    workspaces: ['voice'],
    isNew: true,
    isLatestAlias: true,
    description: 'Emotional studio voice acting across 30+ languages including Persian',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'sonic-2',
    name: 'Cartesia Sonic 2',
    provider: 'cartesia',
    providerLabel: 'Cartesia',
    workspaces: ['voice'],
    isLatestAlias: true,
    description: 'Ultra-low-latency streaming voice synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },

  // 5. Music Studio
  {
    id: 'lyria-3.5',
    name: 'Google Lyria 3.5',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['music'],
    supportsVision: true,
    isNew: true,
    isLatestAlias: true,
    description: 'Full-length stereo music and lyric synthesis with image inspiration',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'lyria-realtime',
    name: 'Google Lyria Realtime',
    provider: 'google',
    providerLabel: 'Google',
    workspaces: ['music'],
    isNew: true,
    description: '30-second high-speed studio clips and cinematic stems',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'suno-v4.5',
    name: 'Suno v4.5',
    provider: 'suno',
    providerLabel: 'Suno',
    workspaces: ['music'],
    isNew: true,
    isLatestAlias: true,
    description: 'Full vocal songs with custom lyrics and arrangement',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'udio-v2',
    name: 'Udio v2',
    provider: 'udio',
    providerLabel: 'Udio',
    workspaces: ['music'],
    isLatestAlias: true,
    description: 'High-fidelity multi-genre studio tracks',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'elevenlabs-music',
    name: 'ElevenLabs Music',
    provider: 'elevenlabs',
    providerLabel: 'ElevenLabs',
    workspaces: ['music'],
    isNew: true,
    description: 'Royalty-free soundtracks and vocal-sync scores',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'stable-audio-2.0',
    name: 'Stable Audio 2.0',
    provider: 'stability',
    providerLabel: 'Stability AI',
    workspaces: ['music'],
    description: 'Ambient sound design, stems, and SFX synthesis',
    addedAt: '2026-11-28T00:00:00.000Z',
  },
];

function buildInitialState(): ModelsRegistryState {
  const now = new Date();
  const next = new Date(now.getTime() + SYNC_INTERVAL_MS);
  return {
    version: 1,
    lastSyncAt: null,
    nextSyncAt: next.toISOString(),
    syncDurationMs: 0,
    models: INITIAL_MODELS,
    providerStatuses: buildProviderStatusesFromEnv(),
  };
}

export function buildProviderStatusesFromEnv(): SyncProviderStatus[] {
  const specs: Array<{ provider: ProviderId; label: string; envVar: string }> = [
    { provider: 'google', label: 'Google Gemini / Veo / Lyria', envVar: 'GEMINI_API_KEY' },
    { provider: 'openai', label: 'OpenAI GPT / Sora / Image', envVar: 'OPENAI_API_KEY' },
    { provider: 'anthropic', label: 'Anthropic Claude', envVar: 'ANTHROPIC_API_KEY' },
    { provider: 'xai', label: 'xAI Grok', envVar: 'XAI_API_KEY' },
    { provider: 'deepseek', label: 'DeepSeek', envVar: 'DEEPSEEK_API_KEY' },
    { provider: 'perplexity', label: 'Perplexity Sonar', envVar: 'PERPLEXITY_API_KEY' },
    { provider: 'elevenlabs', label: 'ElevenLabs Voice & Music', envVar: 'ELEVENLABS_API_KEY' },
    { provider: 'cartesia', label: 'Cartesia Sonic', envVar: 'CARTESIA_API_KEY' },
    { provider: 'bytedance', label: 'ByteDance Seedance', envVar: 'BYTEDANCE_SEEDANCE_API_KEY' },
    { provider: 'kling', label: 'Kling AI', envVar: 'KLING_API_KEY' },
    { provider: 'runway', label: 'Runway Gen', envVar: 'RUNWAY_API_KEY' },
    { provider: 'bfl', label: 'Flux Pro (FAL / BFL)', envVar: 'FAL_KEY' },
    { provider: 'ideogram', label: 'Ideogram', envVar: 'IDEOGRAM_API_KEY' },
    { provider: 'midjourney', label: 'Midjourney', envVar: 'MIDJOURNEY_API_KEY' },
    { provider: 'suno', label: 'Suno', envVar: 'SUNO_API_KEY' },
    { provider: 'udio', label: 'Udio', envVar: 'UDIO_API_KEY' },
    { provider: 'stability', label: 'Stability Audio', envVar: 'STABILITY_API_KEY' },
  ];

  return specs.map((s) => {
    const val = process.env[s.envVar];
    const configured = Boolean(val && val.trim() && !val.startsWith('MY_'));
    return {
      provider: s.provider,
      label: s.label,
      envVar: s.envVar,
      configured,
      status: configured ? 'updated' : 'skipped_no_key',
      discoveredCount: 0,
      addedCount: 0,
    };
  });
}

let cachedRegistry: ModelsRegistryState | null = null;

export function getModelsRegistry(): ModelsRegistryState {
  ensureDataDir();
  if (!cachedRegistry) {
    if (fs.existsSync(REGISTRY_FILE)) {
      try {
        const raw = fs.readFileSync(REGISTRY_FILE, 'utf8');
        cachedRegistry = JSON.parse(raw) as ModelsRegistryState;
      } catch {
        cachedRegistry = buildInitialState();
        saveRegistry(cachedRegistry);
      }
    } else {
      cachedRegistry = buildInitialState();
      saveRegistry(cachedRegistry);
    }
  }
  // Refresh configured flags dynamically in case Secrets changed
  const envStatuses = buildProviderStatusesFromEnv();
  const statusMap = new Map(cachedRegistry.providerStatuses.map((s) => [s.provider, s]));
  cachedRegistry.providerStatuses = envStatuses.map((es) => {
    const prev = statusMap.get(es.provider);
    return {
      ...es,
      status: es.configured ? (prev?.status === 'error' ? 'error' : 'updated') : 'skipped_no_key',
      discoveredCount: prev?.discoveredCount ?? 0,
      addedCount: prev?.addedCount ?? 0,
      message: prev?.message,
    };
  });
  return cachedRegistry;
}

function saveRegistry(state: ModelsRegistryState) {
  ensureDataDir();
  cachedRegistry = state;
  fs.writeFileSync(REGISTRY_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function classifyDiscoveredModel(provider: ProviderId, modelId: string): WorkspaceId[] {
  const lower = modelId.toLowerCase();
  if (lower.includes('image') || lower.includes('dall-e') || lower.includes('banana') || lower.includes('flux')) {
    return ['image'];
  }
  if (lower.includes('sora') || lower.includes('veo') || lower.includes('omni') || lower.includes('video') || lower.includes('seedance') || lower.includes('kling')) {
    return ['video'];
  }
  if (lower.includes('tts') || lower.includes('voice') || lower.includes('transcribe') || lower.includes('whisper') || lower.includes('realtime') || lower.includes('eleven_')) {
    return ['voice'];
  }
  if (lower.includes('lyria') || lower.includes('music') || lower.includes('audio-2')) {
    return ['music'];
  }
  if (lower.includes('sonar')) {
    return ['search'];
  }
  if (provider === 'google' || provider === 'openai' || provider === 'anthropic' || provider === 'xai' || provider === 'deepseek') {
    if (lower.includes('embed') || lower.includes('moderation') || lower.includes('babbage') || lower.includes('davinci')) {
      return [];
    }
    return ['chat', 'code', 'search'];
  }
  return ['chat'];
}

async function fetchJsonWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

interface ProviderSyncResult {
  provider: ProviderId;
  discoveredIds: string[];
  error?: string;
}

async function queryProviderModels(provider: ProviderId): Promise<ProviderSyncResult> {
  try {
    if (provider === 'google') {
      const key = process.env.GEMINI_API_KEY;
      if (!key || key.startsWith('MY_')) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`,
        { 'User-Agent': 'aistudio-build' },
      );
      const ids = Array.isArray(data?.models)
        ? data.models
            .map((m: { name?: string }) => (m.name || '').replace(/^models\//, ''))
            .filter((id: string) =>
              /^(gemini-4|gemini-3\.|gemini-nano|lyria|veo|genie)/.test(id)
            )
        : [];
      return { provider, discoveredIds: ids };
    }

    if (provider === 'openai') {
      const key = process.env.OPENAI_API_KEY;
      if (!key) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout('https://api.openai.com/v1/models', {
        Authorization: `Bearer ${key}`,
      });
      const ids = Array.isArray(data?.data)
        ? data.data
            .map((m: { id: string }) => m.id)
            .filter((id: string) => /^(gpt-4o|gpt-5|gpt-6|o3|o4|sora|gpt-image)/.test(id))
        : [];
      return { provider, discoveredIds: ids };
    }

    if (provider === 'anthropic') {
      const key = process.env.ANTHROPIC_API_KEY;
      if (!key) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout('https://api.anthropic.com/v1/models', {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      });
      const ids = Array.isArray(data?.data)
        ? data.data.map((m: { id: string }) => m.id)
        : [];
      return { provider, discoveredIds: ids };
    }

    if (provider === 'xai') {
      const key = process.env.XAI_API_KEY;
      if (!key) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout('https://api.x.ai/v1/models', {
        Authorization: `Bearer ${key}`,
      });
      const ids = Array.isArray(data?.data)
        ? data.data.map((m: { id: string }) => m.id)
        : [];
      return { provider, discoveredIds: ids };
    }

    if (provider === 'deepseek') {
      const key = process.env.DEEPSEEK_API_KEY;
      if (!key) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout('https://api.deepseek.com/models', {
        Authorization: `Bearer ${key}`,
      });
      const ids = Array.isArray(data?.data)
        ? data.data.map((m: { id: string }) => m.id)
        : [];
      return { provider, discoveredIds: ids };
    }

    if (provider === 'elevenlabs') {
      const key = process.env.ELEVENLABS_API_KEY;
      if (!key) return { provider, discoveredIds: [] };
      const data = await fetchJsonWithTimeout('https://api.elevenlabs.io/v1/models', {
        'xi-api-key': key,
      });
      const ids = Array.isArray(data)
        ? data.map((m: { model_id: string }) => m.model_id).filter(Boolean)
        : [];
      return { provider, discoveredIds: ids };
    }

    return { provider, discoveredIds: [] };
  } catch (err) {
    return {
      provider,
      discoveredIds: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

let syncInProgress = false;

export async function syncModelsRegistry(): Promise<ModelsRegistryState> {
  if (syncInProgress) {
    return getModelsRegistry();
  }
  syncInProgress = true;
  const startedAt = Date.now();
  try {
    const current = getModelsRegistry();
    const existingIds = new Set(current.models.map((m) => m.id));
    const nowIso = new Date().toISOString();

    const queryableProviders: ProviderId[] = [
      'google',
      'openai',
      'anthropic',
      'xai',
      'deepseek',
      'elevenlabs',
    ];

    const results = await Promise.allSettled(
      queryableProviders.map((p) => queryProviderModels(p)),
    );

    const providerLabelMap: Record<ProviderId, string> = {
      google: 'Google',
      openai: 'OpenAI',
      anthropic: 'Anthropic',
      xai: 'xAI',
      deepseek: 'DeepSeek',
      perplexity: 'Perplexity',
      elevenlabs: 'ElevenLabs',
      cartesia: 'Cartesia',
      bytedance: 'ByteDance Seedance',
      kling: 'Kling AI',
      runway: 'Runway',
      bfl: 'Black Forest Labs',
      ideogram: 'Ideogram',
      midjourney: 'Midjourney',
      suno: 'Suno',
      udio: 'Udio',
      stability: 'Stability AI',
    };

    const newlyAdded: ModelEntry[] = [];
    const syncMap = new Map<ProviderId, ProviderSyncResult>();

    for (const r of results) {
      if (r.status === 'fulfilled') {
        const res = r.value;
        syncMap.set(res.provider, res);
        for (const id of res.discoveredIds) {
          if (!existingIds.has(id)) {
            const workspaces = classifyDiscoveredModel(res.provider, id);
            if (workspaces.length > 0) {
              existingIds.add(id);
              newlyAdded.push({
                id,
                name: id,
                provider: res.provider,
                providerLabel: providerLabelMap[res.provider],
                workspaces,
                supportsThinking: /reason|think|neon|carbon|opus|sonnet|grok-4|o3|o4/i.test(id),
                supportsWebSearch: workspaces.includes('search'),
                supportsVision: /vision|gemini|gpt-4o|gpt-5|gpt-6|claude/i.test(id),
                isNew: true,
                isLatestAlias: true,
                description: `Auto-discovered ${providerLabelMap[res.provider]} model`,
                addedAt: nowIso,
              });
            }
          }
        }
      }
    }

    const updatedStatuses = buildProviderStatusesFromEnv().map((status) => {
      const syncRes = syncMap.get(status.provider);
      if (!status.configured) {
        return status;
      }
      if (syncRes?.error) {
        return {
          ...status,
          status: 'error' as const,
          message: syncRes.error,
        };
      }
      const addedCount = newlyAdded.filter((m) => m.provider === status.provider).length;
      return {
        ...status,
        status: 'updated' as const,
        discoveredCount: syncRes?.discoveredIds.length ?? 0,
        addedCount,
      };
    });

    const durationMs = Date.now() - startedAt;
    const nextSync = new Date(Date.now() + SYNC_INTERVAL_MS).toISOString();

    const nextState: ModelsRegistryState = {
      version: current.version + 1,
      lastSyncAt: nowIso,
      nextSyncAt: nextSync,
      syncDurationMs: durationMs,
      models: [...newlyAdded, ...current.models],
      providerStatuses: updatedStatuses,
    };

    saveRegistry(nextState);
    console.log(
      `[Aras Registry] Sync completed in ${durationMs}ms. Discovered ${newlyAdded.length} new models.`,
    );
    return nextState;
  } finally {
    syncInProgress = false;
  }
}

let schedulerStarted = false;

export function startModelRegistryScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // Run initial fast sync asynchronously shortly after boot without blocking startup
  setTimeout(() => {
    syncModelsRegistry().catch((err) =>
      console.error('[Aras Registry] Initial background sync error:', err),
    );
  }, 1500);
  // Schedule every 24 hours
  setInterval(() => {
    syncModelsRegistry().catch((err) =>
      console.error('[Aras Registry] 24h scheduled sync error:', err),
    );
  }, SYNC_INTERVAL_MS);
}
