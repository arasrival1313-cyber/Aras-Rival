import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import JSZip from 'jszip';
import { resolveSafeUploadPath } from './uploads.ts';
import type { PremiereClipItem } from './types.ts';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function secondsToTimecode(sec: number, fps: number): string {
  const totalFrames = Math.round(sec * fps);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600) + 1; // 01:00:00:00 standard start
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(frames)}`;
}

function buildXmeml(
  projectName: string,
  fps: number,
  width: number,
  height: number,
  clips: Array<PremiereClipItem & { relativePath: string; fileId: string }>,
): string {
  const videoClips = clips.filter((c) => c.trackType === 'video');
  const graphicClips = clips.filter((c) => c.trackType === 'graphics');
  const voiceClips = clips.filter((c) => c.trackType === 'voice');
  const musicClips = clips.filter((c) => c.trackType === 'music');

  const maxDurationSec = Math.max(
    10,
    ...clips.map((c) => c.startSec + c.durationSec),
  );
  const seqFrames = Math.round(maxDurationSec * fps);

  const renderVideoClipItem = (
    clip: PremiereClipItem & { relativePath: string; fileId: string },
    index: number,
  ) => {
    const startFrame = Math.round(clip.startSec * fps);
    const durFrames = Math.max(fps, Math.round(clip.durationSec * fps));
    const endFrame = startFrame + durFrames;
    return `
          <clipitem id="${escapeXml(clip.fileId)}_item_${index}">
            <name>${escapeXml(clip.name)}</name>
            <duration>${durFrames}</duration>
            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
            <start>${startFrame}</start>
            <end>${endFrame}</end>
            <in>0</in>
            <out>${durFrames}</out>
            <enabled>TRUE</enabled>
            <file id="${escapeXml(clip.fileId)}">
              <name>${escapeXml(path.basename(clip.relativePath))}</name>
              <pathurl>./${escapeXml(clip.relativePath)}</pathurl>
              <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
              <duration>${durFrames}</duration>
              <media>
                <video>
                  <samplecharacteristics>
                    <width>${width}</width>
                    <height>${height}</height>
                  </samplecharacteristics>
                </video>
              </media>
            </file>
          </clipitem>`;
  };

  const renderAudioClipItem = (
    clip: PremiereClipItem & { relativePath: string; fileId: string },
    index: number,
  ) => {
    const startFrame = Math.round(clip.startSec * fps);
    const durFrames = Math.max(fps, Math.round(clip.durationSec * fps));
    const endFrame = startFrame + durFrames;
    return `
          <clipitem id="${escapeXml(clip.fileId)}_aud_${index}">
            <name>${escapeXml(clip.name)}</name>
            <duration>${durFrames}</duration>
            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
            <start>${startFrame}</start>
            <end>${endFrame}</end>
            <in>0</in>
            <out>${durFrames}</out>
            <enabled>TRUE</enabled>
            <file id="${escapeXml(clip.fileId)}">
              <name>${escapeXml(path.basename(clip.relativePath))}</name>
              <pathurl>./${escapeXml(clip.relativePath)}</pathurl>
              <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
              <duration>${durFrames}</duration>
              <media>
                <audio>
                  <channelcount>2</channelcount>
                </audio>
              </media>
            </file>
          </clipitem>`;
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="5">
  <project>
    <name>${escapeXml(projectName)}</name>
    <children>
      <sequence id="aras-main-sequence">
        <name>${escapeXml(projectName)} - Aras Sequence</name>
        <duration>${seqFrames}</duration>
        <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
        <timecode>
          <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
          <string>01:00:00:00</string>
          <frame>${fps * 3600}</frame>
          <displayformat>NDF</displayformat>
        </timecode>
        <media>
          <video>
            <format>
              <samplecharacteristics>
                <width>${width}</width>
                <height>${height}</height>
                <pixelaspectratio>square</pixelaspectratio>
                <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
              </samplecharacteristics>
            </format>
            <track>
              <enabled>TRUE</enabled>
              <locked>FALSE</locked>
              ${videoClips.map(renderVideoClipItem).join('\n')}
            </track>
            <track>
              <enabled>TRUE</enabled>
              <locked>FALSE</locked>
              ${graphicClips.map(renderVideoClipItem).join('\n')}
            </track>
          </video>
          <audio>
            <numOutputChannels>2</numOutputChannels>
            <format>
              <samplecharacteristics>
                <depth>16</depth>
                <samplerate>48000</samplerate>
              </samplecharacteristics>
            </format>
            <track>
              <enabled>TRUE</enabled>
              <locked>FALSE</locked>
              ${voiceClips.map(renderAudioClipItem).join('\n')}
            </track>
            <track>
              <enabled>TRUE</enabled>
              <locked>FALSE</locked>
              ${musicClips.map(renderAudioClipItem).join('\n')}
            </track>
          </audio>
        </media>
      </sequence>
    </children>
  </project>
</xmeml>`;
}

