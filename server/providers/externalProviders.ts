import fs from 'fs';
import { resolveSafeUploadPath, saveGeneratedAsset } from '../uploads.ts';
import { ProviderKeyMissingError, withRetry } from './geminiProvider.ts';
import type {
  ArasCodeArtifact,
  GeneratedMediaArtifact,
  GroundingCitation,
  ProviderId,
  ReasoningEffort,
  UploadedAttachment,
} from '../types.ts';

function requireKey(providerName: string, envVar: string): string {
  const val = process.env[envVar];
  if (!val || !val.trim() || val.startsWith('MY_')) {
    throw new ProviderKeyMissingError(providerName, envVar);
  }
  return val.trim();
}

function buildTextContextFromAttachments(attachments: UploadedAttachment[] = []): string {
  let ctx = '';
  for (const att of attachments) {
    if (att.extractedText) {
      ctx += `\n[File: ${att.name}]\n\`\`\`\n${att.extractedText}\n\`\`\`\n`;
    } else if (att.kind !== 'image') {
      ctx += `\n[Attachment: ${att.name} (${att.mimeType}, ${(att.size / 1024).toFixed(1)} KB)]\n`;
    }
  }
  return ctx;
}

function buildImageDataUrls(attachments: UploadedAttachment[] = []): Array<{ mimeType: string; b64: string }> {
  const out: Array<{ mimeType: string; b64: string }> = [];
  for (const att of attachments) {
    if (att.kind !== 'image') continue;
    const p = resolveSafeUploadPath(att.id);
    if (p && fs.existsSync(p)) {
      out.push({
        mimeType: att.mimeType || 'image/png',
        b64: fs.readFileSync(p).toString('base64'),
      });
    }
  }
  return out;
}

async function parseSseStream(
  res: Response,
  onEvent: (data: string) => void,
) {
  if (!res.body) throw new Error('Upstream stream body missing');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') return;
      if (payload) onEvent(payload);
    }
  }
}

