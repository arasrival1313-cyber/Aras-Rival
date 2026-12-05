import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { registerSessionRoutes } from './server/historyStore.ts';
import {
  getModelsRegistry,
  startModelRegistryScheduler,
  syncModelsRegistry,
} from './server/modelsRegistry.ts';
import { registerPremiereRoutes } from './server/premiereExport.ts';
import {
  generateArasCodeExternal,
  generateExternalImage,
  generateExternalMusic,
  generateExternalVideo,
  generateExternalVoice,
  streamExternalChat,
} from './server/providers/externalProviders.ts';
import {
  generateArasCodeWithGemini,
  generateGeminiImage,
  generateGeminiMusic,
  generateGeminiVideo,
  generateGeminiVoice,
  ProviderKeyMissingError,
  streamGeminiChat,
  transcribeWithGemini,
} from './server/providers/geminiProvider.ts';
import type { ProviderId, ReasoningEffort, UploadedAttachment, WorkspaceId } from './server/types.ts';
import { registerUploadRoutes } from './server/uploads.ts';

const PORT = Number(process.env.PORT || 3000);

function findModel(modelId: string) {
  const registry = getModelsRegistry();
  return registry.models.find((m) => m.id === modelId);
}

function sendErrorPayload(res: express.Response, err: unknown) {
  if (err instanceof ProviderKeyMissingError) {
    res.status(400).json({
      error: err.message,
      missingEnvVar: err.envVar,
      provider: err.provider,
    });
    return;
  }
  res.status(500).json({
    error: err instanceof Error ? err.message : 'Upstream provider request failed',
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Serve /public/fonts cleanly in dev & prod
  app.use('/fonts', express.static(path.resolve(process.cwd(), 'public', 'fonts')));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Dynamic Model Registry Routes
  app.get('/api/models', (_req, res) => {
    res.json(getModelsRegistry());
  });

  app.post('/api/models/sync', async (_req, res) => {
    try {
      const updated = await syncModelsRegistry();
      res.json(updated);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Model registry sync failed',
      });
    }
  });

  // File uploads & sessions & Premiere Pro export
  registerUploadRoutes(app);
  registerSessionRoutes(app);
  registerPremiereRoutes(app);

  // SSE Chat & Deep Thinking + Web Search
  app.post('/api/chat/stream', async (req, res) => {
    const {
      modelId,
      workspace = 'chat',
      prompt,
      history = [],
      attachments = [],
      think = false,
      reasoningEffort = 'high',
      webSearch = false,
      language = 'en',
    } = req.body as {
      modelId: string;
      workspace?: WorkspaceId;
      prompt: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      attachments?: UploadedAttachment[];
      think?: boolean;
      reasoningEffort?: ReasoningEffort;
      webSearch?: boolean;
      language?: 'en' | 'fa';
    };

    if (!prompt?.trim() && attachments.length === 0) {
      res.status(400).json({ error: 'Prompt or attachment is required' });
      return;
    }

    const modelEntry = findModel(modelId);
    const provider: ProviderId = modelEntry?.provider || 'google';
    const useSearch = webSearch || workspace === 'search';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeSse = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const startedAt = Date.now();
    const sysInstruction =
      language === 'fa'
        ? 'You are Aras AI (آراس ایآی). Respond clearly and naturally in Persian (or the language of the user prompt), with accurate structure and formatting.'
        : 'You are Aras AI. Respond clearly, accurately, and concisely in the language of the user prompt.';

    try {
      let result: { citations: Array<{ title: string; url: string }> };

      if (provider === 'google') {
        result = await streamGeminiChat({
          modelId,
          history,
          prompt,
          attachments,
          think,
          reasoningEffort,
          webSearch: useSearch,
          systemInstruction: sysInstruction,
          onThoughtDelta: (text) => writeSse('thought', { text }),
          onTextDelta: (text) => writeSse('delta', { text }),
        });
      } else {
        result = await streamExternalChat({
          provider,
          modelId,
          history,
          prompt,
          attachments,
          think,
          reasoningEffort,
          webSearch: useSearch,
          systemInstruction: sysInstruction,
          onThoughtDelta: (text) => writeSse('thought', { text }),
          onTextDelta: (text) => writeSse('delta', { text }),
        });
      }

      writeSse('done', {
        citations: result.citations,
        thinkingMs: Date.now() - startedAt,
      });
      res.end();
    } catch (err) {
      if (err instanceof ProviderKeyMissingError) {
        writeSse('error', {
          error: err.message,
          missingEnvVar: err.envVar,
          provider: err.provider,
        });
      } else {
        writeSse('error', {
          error: err instanceof Error ? err.message : 'Streaming request failed',
        });
      }
      res.end();
    }
  });

  // Multimodal Studio Generation: Image, Video, Voice, Music
  app.post('/api/studio/generate', async (req, res) => {
    try {
      const {
        workspace,
        modelId,
        prompt,
        attachments = [],
        options = {},
      } = req.body as {
        workspace: WorkspaceId;
        modelId: string;
        prompt: string;
        attachments?: UploadedAttachment[];
        options?: {
          aspectRatio?: string;
          imageSize?: string;
          duration?: string;
          resolution?: string;
          voiceName?: string;
          voiceStyle?: string;
          useWebSearch?: boolean;
        };
      };

      if (!prompt?.trim() && attachments.length === 0) {
        res.status(400).json({ error: 'Prompt or attachment is required' });
        return;
      }

      const modelEntry = findModel(modelId);
      const provider: ProviderId = modelEntry?.provider || 'google';

      if (workspace === 'image') {
        const result =
          provider === 'google'
            ? await generateGeminiImage({
                modelId,
                prompt,
                attachments,
                aspectRatio: options.aspectRatio,
                imageSize: options.imageSize,
                useWebSearch: options.useWebSearch,
              })
            : await generateExternalImage({
                provider,
                modelId,
                prompt,
                aspectRatio: options.aspectRatio,
              });
        res.json(result);
        return;
      }

      if (workspace === 'video') {
        const result =
          provider === 'google'
            ? await generateGeminiVideo({
                modelId,
                prompt,
                attachments,
                aspectRatio: options.aspectRatio,
                duration: options.duration,
                resolution: options.resolution,
              })
            : await generateExternalVideo({
                provider,
                modelId,
                prompt,
                aspectRatio: options.aspectRatio,
                duration: options.duration,
              });
        res.json(result);
        return;
      }

      if (workspace === 'voice') {
        // If audio attachment is provided and model is transcribe or prompt asks to transcribe
        const audioAtt = attachments.find((a) => a.kind === 'audio' || a.kind === 'video');
        if (audioAtt && (modelId.includes('transcribe') || /transcribe|متن|تبدیل به متن/i.test(prompt))) {
          const filePath = path.resolve(process.cwd(), 'data', 'uploads', path.basename(audioAtt.id));
          const audioBuffer = fs.readFileSync(filePath);
          const transcript = await transcribeWithGemini({
            audioBuffer,
            mimeType: audioAtt.mimeType,
            prompt,
          });
          res.json({ text: transcript, media: [] });
          return;
        }

        const result =
          provider === 'google'
            ? await generateGeminiVoice({
                modelId,
                prompt,
                voiceName: options.voiceName,
                style: options.voiceStyle,
              })
            : await generateExternalVoice({
                provider,
                modelId,
                prompt,
                voiceName: options.voiceName,
              });
        res.json(result);
        return;
      }

      if (workspace === 'music') {
        const result =
          provider === 'google'
            ? await generateGeminiMusic({
                modelId,
                prompt,
                attachments,
              })
            : await generateExternalMusic({
                provider,
                modelId,
                prompt,
              });
        res.json(result);
        return;
      }

      res.status(400).json({ error: `Unsupported studio workspace: ${workspace}` });
    } catch (err) {
      sendErrorPayload(res, err);
    }
  });

  // Real Audio Transcription endpoint for the Prompt Bar Mic & Voice Studio
  const memUpload = multer({ storage: multer.memoryStorage() });
  app.post('/api/audio/transcribe', memUpload.single('audio'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Audio file is required' });
        return;
      }
      const transcript = await transcribeWithGemini({
        audioBuffer: file.buffer,
        mimeType: file.mimetype || 'audio/webm',
        prompt: (req.body?.prompt as string) || undefined,
      });
      res.json({ text: transcript });
    } catch (err) {
      sendErrorPayload(res, err);
    }
  });

  // Aras Code & Motion Graphics generation endpoint (SSE with real thinking + JSON artifact)
  app.post('/api/code/generate', async (req, res) => {
    const {
      modelId,
      prompt,
      mode = 'software',
      attachments = [],
      think = true,
      reasoningEffort = 'high',
    } = req.body as {
      modelId: string;
      prompt: string;
      mode?: 'software' | 'motion';
      attachments?: UploadedAttachment[];
      think?: boolean;
      reasoningEffort?: ReasoningEffort;
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    const modelEntry = findModel(modelId);
    const provider: ProviderId = modelEntry?.provider || 'google';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeSse = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const startedAt = Date.now();
    try {
      const result =
        provider === 'google'
          ? await generateArasCodeWithGemini({
              modelId,
              prompt,
              mode,
              attachments,
              think,
              reasoningEffort,
              onThoughtDelta: (text) => writeSse('thought', { text }),
            })
          : await generateArasCodeExternal({
              provider,
              modelId,
              prompt,
              mode,
              attachments,
              think,
              reasoningEffort,
              onThoughtDelta: (text) => writeSse('thought', { text }),
            });

      writeSse('done', {
        summary: result.summary,
        artifact: result.artifact,
        thinkingMs: Date.now() - startedAt,
      });
      res.end();
    } catch (err) {
      if (err instanceof ProviderKeyMissingError) {
        writeSse('error', {
          error: err.message,
          missingEnvVar: err.envVar,
          provider: err.provider,
        });
      } else {
        writeSse('error', {
          error: err instanceof Error ? err.message : 'Aras Code generation failed',
        });
      }
      res.end();
    }
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Aras AI] Full-stack server running on http://0.0.0.0:${PORT}`);
    startModelRegistryScheduler();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
