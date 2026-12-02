'use client';

import React, { useState } from 'react';
import { Type, ImagePlus, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import type { ContentBlock } from '@/types/domain';

interface MixedMediaEditorProps {
  blocks: ContentBlock[];
  onChangeBlocks: (next: ContentBlock[]) => void;
}

export function MixedMediaEditor({ blocks, onChangeBlocks }: MixedMediaEditorProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const addTextBlock = () => {
    const next: ContentBlock = {
      id: `block-text-${crypto.randomUUID()}`,
      type: 'text',
      data: {
        html: '',
        variant: 'prose',
      },
    };
    onChangeBlocks([...blocks, next]);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();

      if (!res.ok) {
        setUploadError(data.error ?? 'Gagal mengunggah gambar');
        return;
      }

      const nextBlock: ContentBlock = {
        id: `block-img-${crypto.randomUUID()}`,
        type: 'image',
        data: {
          mediaId: '',
          url: data.url,
          altText: file.name,
          caption: '',
        },
      };
      onChangeBlocks([...blocks, nextBlock]);
    } catch {
      setUploadError('Kesalahan jaringan saat mengunggah gambar');
    } finally {
      setUploading(false);
    }
  };

  const updateTextBlock = (id: string, html: string, variant?: 'prose' | 'poetry') => {
    onChangeBlocks(
      blocks.map((b) => {
        if (b.id !== id || b.type !== 'text') return b;
        return {
          ...b,
          data: {
            ...b.data,
            html,
            variant: variant ?? b.data.variant,
          },
        };
      })
    );
  };

  const updateImageCaption = (id: string, caption: string) => {
    onChangeBlocks(
      blocks.map((b) => {
        if (b.id !== id || b.type !== 'image') return b;
        return {
          ...b,
          data: {
            ...b.data,
            caption,
          },
        };
      })
    );
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChangeBlocks(copy);
  };

  const removeBlock = (id: string) => {
    onChangeBlocks(blocks.filter((b) => b.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addTextBlock}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            <Type className="w-3.5 h-3.5" />
            Tambah Blok Teks
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 px-3 py-1.5 text-xs font-medium cursor-pointer hover:opacity-90">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{uploading ? 'Mengunggah...' : 'Unggah Gambar'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={uploading}
              onChange={(e) => void handleUploadImage(e)}
              className="hidden"
            />
          </label>
        </div>

        <span className="text-[11px] text-neutral-500">Maks 3 MB • JPG, PNG, WebP, GIF</span>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          {uploadError}
        </div>
      )}

      {blocks.length === 0 ? (
        <p className="text-xs text-neutral-500 text-center py-6">
          Belum ada blok. Klik <strong>Tambah Blok Teks</strong> atau <strong>Unggah Gambar</strong> untuk menyusun karya campuran.
        </p>
      ) : (
        <div className="space-y-3">
          {blocks.map((block, idx) => (
            <div
              key={block.id}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-950/40 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="font-medium uppercase tracking-wider">
                  Blok #{idx + 1} • {block.type}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    aria-label="Naikkan blok"
                    className="p-1 rounded hover:bg-neutral-200/60 dark:hover:bg-neutral-800 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    aria-label="Turunkan blok"
                    className="p-1 rounded hover:bg-neutral-200/60 dark:hover:bg-neutral-800 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    aria-label="Hapus blok"
                    className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {block.type === 'text' ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => updateTextBlock(block.id, block.data.html, 'prose')}
                      className={`px-2 py-0.5 rounded border ${
                        block.data.variant === 'prose'
                          ? 'border-neutral-900 font-medium dark:border-white'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      Prosa
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTextBlock(block.id, block.data.html, 'poetry')}
                      className={`px-2 py-0.5 rounded border ${
                        block.data.variant === 'poetry'
                          ? 'border-neutral-900 font-medium dark:border-white'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      Puisi
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={block.data.html}
                    onChange={(e) => updateTextBlock(block.id, e.target.value)}
                    placeholder="Tulis bagian narasi atau bait puisi..."
                    className={`w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3 text-sm ${
                      block.data.variant === 'poetry' ? 'italic' : ''
                    }`}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <img
                    src={block.data.url}
                    alt={block.data.altText}
                    className="w-full max-h-64 object-contain rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="text"
                    value={block.data.caption ?? ''}
                    onChange={(e) => updateImageCaption(block.id, e.target.value)}
                    placeholder="Keterangan gambar (opsional)..."
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}