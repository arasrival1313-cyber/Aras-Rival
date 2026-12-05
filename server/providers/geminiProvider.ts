import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import fs from 'fs';
import { resolveSafeUploadPath, saveGeneratedAsset } from '../uploads.ts';
import type {
  ArasCodeArtifact,
  GeneratedMediaArtifact,
  GroundingCitation,
  ReasoningEffort,
  UploadedAttachment,
} from '../types.ts';

export class ProviderKeyMissingError extends Error {
  envVar: string;
  provider: string;
  constructor(provider: string, envVar: string) {
    super(
      `${provider} API key is not configured. Please ask the administrator to add ${envVar} in Settings > Secrets or .env.`,
    );
    this.provider = provider;
    this.envVar = envVar;
  }
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey.startsWith('MY_')) {
    throw new ProviderKeyMissingError('Google Gemini', 'GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|temporarily/i.test(msg);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function buildAttachmentParts(attachments: UploadedAttachment[] = []): Part[] {
  const parts: Part[] = [];
  for (const att of attachments) {
    const filePath = resolveSafeUploadPath(att.id);
    if (!filePath || !fs.existsSync(filePath)) continue;

    if (att.extractedText) {
      parts.push({
        text: `\n[Attached File: ${att.name}]\n\`\`\`\n${att.extractedText}\n\`\`\`\n`,
      });
      continue;
    }

    const stat = fs.statSync(filePath);
    if (
      stat.size <= 20 * 1024 * 1024 &&
      (att.kind === 'image' || att.kind === 'audio' || att.kind === 'video' || att.kind === 'document')
    ) {
      const b64 = fs.readFileSync(filePath).toString('base64');
      parts.push({
        inlineData: {
          mimeType: att.mimeType || 'application/octet-stream',
          data: b64,
        },
      });
    } else {
      parts.push({
        text: `\n[Attached File: ${att.name} (${att.mimeType}, ${(att.size / 1024).toFixed(1)} KB)]\n`,
      });
    }
  }
  return parts;
}

export async function streamGeminiChat(opts: {
  modelId: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  prompt: string;
  attachments?: UploadedAttachment[];
  think?: boolean;
  reasoningEffort?: ReasoningEffort;
  webSearch?: boolean;
  systemInstruction?: string;
  onThoughtDelta: (text: string) => void;
  onTextDelta: (text: string) => void;
}): Promise<{ citations: GroundingCitation[] }> {
  const ai = getGeminiClient();

  const contents = [
    ...opts.history.map((m) => ({
      role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: m.content }] as Part[],
    })),
    {
      role: 'user' as const,
      parts: [...buildAttachmentParts(opts.attachments), { text: opts.prompt }] as Part[],
    },
  ];

  const isGemini4 = opts.modelId.startsWith('gemini-4');
  const supportsXhigh = opts.modelId === 'gemini-4-neon' || opts.modelId === 'gemini-4-hydrogen';

  const resolveLevel = (effort?: ReasoningEffort): ThinkingLevel => {
    switch (effort) {
      case 'low':
        return ThinkingLevel.LOW;
      case 'medium':
        return ThinkingLevel.MEDIUM;
      case 'xhigh':
        return supportsXhigh ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH;
      case 'high':
      default:
        return ThinkingLevel.HIGH;
    }
  };

  const config: Record<string, unknown> = {};
  if (opts.systemInstruction) {
    config.systemInstruction = opts.systemInstruction;
  }
  if (isGemini4) {
    if (opts.think) {
      config.thinkingConfig = {
        thinkingLevel: resolveLevel(opts.reasoningEffort || 'xhigh'),
        includeThoughts: true,
      };
    } else if (opts.reasoningEffort) {
      config.thinkingConfig = {
        thinkingLevel: resolveLevel(opts.reasoningEffort),
      };
    } else {
      config.thinkingConfig = {
        thinkingLevel: ThinkingLevel.LOW,
      };
    }
  }
  if (opts.webSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const stream = await withRetry(() =>
    ai.models.generateContentStream({
      model: opts.modelId,
      contents,
      config,
    }),
  );

  const citationsMap = new Map<string, GroundingCitation>();

  for await (const chunk of stream) {
    const parts = chunk.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      const p = part as Part & { thought?: boolean };
      if (p.thought && p.text) {
        opts.onThoughtDelta(p.text);
      } else if (p.text) {
        opts.onTextDelta(p.text);
      }
    }

    const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (Array.isArray(groundingChunks)) {
      for (const gc of groundingChunks) {
        if (gc.web?.uri) {
          citationsMap.set(gc.web.uri, {
            title: gc.web.title || gc.web.uri,
            url: gc.web.uri,
          });
        }
      }
    }
  }

  return { citations: Array.from(citationsMap.values()) };
}

