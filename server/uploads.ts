import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import type { UploadedAttachment } from './types.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
const CHUNKS_DIR = path.resolve(process.cwd(), 'data', 'upload_chunks');

export function ensureUploadDirs() {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(CHUNKS_DIR)) fs.mkdirSync(CHUNKS_DIR, { recursive: true });
}

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-\u0600-\u06FF]/g, '_');
  return base || 'upload.bin';
}

export function resolveSafeUploadPath(fileId: string): string | null {
  const cleanName = path.basename(fileId);
  const resolved = path.resolve(UPLOADS_DIR, cleanName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function classifyAttachmentKind(
  filename: string,
  mimeType: string,
): UploadedAttachment['kind'] {
  const ext = path.extname(filename).toLowerCase();
  if (['.prproj', '.xml', '.mogrt', '.edl', '.jsx'].includes(ext)) return 'premiere';
  if (['.zip', '.tar', '.gz', '.rar', '.7z'].includes(ext)) return 'archive';
  if (
    ['.ts', '.tsx', '.js', '.jsx', '.py', '.json', '.html', '.css', '.md', '.txt', '.csv', '.yaml', '.yml', '.sql'].includes(ext)
  ) {
    return 'code';
  }
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'application/pdf' || ext === '.pdf') return 'document';
  return 'other';
}

export function saveGeneratedAsset(
  buffer: Buffer,
  extension: string,
  prefix = 'aras_asset',
): { filename: string; url: string; filePath: string } {
  ensureUploadDirs();
  const safeExt = extension.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
  const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${safeExt}`;
  const filePath = path.resolve(UPLOADS_DIR, filename);
  fs.writeFileSync(filePath, buffer);
  return {
    filename,
    url: `/api/media/${encodeURIComponent(filename)}`,
    filePath,
  };
}

export function registerUploadRoutes(app: express.Application) {
  ensureUploadDirs();

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const safe = sanitizeFilename(file.originalname);
      const id = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safe}`;
      cb(null, id);
    },
  });

  // Unlimited file upload size for end-users
  const upload = multer({ storage });

  app.post('/api/uploads', upload.array('files'), (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) {
      res.status(400).json({ error: 'No files uploaded' });
      return;
    }

    const attachments: UploadedAttachment[] = files.map((file) => {
      const kind = classifyAttachmentKind(file.originalname, file.mimetype);
      let extractedText: string | undefined;
      if (kind === 'code' || (kind === 'premiere' && file.originalname.endsWith('.xml'))) {
        try {
          if (file.size < 2 * 1024 * 1024) {
            extractedText = fs.readFileSync(file.path, 'utf8');
          }
        } catch {
          // ignore
        }
      }
      return {
        id: file.filename,
        name: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        size: file.size,
        url: `/api/media/${encodeURIComponent(file.filename)}`,
        kind,
        extractedText,
      };
    });

    res.json({ attachments });
  });

  // Chunked streaming upload endpoint for large videos, archives, and Premiere projects
  const chunkUpload = multer({ dest: CHUNKS_DIR });
  app.post('/api/uploads/chunk', chunkUpload.single('chunk'), (req, res) => {
    try {
      const { uploadId, chunkIndex, totalChunks, filename, mimeType } = req.body as Record<string, string>;
      const file = req.file;
      if (!file || !uploadId || chunkIndex === undefined || !totalChunks || !filename) {
        res.status(400).json({ error: 'Missing chunk metadata' });
        return;
      }

      const safeUploadId = uploadId.replace(/[^a-zA-Z0-9_-]/g, '');
      const idx = Number(chunkIndex);
      const total = Number(totalChunks);
      if (!Number.isInteger(idx) || !Number.isInteger(total) || idx < 0 || total <= 0) {
        res.status(400).json({ error: 'Invalid chunk indices' });
        return;
      }

      const chunkSessionDir = path.resolve(CHUNKS_DIR, safeUploadId);
      if (!chunkSessionDir.startsWith(CHUNKS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid uploadId' });
        return;
      }
      if (!fs.existsSync(chunkSessionDir)) fs.mkdirSync(chunkSessionDir, { recursive: true });

      const targetChunkPath = path.join(chunkSessionDir, `part_${idx}`);
      fs.renameSync(file.path, targetChunkPath);

      if (idx + 1 < total) {
        res.json({ complete: false, receivedChunk: idx });
        return;
      }

      // Assemble all chunks sequentially into UPLOADS_DIR
      const safeName = sanitizeFilename(filename);
      const finalId = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeName}`;
      const finalPath = path.resolve(UPLOADS_DIR, finalId);
      const writeStream = fs.createWriteStream(finalPath);

      for (let i = 0; i < total; i++) {
        const partPath = path.join(chunkSessionDir, `part_${i}`);
        if (!fs.existsSync(partPath)) {
          writeStream.close();
          res.status(400).json({ error: `Missing chunk ${i}` });
          return;
        }
        const chunkBytes = fs.readFileSync(partPath);
        writeStream.write(chunkBytes);
      }
      writeStream.end();

      writeStream.on('finish', () => {
        fs.rmSync(chunkSessionDir, { recursive: true, force: true });
        const stat = fs.statSync(finalPath);
        const resolvedMime = mimeType || 'application/octet-stream';
        const kind = classifyAttachmentKind(safeName, resolvedMime);
        res.json({
          complete: true,
          attachment: {
            id: finalId,
            name: filename,
            mimeType: resolvedMime,
            size: stat.size,
            url: `/api/media/${encodeURIComponent(finalId)}`,
            kind,
          } satisfies UploadedAttachment,
        });
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Chunk upload failed' });
    }
  });

  // Serve uploaded and generated assets safely
  app.get('/api/media/:fileId', (req, res) => {
    const filePath = resolveSafeUploadPath(req.params.fileId);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Media file not found' });
      return;
    }
    res.sendFile(filePath);
  });
}
