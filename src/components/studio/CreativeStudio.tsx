'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Feather,
  Palette,
  Layers,
  Save,
  Send,
  Eraser,
  RotateCcw,
  CheckCircle2,
  Lock,
  Link2,
  Globe,
} from 'lucide-react';
import type { ContentBlock, IdentityMode, MoodTag, Persona, WorkVisibility } from '@/types/domain';
import { IdentitySelector } from './IdentitySelector';
import { MixedMediaEditor } from './MixedMediaEditor';

const MOODS: { value: MoodTag; label: string }[] = [
  { value: 'CALM', label: 'Calm' },
  { value: 'REFLECTIVE', label: 'Reflective' },
  { value: 'DREAMING', label: 'Dreaming' },
  { value: 'NOSTALGIC', label: 'Nostalgic' },
  { value: 'HOPEFUL', label: 'Hopeful' },
  { value: 'INSPIRED', label: 'Inspired' },
  { value: 'CONFUSED', label: 'Confused' },
];

const COLORS = ['#171717', '#dc2626', '#2563eb', '#059669', '#d97706', '#7c3aed', '#ffffff'];

interface CreativeStudioProps {
  personas: Persona[];
  onOpenCreatePersona: () => void;
  onWorkSaved?: () => void;
}

export function CreativeStudio({
  personas,
  onOpenCreatePersona,
  onWorkSaved,
}: CreativeStudioProps) {
  const [medium, setMedium] = useState<'WRITING' | 'DRAWING' | 'MIXED_MEDIA'>('WRITING');
  const [writingVariant, setWritingVariant] = useState<'prose' | 'poetry'>('prose');
  const [title, setTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [mixedBlocks, setMixedBlocks] = useState<ContentBlock[]>([]);
  const [mood, setMood] = useState<MoodTag | ''>('REFLECTIVE');
  const [visibility, setVisibility] = useState<WorkVisibility>('PRIVATE');
  const [identityMode, setIdentityMode] = useState<IdentityMode>('ANONYMOUS');
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(
    personas[0]?.id ?? null
  );
  const [allowComments, setAllowComments] = useState(true);

  const [workId, setWorkId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // State Drawing Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [brushColor, setBrushColor] = useState('#171717');
  const [brushSize, setBrushSize] = useState(4);
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');

  useEffect(() => {
    if (medium !== 'DRAWING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Isi latar putih agar hasil ekspor PNG tidak transparan gelap
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [medium]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { x, y } = getPointerPos(e);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : brushColor;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    canvasRef.current?.releasePointerCapture(e.pointerId);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const buildContentBlocks = (): ContentBlock[] => {
    if (medium === 'WRITING') {
      return [
        {
          id: 'block-text-1',
          type: 'text',
          data: {
            html: textBody,
            variant: writingVariant,
          },
        },
      ];
    }

    if (medium === 'MIXED_MEDIA') {
      return mixedBlocks;
    }

    const dataUrl = canvasRef.current?.toDataURL('image/png') ?? '';
    return [
      {
        id: 'block-drawing-1',
        type: 'image',
        data: {
          mediaId: '',
          url: dataUrl,
          altText: title.trim() || 'Karya gambar di kanvas',
        },
      },
    ];
  };

  const persistWork = useCallback(
    async (publishNow: boolean) => {
      if (identityMode === 'PSEUDONYM' && !selectedPersonaId && personas[0]) {
        setSelectedPersonaId(personas[0].id);
      }

      const targetVisibility: WorkVisibility = publishNow
        ? visibility === 'PRIVATE'
          ? 'PUBLIC'
          : visibility
        : visibility;

      setSaveStatus('saving');
      setFeedbackMessage(null);

      try {
        const res = await fetch('/api/works', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: workId ?? undefined,
            identityMode,
            personaId:
              identityMode === 'PSEUDONYM' ? selectedPersonaId ?? personas[0]?.id ?? null : null,
            visibility: targetVisibility,
            medium,
            title: title.trim() || null,
            contentBlocks: buildContentBlocks(),
            mood: mood || null,
            allowComments,
            isDraft: !publishNow,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setSaveStatus('error');
          setFeedbackMessage(data.error ?? 'Gagal menyimpan karya');
          return;
        }

        if (data.work?.id) {
          setWorkId(data.work.id);
        }
        setSaveStatus('saved');
        setFeedbackMessage(
          publishNow
            ? `Karya tersimpan dengan status ${targetVisibility}.`
            : 'Draf tersimpan aman ke ruang personal.'
        );
        onWorkSaved?.();
      } catch {
        setSaveStatus('error');
        setFeedbackMessage('Koneksi ke server bermasalah');
      }
    },
    [
      allowComments,
      identityMode,
      medium,
      mixedBlocks,
      mood,
      onWorkSaved,
      personas,
      selectedPersonaId,
      textBody,
      title,
      visibility,
      workId,
      writingVariant,
    ]
  );

  // Autosave draf tulisan setiap 2.5 detik jika ada perubahan konten
  useEffect(() => {
    if (medium !== 'WRITING') return;
    if (!title.trim() && !textBody.trim()) return;

    const timer = setTimeout(() => {
      void persistWork(false);
    }, 2500);

    return () => clearTimeout(timer);
  }, [medium, title, textBody, persistWork]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Area Utama Kanvas / Editor */}
      <div className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMedium('WRITING')}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                medium === 'WRITING'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Feather className="w-4 h-4" />
              Writing
            </button>
            <button
              type="button"
              onClick={() => setMedium('DRAWING')}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                medium === 'DRAWING'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Palette className="w-4 h-4" />
              Drawing
            </button>
            <button
              type="button"
              onClick={() => setMedium('MIXED_MEDIA')}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                medium === 'MIXED_MEDIA'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Layers className="w-4 h-4" />
              Mixed Media
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-500">
            {saveStatus === 'saving' && <span>Menyimpan...</span>}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Tersimpan
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="text-red-600 dark:text-red-400">Gagal simpan</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul karya (opsional)..."
            className="w-full bg-transparent text-xl font-semibold tracking-tight focus:outline-none placeholder:text-neutral-400"
          />

          {medium === 'WRITING' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral-500">Gaya:</span>
                <button
                  type="button"
                  onClick={() => setWritingVariant('prose')}
                  className={`px-2.5 py-1 rounded-md border ${
                    writingVariant === 'prose'
                      ? 'border-neutral-900 bg-neutral-100 dark:border-neutral-200 dark:bg-neutral-800 font-medium'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Prosa / Refleksi
                </button>
                <button
                  type="button"
                  onClick={() => setWritingVariant('poetry')}
                  className={`px-2.5 py-1 rounded-md border ${
                    writingVariant === 'poetry'
                      ? 'border-neutral-900 bg-neutral-100 dark:border-neutral-200 dark:bg-neutral-800 font-medium'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Puisi / Bait
                </button>
              </div>

              <textarea
                value={textBody}
                onChange={(e) => setTextBody(e.target.value)}
                rows={14}
                placeholder={
                  writingVariant === 'poetry'
                    ? 'Tulis bait demi bait tanpa harus sempurna...'
                    : 'Tuangkan pikiran, catatan, atau cerita kamu di sini...'
                }
                className={`w-full resize-y rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 p-4 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-neutral-400 ${
                  writingVariant === 'poetry' ? 'italic tracking-wide' : ''
                }`}
              />
            </div>
          ) : medium === 'MIXED_MEDIA' ? (
            <MixedMediaEditor blocks={mixedBlocks} onChangeBlocks={setMixedBlocks} />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5">
                <div className="flex items-center gap-1.5">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Warna ${color}`}
                      onClick={() => {
                        setTool('brush');
                        setBrushColor(color);
                      }}
                      style={{ backgroundColor: color }}
                      className={`w-6 h-6 rounded-full border border-neutral-300 ${
                        tool === 'brush' && brushColor === color
                          ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white'
                          : ''
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTool(tool === 'eraser' ? 'brush' : 'eraser')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs border ${
                      tool === 'eraser'
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Eraser
                  </button>

                  <label className="flex items-center gap-1.5 text-xs text-neutral-500">
                    <span>Tebal</span>
                    <input
                      type="range"
                      min={1}
                      max={24}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-20"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Bersihkan
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white">
                <canvas
                  ref={canvasRef}
                  width={800}
                  height={460}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="w-full h-auto touch-none cursor-crosshair block"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Panel Kontrol Privasi, Mood & Publikasi */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
          <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            Mood Karya (Opsional)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMood(mood === m.value ? '' : m.value)}
                className={`rounded-full px-3 py-1 text-xs border transition ${
                  mood === m.value
                    ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
          <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
            Visibilitas (Default: Private)
          </span>

          <div className="space-y-2">
            {(
              [
                { value: 'PRIVATE', label: 'Private', desc: 'Hanya kamu yang bisa melihat', icon: Lock },
                { value: 'UNLISTED', label: 'Unlisted', desc: 'Hanya lewat tautan khusus', icon: Link2 },
                { value: 'PUBLIC', label: 'Public', desc: 'Tampil di ruang komunitas', icon: Globe },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setVisibility(opt.value)}
                  className={`w-full flex items-start gap-3 rounded-lg border p-2.5 text-left transition ${
                    visibility === opt.value
                      ? 'border-neutral-900 bg-neutral-50 dark:border-white dark:bg-neutral-800/70'
                      : 'border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium">{opt.label}</div>
                    <div className="text-xs text-neutral-500">{opt.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400 pt-1">
            <input
              type="checkbox"
              checked={allowComments}
              onChange={(e) => setAllowComments(e.target.checked)}
              className="rounded border-neutral-300"
            />
            <span>Izinkan komentar pada karya ini</span>
          </label>
        </div>

        {visibility !== 'PRIVATE' && (
          <IdentitySelector
            mode={identityMode}
            personas={personas}
            selectedPersonaId={selectedPersonaId}
            onChangeMode={setIdentityMode}
            onSelectPersona={setSelectedPersonaId}
            onOpenCreatePersona={onOpenCreatePersona}
          />
        )}

        {feedbackMessage && (
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3.5 py-2.5 text-xs text-neutral-700 dark:text-neutral-300">
            {feedbackMessage}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => void persistWork(false)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 px-4 py-2.5 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
          >
            <Save className="w-4 h-4" />
            Simpan Draf
          </button>

          <button
            type="button"
            onClick={() => void persistWork(true)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 px-4 py-2.5 text-sm font-medium hover:opacity-90 transition"
          >
            <Send className="w-4 h-4" />
            {visibility === 'PRIVATE' ? 'Simpan Privat' : 'Publikasikan'}
          </button>
        </div>
      </div>
    </div>
  );
}