export async function generateGeminiImage(opts: {
  modelId: string;
  prompt: string;
  attachments?: UploadedAttachment[];
  aspectRatio?: string;
  imageSize?: string;
  useWebSearch?: boolean;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  const ai = getGeminiClient();
  const validModel =
    opts.modelId === 'gemini-3-pro-image' ||
    opts.modelId === 'gemini-nano-banana-2.1' ||
    opts.modelId === 'gemini-3.1-flash-lite-image'
      ? opts.modelId
      : 'gemini-nano-banana-2.1';

  const parts: Part[] = [...buildAttachmentParts(opts.attachments), { text: opts.prompt }];
  const config: Record<string, unknown> = {
    imageConfig: {
      aspectRatio: opts.aspectRatio || '1:1',
      ...(validModel !== 'gemini-3.1-flash-lite-image'
        ? { imageSize: opts.imageSize || '2K' }
        : {}),
    },
  };

  if (opts.useWebSearch && validModel !== 'gemini-3.1-flash-lite-image') {
    config.tools = [
      {
        googleSearch:
          validModel === 'gemini-nano-banana-2.1'
            ? { searchTypes: { webSearch: {}, imageSearch: {} } }
            : {},
      },
    ];
  }

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: validModel,
      contents: { parts },
      config,
    }),
  );

  const media: GeneratedMediaArtifact[] = [];
  let text = '';

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png';
      const ext = mime.split('/')[1] || 'png';
      const buf = Buffer.from(part.inlineData.data, 'base64');
      const saved = saveGeneratedAsset(buf, ext, 'aras_img');
      media.push({
        id: saved.filename,
        type: 'image',
        url: saved.url,
        mimeType: mime,
        title: opts.prompt.slice(0, 60),
        modelId: validModel,
      });
    } else if (part.text) {
      text += part.text;
    }
  }

  if (media.length === 0) {
    throw new Error(text || 'No image was returned by Gemini Image API.');
  }

  return { text, media };
}

export async function generateGeminiVideo(opts: {
  modelId: string;
  prompt: string;
  attachments?: UploadedAttachment[];
  aspectRatio?: string;
  duration?: string;
  resolution?: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  const ai = getGeminiClient();

  const inputItems: Array<Record<string, unknown>> = [];
  for (const att of opts.attachments || []) {
    const filePath = resolveSafeUploadPath(att.id);
    if (!filePath || !fs.existsSync(filePath)) continue;
    if (att.kind === 'image') {
      inputItems.push({
        type: 'image',
        mime_type: att.mimeType || 'image/png',
        data: fs.readFileSync(filePath).toString('base64'),
      });
    } else if (att.kind === 'video') {
      let videoFile = await ai.files.upload({
        file: filePath,
        config: { mimeType: att.mimeType || 'video/mp4' },
      });
      while (videoFile.state === 'PROCESSING') {
        await new Promise((r) => setTimeout(r, 6000));
        videoFile = await ai.files.get({ name: videoFile.name || '' });
      }
      if (videoFile.state === 'FAILED') {
        throw new Error('Uploaded reference video processing failed.');
      }
      inputItems.push({
        type: 'video',
        uri: videoFile.uri,
      });
    }
  }
  inputItems.push({ type: 'text', text: opts.prompt });

  // Gemini Interactions API for Omni Flash / Veo video synthesis
  const interaction = await withRetry(
    () =>
      ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputItems.length === 1 ? opts.prompt : (inputItems as never),
          background: false,
          store: true,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: opts.aspectRatio === '9:16' ? '9:16' : '16:9',
            duration: opts.duration || '10s',
            resolution: opts.resolution || '720p',
          } as never,
        },
        { timeout: 300000 },
      ),
    1,
  );

  const videoPart = interaction.output_video;
  if (!videoPart?.data) {
    throw new Error('Video generation completed without video bytes.');
  }

  const buf = Buffer.from(videoPart.data, 'base64');
  const saved = saveGeneratedAsset(buf, 'mp4', 'aras_vid');

  return {
    text: `Generated video (${opts.duration || '10s'}, ${opts.resolution || '720p'}) with ${opts.modelId}.`,
    media: [
      {
        id: saved.filename,
        type: 'video',
        url: saved.url,
        mimeType: videoPart.mime_type || 'video/mp4',
        title: opts.prompt.slice(0, 60),
        durationSec: parseInt(opts.duration || '10', 10) || 10,
        modelId: opts.modelId,
      },
    ],
  };
}