export async function streamExternalChat(opts: {
  provider: ProviderId;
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
  const citations: GroundingCitation[] = [];
  const attContext = buildTextContextFromAttachments(opts.attachments);
  const images = buildImageDataUrls(opts.attachments);
  const fullPrompt = attContext ? `${attContext}\n${opts.prompt}` : opts.prompt;

  if (opts.provider === 'anthropic') {
    const apiKey = requireKey('Anthropic', 'ANTHROPIC_API_KEY');
    const messages = [
      ...opts.history.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      {
        role: 'user' as const,
        content:
          images.length > 0
            ? [
                ...images.map((img) => ({
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: img.mimeType,
                    data: img.b64,
                  },
                })),
                { type: 'text', text: fullPrompt },
              ]
            : fullPrompt,
      },
    ];

    const body: Record<string, unknown> = {
      model: opts.modelId,
      max_tokens: 16384,
      stream: true,
      messages,
    };
    if (opts.systemInstruction) body.system = opts.systemInstruction;
    if (opts.think) {
      const budgetMap: Record<ReasoningEffort, number> = {
        low: 2048,
        medium: 6144,
        high: 12288,
        xhigh: 24576,
      };
      body.thinking = {
        type: 'enabled',
        budget_tokens: budgetMap[opts.reasoningEffort || 'high'],
      };
    }
    if (opts.webSearch) {
      body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
    }

    const res = await withRetry(async () => {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const errTxt = await r.text();
        throw new Error(`Anthropic API error (${r.status}): ${errTxt}`);
      }
      return r;
    });

    await parseSseStream(res, (payload) => {
      try {
        const ev = JSON.parse(payload);
        if (ev.type === 'content_block_delta') {
          if (ev.delta?.type === 'thinking_delta' && ev.delta.thinking) {
            opts.onThoughtDelta(ev.delta.thinking);
          } else if (ev.delta?.type === 'text_delta' && ev.delta.text) {
            opts.onTextDelta(ev.delta.text);
          }
        }
      } catch {
        // ignore non-json SSE line
      }
    });

    return { citations };
  }

  // OpenAI, xAI Grok, DeepSeek, Perplexity all use OpenAI-compatible Chat Completions SSE
  let endpoint = 'https://api.openai.com/v1/chat/completions';
  let apiKey = '';
  const extraBody: Record<string, unknown> = {};

  if (opts.provider === 'openai') {
    apiKey = requireKey('OpenAI', 'OPENAI_API_KEY');
    if (opts.think && opts.reasoningEffort) {
      extraBody.reasoning_effort = opts.reasoningEffort === 'xhigh' ? 'high' : opts.reasoningEffort;
    }
    if (opts.webSearch) {
      extraBody.web_search_options = { search_context_size: 'high' };
    }
  } else if (opts.provider === 'xai') {
    apiKey = requireKey('xAI Grok', 'XAI_API_KEY');
    endpoint = 'https://api.x.ai/v1/chat/completions';
    if (opts.think && opts.reasoningEffort) {
      extraBody.reasoning_effort = opts.reasoningEffort === 'xhigh' ? 'high' : opts.reasoningEffort;
    }
    if (opts.webSearch) {
      extraBody.search_parameters = { mode: 'on', return_citations: true };
    }
  } else if (opts.provider === 'deepseek') {
    apiKey = requireKey('DeepSeek', 'DEEPSEEK_API_KEY');
    endpoint = 'https://api.deepseek.com/chat/completions';
    if (opts.think) {
      extraBody.thinking = { type: 'enabled' };
    }
    if (opts.webSearch) {
      extraBody.tools = [{ type: 'function', function: { name: 'deepseek_web_search', description: 'Search the web', parameters: { type: 'object', properties: { query: { type: 'string' } } } } }];
    }
  } else if (opts.provider === 'perplexity') {
    apiKey = requireKey('Perplexity', 'PERPLEXITY_API_KEY');
    endpoint = 'https://api.perplexity.ai/chat/completions';
    extraBody.return_citations = true;
  } else {
    throw new Error(`Unsupported chat provider: ${opts.provider}`);
  }

  const userContent =
    images.length > 0 && (opts.provider === 'openai' || opts.provider === 'xai')
      ? [
          ...images.map((img) => ({
            type: 'image_url',
            image_url: { url: `data:${img.mimeType};base64,${img.b64}` },
          })),
          { type: 'text', text: fullPrompt },
        ]
      : fullPrompt;

  const messages = [
    ...(opts.systemInstruction ? [{ role: 'system', content: opts.systemInstruction }] : []),
    ...opts.history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const res = await withRetry(async () => {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: opts.modelId,
        messages,
        stream: true,
        ...extraBody,
      }),
    });
    if (!r.ok) {
      const errTxt = await r.text();
      throw new Error(`${opts.provider} API error (${r.status}): ${errTxt}`);
    }
    return r;
  });

  await parseSseStream(res, (payload) => {
    try {
      const ev = JSON.parse(payload);
      const delta = ev.choices?.[0]?.delta;
      if (delta?.reasoning_content) {
        opts.onThoughtDelta(delta.reasoning_content);
      }
      if (delta?.content) {
        opts.onTextDelta(delta.content);
      }
      if (Array.isArray(ev.citations)) {
        for (const url of ev.citations) {
          if (typeof url === 'string' && !citations.some((c) => c.url === url)) {
            citations.push({ title: url, url });
          }
        }
      }
    } catch {
      // ignore
    }
  });

  return { citations };
}