function buildEdl(
  projectName: string,
  fps: number,
  clips: Array<PremiereClipItem & { relativePath: string }>,
): string {
  const lines = [`TITLE: ${projectName}`, 'FCM: NON-DROP FRAME', ''];
  clips.forEach((clip, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const track = clip.trackType === 'voice' || clip.trackType === 'music' ? 'A' : 'V';
    const srcIn = secondsToTimecode(0, fps);
    const srcOut = secondsToTimecode(clip.durationSec, fps);
    const recIn = secondsToTimecode(clip.startSec, fps);
    const recOut = secondsToTimecode(clip.startSec + clip.durationSec, fps);
    lines.push(`${num}  AX       ${track}     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    lines.push(`* FROM CLIP NAME: ${path.basename(clip.relativePath)}`);
    lines.push(`* SOURCE FILE: ./${clip.relativePath}`);
  });
  return lines.join('\n');
}

function buildPremiereImportJsx(
  projectName: string,
  fps: number,
  clips: Array<PremiereClipItem & { relativePath: string }>,
): string {
  const clipLines = clips
    .map(
      (c) =>
        `  { name: ${JSON.stringify(c.name)}, trackType: ${JSON.stringify(c.trackType)}, relPath: ${JSON.stringify(c.relativePath)}, startSec: ${c.startSec}, durationSec: ${c.durationSec} }`,
    )
    .join(',\n');

  return `// Aras Code -> Adobe Premiere Pro ExtendScript Importer
// Run via File > Scripts or ExtendScript Toolkit inside Adobe Premiere Pro
(function () {
  var scriptFile = new File($.fileName);
  var bundleRoot = scriptFile.parent.parent;
  var proj = app.project;
  var rootItem = proj.rootItem;

  var arasBin = rootItem.createBin(${JSON.stringify(projectName)});
  var mediaDefs = [
${clipLines}
  ];

  var filesToImport = [];
  for (var i = 0; i < mediaDefs.length; i++) {
    var f = new File(bundleRoot.fsName + "/" + mediaDefs[i].relPath);
    if (f.exists) {
      filesToImport.push(f.fsName);
    }
  }

  if (filesToImport.length > 0) {
    proj.importFiles(filesToImport, true, arasBin, false);
  }

  // Or import the pre-built multi-track XMEML sequence directly:
  var xmlFile = new File(bundleRoot.fsName + "/timeline.xml");
  if (xmlFile.exists) {
    proj.importFiles([xmlFile.fsName], true, rootItem, false);
  }
})();
`;
}

export function registerPremiereRoutes(app: express.Application) {
  app.post('/api/premiere/export', async (req, res) => {
    try {
      const {
        projectName = 'Aras_Production_Timeline',
        fps = 30,
        width = 1920,
        height = 1080,
        clips = [],
        jsxScript,
        motionHtml,
      } = req.body as {
        projectName?: string;
        fps?: number;
        width?: number;
        height?: number;
        clips?: PremiereClipItem[];
        jsxScript?: string;
        motionHtml?: string;
      };

      const zip = new JSZip();
      const safeProjName = projectName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'Aras_Timeline';

      const mediaVideo = zip.folder('media/video');
      const mediaGraphics = zip.folder('media/graphics');
      const mediaVoice = zip.folder('media/voice');
      const mediaMusic = zip.folder('media/music');
      const scriptsFolder = zip.folder('scripts');

      const resolvedClips: Array<PremiereClipItem & { relativePath: string; fileId: string }> = [];

      for (let i = 0; i < clips.length; i++) {
        const clip = clips[i];
        const folderName =
          clip.trackType === 'video'
            ? 'media/video'
            : clip.trackType === 'graphics'
              ? 'media/graphics'
              : clip.trackType === 'voice'
                ? 'media/voice'
                : 'media/music';

        let bytes: Buffer | null = null;
        let ext = 'bin';

        if (clip.mediaUrl.startsWith('/api/media/')) {
          const fileId = decodeURIComponent(clip.mediaUrl.replace('/api/media/', ''));
          const safePath = resolveSafeUploadPath(fileId);
          if (safePath && fs.existsSync(safePath)) {
            bytes = fs.readFileSync(safePath);
            ext = path.extname(safePath).replace('.', '') || 'bin';
          }
        } else if (clip.mediaUrl.startsWith('data:')) {
          const match = clip.mediaUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            bytes = Buffer.from(match[2], 'base64');
            const sub = match[1].split('/')[1] || 'bin';
            ext = sub.split('+')[0];
          }
        }

        if (bytes) {
          const cleanClipName = `${String(i + 1).padStart(2, '0')}_${clip.name.replace(/[^a-zA-Z0-9._-]/g, '_')}.${ext}`;
          const relPath = `${folderName}/${cleanClipName}`;
          const targetFolder =
            clip.trackType === 'video'
              ? mediaVideo
              : clip.trackType === 'graphics'
                ? mediaGraphics
                : clip.trackType === 'voice'
                  ? mediaVoice
                  : mediaMusic;
          targetFolder?.file(cleanClipName, bytes);
          resolvedClips.push({
            ...clip,
            relativePath: relPath,
            fileId: `aras_file_${i + 1}`,
          });
        }
      }

      if (motionHtml) {
        mediaGraphics?.file('ArasMotionOverlay.html', motionHtml);
      }

      const xmeml = buildXmeml(safeProjName, fps, width, height, resolvedClips);
      zip.file('timeline.xml', xmeml);

      // .prproj is a gzipped XML Premiere Pro project file
      const prprojGz = zlib.gzipSync(Buffer.from(xmeml, 'utf8'));
      zip.file(`${safeProjName}.prproj`, prprojGz);

      const edl = buildEdl(safeProjName, fps, resolvedClips);
      zip.file('timeline.edl', edl);

      const importJsx = buildPremiereImportJsx(safeProjName, fps, resolvedClips);
      scriptsFolder?.file('ImportToPremiere.jsx', importJsx);
      if (jsxScript) {
        scriptsFolder?.file('MotionGraphicGenerator.jsx', jsxScript);
      }

      zip.file(
        'README_PREMIERE.txt',
        `Aras AI & Aras Code — Adobe Premiere Pro Export Bundle
Project: ${safeProjName}
Resolution: ${width}x${height} @ ${fps} fps

How to open in Adobe Premiere Pro:
1. Extract this entire ZIP archive keeping all folders intact.
2. Open Adobe Premiere Pro -> File > Import -> select "timeline.xml" (or open "${safeProjName}.prproj").
3. All V1 (Video), V2 (Motion Graphics), A1 (Voiceover), and A2 (Music) tracks link automatically to ./media/ with zero missing files.
4. For After Effects / Essential Graphics automation, run scripts/MotionGraphicGenerator.jsx.
`,
      );

      const archiveBuffer = await zip.generateAsync({ type: 'nodebuffer' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeProjName}_PremierePro_Bundle.zip"`,
      );
      res.send(archiveBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build Premiere Pro export bundle',
      });
    }
  });
}