export async function generateGeminiVoice(opts: {
  modelId: string;
  prompt: string;
  voiceName?: string;
  style?: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  const ai = getGeminiClient();
  const model =
    opts.modelId === 'gemini-3.8-flash-tts' || opts.modelId === 'gemini-3.8-flash-lite-tts'
      ? opts.modelId
      : 'gemini-3.8-flash-tts';

  const response = await withRetry(() =>
    ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: opts.prompt,
              ...(opts.style ? { speechMetadata: { style: opts.style } } : {}),
            } as Part,
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: opts.voiceName || 'Kore',
            },
          },
        },
      },
    }),
  );

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Gemini TTS returned no audio data.');
  }

  const wavBuffer = Buffer.from(base64Audio, 'base64');
  const saved = saveGeneratedAsset(wavBuffer, 'wav', 'aras_voice');

  return {
    text: `Synthesized speech with ${model} (${opts.voiceName || 'Kore'}).`,
    media: [
      {
        id: saved.filename,
        type: 'audio',
        url: saved.url,
        mimeType: 'audio/wav',
        title: opts.prompt.slice(0, 60),
        modelId: model,
      },
    ],
  };
}

export async function transcribeWithGemini(opts: {
  audioBuffer: Buffer;
  mimeType: string;
  prompt?: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: opts.mimeType || 'audio/webm',
              data: opts.audioBuffer.toString('base64'),
            },
          },
          { text: opts.prompt || 'Transcribe this audio accurately in its spoken language.' },
        ],
      },
    }),
  );
  return response.text || '';
}

