import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import JSZip from 'jszip';
import * as THREE from 'three';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  FileCode2,
  Grid,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Video,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ArasCodeArtifact, EssentialGraphicParam, Language, PremiereClipItem } from '../types';

interface ArasCodeStudioProps {
  artifact: ArasCodeArtifact;
  onAddToPremiere: (clip: Omit<PremiereClipItem, 'id' | 'startSec'>) => void;
  onExportPremiereBundle: (opts?: { jsxScript?: string; motionHtml?: string }) => void;
  lang: Language;
  t: Translations;
}

export const ArasCodeStudio: React.FC<ArasCodeStudioProps> = ({
  artifact,
  onAddToPremiere,
  onExportPremiereBundle,
  lang,
  t,
}) => {
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  // Motion graphics state
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0); // 0..1
  const [alphaBg, setAlphaBg] = useState(false);
  const [recordingWebm, setRecordingWebm] = useState(false);
  const [motionError, setMotionError] = useState<string | null>(null);
  const [paramsList, setParamsList] = useState<EssentialGraphicParam[]>(
    () =>
      artifact.essentialParams && artifact.essentialParams.length > 0
        ? artifact.essentialParams
        : [
            { key: 'titleText', label: 'Main Title', type: 'text', value: artifact.projectTitle || 'Aras Motion' },
            { key: 'primaryColor', label: 'Main Title Color', type: 'color', value: '#FFFFFF' },
            { key: 'accentColor', label: 'Neon & Accent Color', type: 'color', value: '#007A4D' },
            { key: 'speed', label: 'Animation Speed', type: 'number', value: 1, min: 0.25, max: 3, step: 0.05 },
            { key: 'scale', label: 'Scale', type: 'number', value: 1, min: 0.5, max: 2, step: 0.05 },
          ],
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const threeHostRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const isPlayingRef = useRef(true);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const paramsMap = useMemo(() => {
    const obj: Record<string, string | number> = {};
    for (const p of paramsList) {
      obj[p.key] = p.value;
    }
    return obj;
  }, [paramsList]);

  const paramsRef = useRef(paramsMap);
  useEffect(() => {
    paramsRef.current = paramsMap;
  }, [paramsMap]);

  const durationSec = artifact.durationSec || 5;
  const fps = artifact.fps || 60;
  const activeFile = artifact.files[selectedFileIdx] || artifact.files[0];

  // Motion Graphics live execution loop (Canvas2D / GSAP / Three.js)
  useEffect(() => {
    if (artifact.mode !== 'motion') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setMotionError(null);

    type MotionRenderFn = (
      ctx: CanvasRenderingContext2D,
      canvas: HTMLCanvasElement,
      progress: number,
      timeSec: number,
      params: Record<string, string | number>,
      three: typeof THREE,
      gsapLib: typeof gsap,
    ) => void;

    let renderFn: MotionRenderFn | null = null;

    if (artifact.motionScript) {
      try {
        renderFn = new Function(
          'ctx',
          'canvas',
          'progress',
          'timeSec',
          'params',
          'THREE',
          'gsap',
          artifact.motionScript,
        ) as unknown as MotionRenderFn;
      } catch (err) {
        setMotionError(err instanceof Error ? err.message : 'Motion script compile error');
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

    const drawFallbackOrScript = (prog: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const tSec = prog * durationSec;
      const p = paramsRef.current;

      ctx.clearRect(0, 0, w, h);

      if (renderFn) {
        try {
          renderFn(ctx, canvas, prog, tSec, p, THREE, gsap);
          return;
        } catch (err) {
          setMotionError(err instanceof Error ? err.message : 'Motion runtime error');
        }
      }

      // Clean geometric vector render using live Essential Graphics params
      const title = String(p.titleText || artifact.projectTitle || 'Aras Motion');
      const primary = String(p.primaryColor || '#FFFFFF');
      const accent = String(p.accentColor || '#007A4D');
      const scale = Number(p.scale || 1);

      const ease = 1 - Math.pow(1 - Math.min(1, prog * 2.2), 3);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(scale, scale);

      // Accent river-wave line
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const waveW = 460 * ease;
      for (let x = -waveW / 2; x <= waveW / 2; x += 6) {
        const y = 52 + Math.sin(x * 0.025 + tSec * 3) * 8;
        if (x === -waveW / 2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Title
      ctx.globalAlpha = ease;
      ctx.fillStyle = primary;
      ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 0, (1 - ease) * 30 - 8);
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (isPlayingRef.current) {
        const speed = Number(paramsRef.current.speed || 1);
        const next = (progressRef.current + (dt * speed) / durationSec) % 1;
        progressRef.current = next;
        setProgress(next);
      }
      drawFallbackOrScript(progressRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [artifact.mode, artifact.motionScript, artifact.projectTitle, durationSec]);

  const handleCopy = async () => {
    const content = activeFile?.content || artifact.jsxScript || '';
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadZip = async () => {
    const zip = new JSZip();
    for (const file of artifact.files) {
      zip.file(file.path, file.content);
    }
    if (artifact.jsxScript && !artifact.files.some((f) => f.path.endsWith('.jsx'))) {
      zip.file('MotionGraphic.jsx', artifact.jsxScript);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.projectTitle.replace(/[^a-zA-Z0-9_-]/g, '_') || 'aras_code'}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMogrt = async () => {
    // A .mogrt Motion Graphics Template is a ZIP package containing definition.json + project asset
    const zip = new JSZip();
    zip.file(
      'definition.json',
      JSON.stringify(
        {
          name: artifact.projectTitle,
          author: 'Aras Code Motion Studio',
          fps,
          width: artifact.width || 1920,
          height: artifact.height || 1080,
          durationSec,
          properties: paramsList,
        },
        null,
        2,
      ),
    );
    if (artifact.jsxScript) {
      zip.file('template.jsx', artifact.jsxScript);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.projectTitle.replace(/[^a-zA-Z0-9_-]/g, '_') || 'ArasTemplate'}.mogrt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportWebmAlpha = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRecordingWebm(true);
    try {
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);

      const stream = canvas.captureStream(fps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${artifact.projectTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}_alpha.webm`;
        a.click();

        // Also convert to base64 data URL so it can be added straight to Premiere Pro Bundle!
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            onAddToPremiere({
              name: `${artifact.projectTitle}_Overlay`,
              trackType: 'graphics',
              mediaUrl: reader.result,
              mimeType,
              durationSec,
            });
          }
        };
        reader.readAsDataURL(blob);
        setRecordingWebm(false);
      };

      recorder.start();
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, durationSec * 1000);
    } catch {
      setRecordingWebm(false);
    }
  };

  const formatTimecode = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const f = Math.floor((sec % 1) * fps);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  };

  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white overflow-hidden">
      {/* Studio Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#ECECEC] bg-[#FAFAFA]">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileCode2 className="w-4 h-4 text-[#007A4D] shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#0D0D0D] truncate">
              {artifact.projectTitle}
            </div>
            <div className="text-[11px] text-[#737373] truncate">
              {artifact.framework}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-medium text-[#171717] transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#007A4D]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? t.copied : t.copyCode}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-medium text-[#171717] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadZip}</span>
          </button>

          {artifact.mode === 'motion' && (
            <>
              {artifact.jsxScript && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadText(
                      `${artifact.projectTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.jsx`,
                      artifact.jsxScript || '',
                    )
                  }
                  className="flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-medium text-[#171717] transition-colors"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{t.exportJsx}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadMogrt}
                className="flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-medium text-[#171717] transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t.exportMogrt}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onExportPremiereBundle({
                    jsxScript: artifact.jsxScript,
                    motionHtml: artifact.entryHtml,
                  })
                }
                className="flex items-center gap-1.5 rounded-lg bg-[#007A4D] hover:bg-[#006640] px-3 py-1.5 text-xs font-medium text-white transition-colors"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>{t.exportPremiere}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Split View: Code Left + Live Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: File Explorer + Dark Code Editor */}
        <div className="lg:col-span-6 border-b lg:border-b-0 lg:border-e border-[#ECECEC] bg-[#141618] text-[#E8EAED] flex flex-col">
          <div className="flex items-center gap-1 overflow-x-auto px-2.5 py-2 border-b border-white/10 bg-[#1B1E21]">
            {artifact.files.map((file, idx) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedFileIdx(idx)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono whitespace-nowrap transition-colors ${
                  idx === selectedFileIdx
                    ? 'bg-white/12 text-white font-medium'
                    : 'text-[#9BA1A6] hover:text-white hover:bg-white/5'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-auto max-h-[380px] text-[#D4D4D4] dir-ltr text-left">
            <code>{activeFile?.content || ''}</code>
          </pre>
        </div>

        {/* Right: Live Software Sandbox OR Live Motion Composition Preview */}
        <div className="lg:col-span-6 bg-white flex flex-col justify-between p-4">
          {artifact.mode === 'software' ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#0D0D0D]">
                  {t.livePreview}
                </span>
                <span className="text-[11px] font-mono text-[#737373]">
                  Sandboxed Runtime
                </span>
              </div>
              <iframe
                title={artifact.projectTitle}
                sandbox="allow-scripts"
                srcDoc={
                  artifact.entryHtml ||
                  artifact.files.find((f) => f.path.endsWith('.html'))?.content ||
                  '<p style="font-family:sans-serif;padding:24px;">Preview ready in ZIP export.</p>'
                }
                className="w-full h-[350px] rounded-xl border border-[#E5E5E5] bg-white"
              />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Preview Top Bar */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0D0D0D]">
                  {t.livePreview}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAlphaBg((v) => !v)}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium border transition-colors ${
                      alphaBg
                        ? 'bg-[#007A4D]/10 text-[#007A4D] border-[#007A4D]/30'
                        : 'bg-[#F5F5F5] text-[#525252] border-[#E5E5E5]'
                    }`}
                  >
                    <Grid className="w-3 h-3" />
                    <span>{alphaBg ? t.alphaBackground : t.solidBackground}</span>
                  </button>
                  <span className="text-[11px] font-mono text-[#737373] tabular-nums">
                    {fps} FPS · {artifact.height || 1080}p
                  </span>
                </div>
              </div>

              {/* Canvas Viewport */}
              <div
                ref={threeHostRef}
                className={`relative rounded-xl overflow-hidden border border-[#E5E5E5] aspect-video flex items-center justify-center ${
                  alphaBg ? 'alpha-checkerboard' : 'bg-[#0D1112]'
                }`}
              >
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  className="w-full h-full object-contain"
                />
                {motionError && (
                  <div className="absolute bottom-2 inset-x-2 rounded-lg bg-red-950/90 text-red-100 px-3 py-1.5 text-[11px] font-mono">
                    {motionError}
                  </div>
                )}
              </div>

              {/* Timeline Scrubber */}
              <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#525252] tabular-nums">
                  <span>{formatTimecode(progress * durationSec)}</span>
                  <span className="text-[#737373]">
                    {lang === 'fa' ? 'مدت تایم‌لاین' : 'TIMELINE DURATION'}
                  </span>
                  <span>{formatTimecode(durationSec)}</span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={progress}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    progressRef.current = v;
                    setProgress(v);
                  }}
                  className="w-full accent-[#007A4D] cursor-pointer"
                />

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        progressRef.current = 0;
                        setProgress(0);
                      }}
                      className="p-1.5 rounded-lg hover:bg-[#ECECEC] text-[#525252]"
                      aria-label="Jump to start"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((v) => !v)}
                      className="w-8 h-8 rounded-full bg-[#007A4D] hover:bg-[#006640] text-white flex items-center justify-center transition-colors"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        progressRef.current = 1;
                        setProgress(1);
                        setIsPlaying(false);
                      }}
                      className="p-1.5 rounded-lg hover:bg-[#ECECEC] text-[#525252]"
                      aria-label="Jump to end"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        progressRef.current = 0;
                        setProgress(0);
                        setIsPlaying(true);
                      }}
                      className="p-1.5 rounded-lg hover:bg-[#ECECEC] text-[#525252]"
                      aria-label="Restart"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportWebmAlpha}
                    disabled={recordingWebm}
                    className="flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-white hover:bg-[#F5F5F5] px-2.5 py-1.5 text-xs font-medium text-[#0D0D0D] transition-colors"
                  >
                    <Video className="w-3.5 h-3.5 text-[#007A4D]" />
                    <span>
                      {recordingWebm
                        ? lang === 'fa'
                          ? 'در حال رندر...'
                          : 'Rendering WebM...'
                        : t.exportWebmAlpha}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Essential Graphics Parameters Bar (Motion mode) */}
      {artifact.mode === 'motion' && paramsList.length > 0 && (
        <div className="border-t border-[#ECECEC] bg-[#FAFAFA] px-4 py-3">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-[#0D0D0D]">
              {t.essentialGraphics}
            </span>
            <span className="text-[11px] text-[#737373]">
              Adobe Premiere Pro Essential Graphics
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {paramsList.map((param, idx) => (
              <div
                key={param.key}
                className="rounded-xl border border-[#E5E5E5] bg-white px-3 py-2"
              >
                <label className="block text-[11px] text-[#737373] mb-1">
                  {param.label}
                </label>
                {param.type === 'color' ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[#171717]">
                      {String(param.value)}
                    </span>
                    <input
                      type="color"
                      value={String(param.value)}
                      onChange={(e) => {
                        const next = [...paramsList];
                        next[idx] = { ...param, value: e.target.value };
                        setParamsList(next);
                      }}
                      className="w-7 h-7 rounded border border-[#E2E2E2] cursor-pointer"
                    />
                  </div>
                ) : param.type === 'number' ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={param.min ?? 0}
                      max={param.max ?? 10}
                      step={param.step ?? 0.1}
                      value={Number(param.value)}
                      onChange={(e) => {
                        const next = [...paramsList];
                        next[idx] = { ...param, value: Number(e.target.value) };
                        setParamsList(next);
                      }}
                      className="flex-1 accent-[#007A4D]"
                    />
                    <span className="text-xs font-mono tabular-nums text-[#171717]">
                      {param.value}
                    </span>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={String(param.value)}
                    onChange={(e) => {
                      const next = [...paramsList];
                      next[idx] = { ...param, value: e.target.value };
                      setParamsList(next);
                    }}
                    className="w-full text-xs text-[#0D0D0D] bg-transparent border-b border-[#E5E5E5] focus:border-[#007A4D] focus:outline-none py-0.5"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