export async function generateExternalImage(opts: {
  provider: ProviderId;
  modelId: string;
  prompt: string;
  aspectRatio?: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  if (opts.provider === 'openai') {
    const apiKey = requireKey('OpenAI', 'OPENAI_API_KEY');
    const size =
      opts.aspectRatio === '16:9'
        ? '1536x1024'
        : opts.aspectRatio === '9:16'
          ? '1024x1536'
          : '1024x1024';

    const res = await withRetry(async () => {
      const r = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: opts.modelId,
          prompt: opts.prompt,
          size,
          n: 1,
        }),
      });
      if (!r.ok) throw new Error(`OpenAI Image error (${r.status}): ${await r.text()}`);
      return r.json();
    });

    const item = res.data?.[0];
    let buf: Buffer;
    if (item?.b64_json) {
      buf = Buffer.from(item.b64_json, 'base64');
    } else if (item?.url) {
      const imgRes = await fetch(item.url);
      buf = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error('OpenAI Image API returned no image data');
    }

    const saved = saveGeneratedAsset(buf, 'png', 'openai_img');
    return {
      text: `Generated image using ${opts.modelId}.`,
      media: [
        {
          id: saved.filename,
          type: 'image',
          url: saved.url,
          mimeType: 'image/png',
          title: opts.prompt.slice(0, 60),
          modelId: opts.modelId,
        },
      ],
    };
  }

  if (opts.provider === 'bfl') {
    const falKey = requireKey('Black Forest Labs (FAL)', 'FAL_KEY');
    const res = await withRetry(async () => {
      const r = await fetch('https://fal.run/fal-ai/flux-pro/v1.1-ultra', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Key ${falKey}`,
        },
        body: JSON.stringify({
          prompt: opts.prompt,
          aspect_ratio: opts.aspectRatio || '1:1',
        }),
      });
      if (!r.ok) throw new Error(`Flux Pro API error (${r.status}): ${await r.text()}`);
      return r.json();
    });

    const imgUrl = res.images?.[0]?.url;
    if (!imgUrl) throw new Error('Flux Pro returned no image URL');
    const imgRes = await fetch(imgUrl);
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'png', 'flux_img');
    return {
      text: `Generated image using ${opts.modelId}.`,
      media: [
        {
          id: saved.filename,
          type: 'image',
          url: saved.url,
          mimeType: 'image/png',
          title: opts.prompt.slice(0, 60),
          modelId: opts.modelId,
        },
      ],
    };
  }

  if (opts.provider === 'ideogram') {
    const apiKey = requireKey('Ideogram', 'IDEOGRAM_API_KEY');
    const res = await withRetry(async () => {
      const r = await fetch('https://api.ideogram.ai/v1/ideogram-v3/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': apiKey,
        },
        body: JSON.stringify({
          prompt: opts.prompt,
          rendering_speed: 'DEFAULT',
        }),
      });
      if (!r.ok) throw new Error(`Ideogram API error (${r.status}): ${await r.text()}`);
      return r.json();
    });
    const imgUrl = res.data?.[0]?.url;
    if (!imgUrl) throw new Error('Ideogram returned no image URL');
    const imgRes = await fetch(imgUrl);
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'png', 'ideogram_img');
    return {
      text: `Generated image using ${opts.modelId}.`,
      media: [
        {
          id: saved.filename,
          type: 'image',
          url: saved.url,
          mimeType: 'image/png',
          title: opts.prompt.slice(0, 60),
          modelId: opts.modelId,
        },
      ],
    };
  }

  if (opts.provider === 'midjourney') {
    requireKey('Midjourney', 'MIDJOURNEY_API_KEY');
    throw new Error('Midjourney API endpoint requires configured workspace webhook URL.');
  }

  throw new Error(`Unsupported image provider: ${opts.provider}`);
}

export async function generateExternalVideo(opts: {
  provider: ProviderId;
  modelId: string;
  prompt: string;
  aspectRatio?: string;
  duration?: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  if (opts.provider === 'openai') {
    const apiKey = requireKey('OpenAI Sora', 'OPENAI_API_KEY');
    const r = await fetch('https://api.openai.com/v1/videos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: opts.modelId,
        prompt: opts.prompt,
        seconds: parseInt(opts.duration || '8', 10) || 8,
      }),
    });
    if (!r.ok) throw new Error(`OpenAI Sora API error (${r.status}): ${await r.text()}`);
    const data = await r.json();
    const vidUrl = data.data?.[0]?.url || data.url;
    if (!vidUrl) throw new Error(`Sora job created (${data.id || 'pending'}), waiting for video URL.`);
    const vidRes = await fetch(vidUrl);
    const buf = Buffer.from(await vidRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp4', 'sora_vid');
    return {
      text: `Generated video using ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'video', url: saved.url, mimeType: 'video/mp4', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'xai') {
    const apiKey = requireKey('xAI Grok Video', 'XAI_API_KEY');
    const r = await fetch('https://api.x.ai/v1/videos/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: opts.modelId,
        prompt: opts.prompt,
        aspect_ratio: opts.aspectRatio || '16:9',
      }),
    });
    if (!r.ok) throw new Error(`xAI Grok Video error (${r.status}): ${await r.text()}`);
    const data = await r.json();
    const vidUrl = data.video?.url || data.data?.[0]?.url;
    if (!vidUrl) throw new Error('xAI Video API returned no video URL');
    const vidRes = await fetch(vidUrl);
    const buf = Buffer.from(await vidRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp4', 'grok_vid');
    return {
      text: `Generated video using ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'video', url: saved.url, mimeType: 'video/mp4', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'bytedance') {
    const key = process.env.BYTEDANCE_SEEDANCE_API_KEY || process.env.FAL_KEY;
    if (!key) throw new ProviderKeyMissingError('ByteDance Seedance', 'BYTEDANCE_SEEDANCE_API_KEY');
    const r = await fetch('https://fal.run/fal-ai/bytedance/seedance/v1/pro/text-to-video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${key}`,
      },
      body: JSON.stringify({ prompt: opts.prompt, aspect_ratio: opts.aspectRatio || '16:9' }),
    });
    if (!r.ok) throw new Error(`Seedance API error (${r.status}): ${await r.text()}`);
    const data = await r.json();
    const vidUrl = data.video?.url;
    if (!vidUrl) throw new Error('Seedance returned no video URL');
    const vidRes = await fetch(vidUrl);
    const buf = Buffer.from(await vidRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp4', 'seedance_vid');
    return {
      text: `Generated video using ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'video', url: saved.url, mimeType: 'video/mp4', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'kling') {
    const key = process.env.KLING_API_KEY || process.env.FAL_KEY;
    if (!key) throw new ProviderKeyMissingError('Kling AI', 'KLING_API_KEY');
    const r = await fetch('https://fal.run/fal-ai/kling-video/v2.1/master/text-to-video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${key}`,
      },
      body: JSON.stringify({ prompt: opts.prompt, aspect_ratio: opts.aspectRatio || '16:9' }),
    });
    if (!r.ok) throw new Error(`Kling API error (${r.status}): ${await r.text()}`);
    const data = await r.json();
    const vidUrl = data.video?.url;
    if (!vidUrl) throw new Error('Kling returned no video URL');
    const vidRes = await fetch(vidUrl);
    const buf = Buffer.from(await vidRes.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp4', 'kling_vid');
    return {
      text: `Generated video using ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'video', url: saved.url, mimeType: 'video/mp4', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'runway') {
    const apiKey = requireKey('Runway Gen', 'RUNWAY_API_KEY');
    const r = await fetch('https://api.dev.runwayml.com/v1/text_to_video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-Runway-Version': '2024-11-06',
      },
      body: JSON.stringify({ model: 'gen4_turbo', promptText: opts.prompt }),
    });
    if (!r.ok) throw new Error(`Runway API error (${r.status}): ${await r.text()}`);
    const task = await r.json();
    throw new Error(`Runway task ${task.id} queued; polling requires completed output URL.`);
  }

  throw new Error(`Unsupported video provider: ${opts.provider}`);
}

export async function generateExternalVoice(opts: {
  provider: ProviderId;
  modelId: string;
  prompt: string;
  voiceName?: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  if (opts.provider === 'elevenlabs') {
    const apiKey = requireKey('ElevenLabs', 'ELEVENLABS_API_KEY');
    const voiceId = '21m00Tcm4TlvDq8ikWAM'; // Rachel default
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text: opts.prompt,
        model_id: opts.modelId === 'eleven_v3' ? 'eleven_multilingual_v2' : opts.modelId,
      }),
    });
    if (!r.ok) throw new Error(`ElevenLabs API error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp3', 'eleven_voice');
    return {
      text: `Synthesized voice with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'audio', url: saved.url, mimeType: 'audio/mpeg', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'openai') {
    const apiKey = requireKey('OpenAI TTS', 'OPENAI_API_KEY');
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: opts.modelId,
        input: opts.prompt,
        voice: 'alloy',
      }),
    });
    if (!r.ok) throw new Error(`OpenAI TTS error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp3', 'openai_voice');
    return {
      text: `Synthesized voice with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'audio', url: saved.url, mimeType: 'audio/mpeg', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'xai') {
    const apiKey = requireKey('xAI Grok Voice', 'XAI_API_KEY');
    const r = await fetch('https://api.x.ai/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: opts.modelId, input: opts.prompt, voice: opts.voiceName || 'ara' }),
    });
    if (!r.ok) throw new Error(`xAI Voice error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp3', 'grok_voice');
    return {
      text: `Synthesized voice with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'audio', url: saved.url, mimeType: 'audio/mpeg', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'cartesia') {
    const apiKey = requireKey('Cartesia Sonic', 'CARTESIA_API_KEY');
    const r = await fetch('https://api.cartesia.ai/tts/bytes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        'Cartesia-Version': '2024-11-13',
      },
      body: JSON.stringify({
        model_id: opts.modelId,
        transcript: opts.prompt,
        voice: { mode: 'id', id: 'a0e99841-438c-4a64-b679-ae501e7d6091' },
        output_format: { container: 'wav', encoding: 'pcm_s16le', sample_rate: 44100 },
      }),
    });
    if (!r.ok) throw new Error(`Cartesia API error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'wav', 'cartesia_voice');
    return {
      text: `Synthesized voice with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'audio', url: saved.url, mimeType: 'audio/wav', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  throw new Error(`Unsupported voice provider: ${opts.provider}`);
}

export async function generateExternalMusic(opts: {
  provider: ProviderId;
  modelId: string;
  prompt: string;
}): Promise<{ text: string; media: GeneratedMediaArtifact[] }> {
  if (opts.provider === 'stability') {
    const apiKey = requireKey('Stability Audio', 'STABILITY_API_KEY');
    const r = await fetch('https://api.stability.ai/v2beta/audio/stable-audio-2/text-to-audio', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'audio/*',
      },
      body: JSON.stringify({ prompt: opts.prompt, duration: 30, output_format: 'mp3' }),
    });
    if (!r.ok) throw new Error(`Stability Audio error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp3', 'stability_music');
    return {
      text: `Generated music with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'music', url: saved.url, mimeType: 'audio/mpeg', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'elevenlabs') {
    const apiKey = requireKey('ElevenLabs Music', 'ELEVENLABS_API_KEY');
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({ text: opts.prompt }),
    });
    if (!r.ok) throw new Error(`ElevenLabs Music error (${r.status}): ${await r.text()}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const saved = saveGeneratedAsset(buf, 'mp3', 'eleven_music');
    return {
      text: `Generated music with ${opts.modelId}.`,
      media: [{ id: saved.filename, type: 'music', url: saved.url, mimeType: 'audio/mpeg', title: opts.prompt.slice(0, 60), modelId: opts.modelId }],
    };
  }

  if (opts.provider === 'suno') {
    requireKey('Suno', 'SUNO_API_KEY');
    throw new Error('Suno direct API requires configured Suno enterprise gateway.');
  }

  if (opts.provider === 'udio') {
    requireKey('Udio', 'UDIO_API_KEY');
    throw new Error('Udio direct API requires configured Udio enterprise gateway.');
  }

  throw new Error(`Unsupported music provider: ${opts.provider}`);
}

export async function generateArasCodeExternal(opts: {
  provider: ProviderId;
  modelId: string;
  prompt: string;
  mode: 'software' | 'motion';
  attachments?: UploadedAttachment[];
  think?: boolean;
  reasoningEffort?: ReasoningEffort;
  onThoughtDelta?: (text: string) => void;
}): Promise<{ summary: string; artifact: ArasCodeArtifact }> {
  const sys =
    opts.mode === 'motion'
      ? `You are Aras Code Motion Studio Pro. Return ONLY valid JSON (no prose outside JSON) with keys: mode="motion", projectTitle, summary, framework, motionEngine ("canvas2d"|"threejs"|"svg"|"gsap"), durationSec, fps, width, height, essentialParams (array of {key,label,type,value,min,max,step}), motionScript (JS function body receiving (ctx, canvas, progress, timeSec, params, THREE, gsap)), jsxScript (valid Adobe After Effects / Premiere Pro ExtendScript JSX), files (array of {path,language,content}).`
      : `You are Aras Code Software Architect. Return ONLY valid JSON (no prose outside JSON) with keys: mode="software", projectTitle, summary, framework, files (array of {path,language,content}), entryHtml (complete standalone HTML string for iframe preview).`;

  let accumulated = '';
  await streamExternalChat({
    provider: opts.provider,
    modelId: opts.modelId,
    history: [],
    prompt: opts.prompt,
    attachments: opts.attachments,
    think: opts.think,
    reasoningEffort: opts.reasoningEffort,
    systemInstruction: sys,
    onThoughtDelta: (t) => opts.onThoughtDelta?.(t),
    onTextDelta: (t) => {
      accumulated += t;
    },
  });

  const match =
    accumulated.match(/```json\s*([\s\S]*?)\s*```/i) ||
    accumulated.match(/(\{[\s\S]*\})/);
  const jsonStr = match ? match[1] : accumulated;
  const parsed = JSON.parse(jsonStr.trim()) as ArasCodeArtifact;
  return {
    summary: parsed.summary || `Generated ${parsed.projectTitle}`,
    artifact: parsed,
  };
}