export async function generateGeminiMusic(opts: {
  modelId: string;
  prompt: string;
  attachments?: UploadedAttachment[];
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  const ai = getGeminiClient();
  const sdkModel =
    opts.modelId === 'lyria-realtime' || opts.modelId === 'lyria-3-clip-preview'
      ? 'lyria-3-clip-preview'
      : 'lyria-3-pro-preview';

  const parts: Part[] = [{ text: opts.prompt }, ...buildAttachmentParts(opts.attachments)];

  const stream = await withRetry(() =>
    ai.models.generateContentStream({
      model: sdkModel,
      contents: parts.length === 1 ? opts.prompt : { parts },
    }),
  );

  const audioChunks: Buffer[] = [];
  let lyrics = '';
  let mimeType = 'audio/mpeg';

  for await (const chunk of stream) {
    const cParts = chunk.candidates?.[0]?.content?.parts;
    if (!cParts) continue;
    for (const part of cParts) {
      if (part.inlineData?.data) {
        if (audioChunks.length === 0 && part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
        audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
      }
      if (part.text) {
        lyrics += part.text;
      }
    }
  }

  if (audioChunks.length === 0) {
    throw new Error('Lyria music generation returned no audio chunks.');
  }

  const ext = mimeType.includes('wav') ? 'wav' : 'mp3';
  const saved = saveGeneratedAsset(Buffer.concat(audioChunks), ext, 'aras_music');

  return {
    text: lyrics ? `Generated music track with ${opts.modelId}.\n\n${lyrics}` : `Generated music track with ${opts.modelId}.`,
    media: [
      {
        id: saved.filename,
        type: 'music',
        url: saved.url,
        mimeType,
        title: opts.prompt.slice(0, 60),
        lyrics: lyrics || undefined,
        durationSec: sdkModel === 'lyria-3-clip-preview' ? 30 : 120,
        modelId: opts.modelId,
      },
    ],
  };
}

export async function generateArasCodeWithGemini(opts: {
  modelId: string;
  prompt: string;
  mode: 'software' | 'motion';
  attachments?: UploadedAttachment[];
  think?: boolean;
  reasoningEffort?: ReasoningEffort;
  onThoughtDelta?: (text: string) => void;
}): Promise<{ summary: string; artifact: ArasCodeArtifact }> {
  const ai = getGeminiClient();
  const isGemini4 = opts.modelId.startsWith('gemini-4');
  const systemInstruction =
    opts.mode === 'motion'
      ? `You are Aras Code Motion Studio Pro. Generate real, production-grade motion graphics AND Adobe After Effects / Premiere Pro ExtendScript JSX.
Respond ONLY with a valid JSON object matching this exact schema (no markdown fence wrapper if possible, or clean JSON):
{
  "mode": "motion",
  "projectTitle": "string",
  "summary": "string",
  "framework": "Three.js / GSAP / HTML5 Canvas / ExtendScript JSX",
  "motionEngine": "canvas2d" | "threejs" | "svg" | "gsap",
  "durationSec": 5,
  "fps": 60,
  "width": 1920,
  "height": 1080,
  "essentialParams": [
    { "key": "titleText", "label": "Main Title", "type": "text", "value": "string" },
    { "key": "primaryColor", "label": "Main Title Color", "type": "color", "value": "#FFFFFF" },
    { "key": "accentColor", "label": "Accent / Glow Color", "type": "color", "value": "#007A4D" },
    { "key": "speed", "label": "Animation Speed", "type": "number", "value": 1, "min": 0.25, "max": 3, "step": 0.05 },
    { "key": "scale", "label": "Scale", "type": "number", "value": 1, "min": 0.5, "max": 2, "step": 0.05 }
  ],
  "motionScript": "A self-contained JS function body receiving (ctx, canvas, progress, timeSec, params, THREE, gsap) that draws the frame at normalized progress 0..1 on the transparent canvas (use clearRect for alpha transparency when canvas2d). Must look cinematic and respond to params.titleText, params.primaryColor, params.accentColor, params.speed, params.scale.",
  "jsxScript": "Complete, valid Adobe After Effects / Premiere Pro ExtendScript (.jsx) script implementing the same motion graphic with Essential Graphics properties.",
  "files": [
    { "path": "MotionGraphic.jsx", "language": "javascript", "content": "same ExtendScript JSX" },
    { "path": "render.js", "language": "javascript", "content": "motionScript code" }
  ]
}`
      : `You are Aras Code, a senior full-stack software architect. Generate a complete, multi-file, directly runnable web project.
Respond ONLY with a valid JSON object matching this exact schema:
{
  "mode": "software",
  "projectTitle": "string",
  "summary": "string",
  "framework": "HTML5 / TypeScript / React / Tailwind",
  "files": [
    { "path": "index.html", "language": "html", "content": "Complete standalone HTML file with embedded CSS/JS so it renders immediately in an iframe preview" },
    { "path": "app.ts", "language": "typescript", "content": "Modular source code" }
  ],
  "entryHtml": "The complete standalone index.html string that renders the working app in a sandboxed iframe"
}`;

  const config: Record<string, unknown> = {
    systemInstruction,
    responseMimeType: 'application/json',
  };

  if (isGemini4 && opts.think) {
    const supportsXhigh = opts.modelId === 'gemini-4-neon' || opts.modelId === 'gemini-4-hydrogen';
    const levelMap: Record<ReasoningEffort, ThinkingLevel> = {
      low: ThinkingLevel.LOW,
      medium: ThinkingLevel.MEDIUM,
      high: ThinkingLevel.HIGH,
      xhigh: supportsXhigh ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH,
    };
    config.thinkingConfig = {
      thinkingLevel: levelMap[opts.reasoningEffort || 'xhigh'],
      includeThoughts: true,
    };
  }

  const stream = await withRetry(() =>
    ai.models.generateContentStream({
      model: opts.modelId,
      contents: {
        parts: [...buildAttachmentParts(opts.attachments), { text: opts.prompt }],
      },
      config,
    }),
  );

  let raw = '';
  for await (const chunk of stream) {
    for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
      const p = part as Part & { thought?: boolean };
      if (p.thought && p.text && opts.onThoughtDelta) {
        opts.onThoughtDelta(p.text);
      } else if (p.text) {
        raw += p.text;
      }
    }
  }

  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  const parsed = JSON.parse(cleaned) as ArasCodeArtifact;
  return {
    summary: parsed.summary || `Generated ${parsed.projectTitle}`,
    artifact: parsed,
  };
}
