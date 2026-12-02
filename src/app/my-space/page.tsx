'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Trash2, Lock, Link2, Globe, Plus, Compass } from 'lucide-react';
import type { Persona, Work, WorkVisibility } from '@/types/domain';
import { CreativeStudio } from '@/components/studio/CreativeStudio';

export default function MySpacePage() {
  const [works, setWorks] = useState<Work[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [mediumFilter, setMediumFilter] = useState<string>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('ALL');
  const [showStudio, setShowStudio] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (mediumFilter !== 'ALL') params.set('medium', mediumFilter);
      if (visibilityFilter !== 'ALL') params.set('visibility', visibilityFilter);

      const [worksRes, meRes] = await Promise.all([
        fetch(`/api/works?${params.toString()}`, { cache: 'no-store' }),
        fetch('/api/auth/me', { cache: 'no-store' }),
      ]);

      if (worksRes.status === 401 || meRes.status === 401) {
        setError('Silakan login terlebih dahulu untuk mengakses My Space.');
        setLoading(false);
        return;
      }

      const worksData = await worksRes.json();
      const meData = await meRes.json();

      if (!worksRes.ok) {
        setError(worksData.error ?? 'Gagal memuat daftar karya.');
        setLoading(false);
        return;
      }

      setWorks(worksData.works ?? []);
      setPersonas(
        (meData.personas ?? []).map((p: Record<string, string>) => ({
          id: p.id,
          handle: p.handle,
          displayName: p.display_name,
          bio: p.bio ?? null,
          avatarUrl: p.avatar_url ?? null,
          createdAt: p.created_at,
        }))
      );
    } catch {
      setError('Gagal memuat data ruang personal.');
    } finally {
      setLoading(false);
    }
  }, [mediumFilter, visibilityFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleVisibilityChange = async (workId: string, nextVisibility: WorkVisibility) => {
    setStatusNotice(null);
    try {
      const res = await fetch(`/api/works/${workId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visibility: nextVisibility,
          isDraft: false,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatusNotice(data.error ?? 'Gagal mengubah visibilitas karya.');
        return;
      }

      setStatusNotice(
        nextVisibility === 'PUBLIC'
          ? 'Karya dipublikasikan (bukan draf lagi) dan sudah tampil di Discover.'
          : `Status visibilitas diperbarui menjadi ${nextVisibility}.`
      );
      await loadData();
    } catch {
      setStatusNotice('Kesalahan jaringan saat mengubah visibilitas.');
    }
  };

  const handleDeleteWork = async (workId: string) => {
    setStatusNotice(null);
    try {
      const res = await fetch(`/api/works/${workId}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatusNotice(data.error ?? 'Gagal menghapus karya.');
        return;
      }

      setWorks((prev) => prev.filter((item) => item.id !== workId));
      setStatusNotice('Karya berhasil dihapus.');
    } catch {
      setStatusNotice('Kesalahan jaringan saat menghapus karya.');
    }
  };

  const handleCreateQuickPersona = async () => {
    const handle = prompt('Masukkan handle persona (huruf kecil/angka, 3-24 karakter):');
    if (!handle) return;
    const displayName = prompt('Masukkan display name persona:');
    if (!displayName) return;

    const res = await fetch('/api/personas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle, displayName }),
    });

    if (res.ok) {
      setStatusNotice(`Persona @${handle.trim().toLowerCase()} berhasil dibuat.`);
      await loadData();
    } else {
      const errData = await res.json().catch(() => ({}));
      setStatusNotice(errData.error ?? 'Gagal membuat persona');
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Space</h1>
          <p className="text-sm text-neutral-500">
            Ruang privat untuk menyimpan draf, catatan, dan karya tanpa tekanan publikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 px-3.5 py-2.5 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-900 transition"
          >
            <Compass className="w-4 h-4" />
            Discover
          </Link>

          <button
            type="button"
            onClick={() => setShowStudio((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 px-4 py-2.5 text-sm font-medium hover:opacity-90 transition"
          >
            <Plus className="w-4 h-4" />
            {showStudio ? 'Tutup Studio' : 'Buat Karya Baru'}
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-4 py-3 text-xs text-neutral-700 dark:text-neutral-300">
          {statusNotice}
        </div>
      )}

      {showStudio && (
        <CreativeStudio
          personas={personas}
          onOpenCreatePersona={() => void handleCreateQuickPersona()}
          onWorkSaved={() => void loadData()}
        />
      )}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter Medium"
          value={mediumFilter}
          onChange={(e) => setMediumFilter(e.target.value)}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-sm"
        >
          <option value="ALL">Semua Medium</option>
          <option value="WRITING">Writing</option>
          <option value="DRAWING">Drawing</option>
          <option value="PHOTOGRAPHY">Photography</option>
          <option value="MIXED_MEDIA">Mixed Media</option>
        </select>

        <select
          aria-label="Filter Visibilitas"
          value={visibilityFilter}
          onChange={(e) => setVisibilityFilter(e.target.value)}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-sm"
        >
          <option value="ALL">Semua Visibilitas</option>
          <option value="PRIVATE">Private</option>
          <option value="UNLISTED">Unlisted</option>
          <option value="PUBLIC">Public</option>
        </select>
      </div>

      {/* Daftar Karya */}
      {loading ? (
        <p className="text-sm text-neutral-500">Memuat karya...</p>
      ) : error ? (
        <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-4 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <Link
            href="/auth"
            className="rounded-lg bg-red-700 text-white px-3 py-1.5 text-xs font-medium hover:bg-red-800"
          >
            Ke Halaman Login
          </Link>
        </div>
      ) : works.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 p-8 text-center space-y-2">
          <p className="text-sm font-medium">Belum ada karya di filter ini.</p>
          <p className="text-xs text-neutral-500">
            Klik <strong>Buat Karya Baru</strong> untuk mulai menulis atau menggambar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {works.map((work) => {
            const firstTextBlock = work.contentBlocks.find((b) => b.type === 'text');
            const firstImageBlock = work.contentBlocks.find((b) => b.type === 'image');

            return (
              <article
                key={work.id}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span className="font-medium uppercase tracking-wider">{work.medium}</span>
                    <span>{work.isDraft ? 'Draf' : 'Tersimpan'}</span>
                  </div>

                  <h2 className="font-semibold text-base">
                    {work.title || 'Tanpa Judul'}
                  </h2>

                  {firstImageBlock && firstImageBlock.type === 'image' && (
                    <img
                      src={firstImageBlock.data.url}
                      alt={firstImageBlock.data.altText}
                      className="w-full h-40 object-cover rounded-lg border border-neutral-100 dark:border-neutral-800"
                    />
                  )}

                  {firstTextBlock && firstTextBlock.type === 'text' && (
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 line-clamp-3 whitespace-pre-line">
                      {firstTextBlock.data.html}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-neutral-100 dark:border-neutral-800 gap-2">
                  <div className="flex items-center gap-1.5">
                    {work.visibility === 'PRIVATE' && <Lock className="w-3.5 h-3.5 text-neutral-500" />}
                    {work.visibility === 'UNLISTED' && <Link2 className="w-3.5 h-3.5 text-neutral-500" />}
                    {work.visibility === 'PUBLIC' && <Globe className="w-3.5 h-3.5 text-neutral-500" />}

                    <select
                      aria-label="Ubah visibilitas"
                      value={work.visibility}
                      onChange={(e) =>
                        void handleVisibilityChange(work.id, e.target.value as WorkVisibility)
                      }
                      className="rounded-md border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-xs"
                    >
                      <option value="PRIVATE">Private</option>
                      <option value="UNLISTED">Unlisted</option>
                      <option value="PUBLIC">Public</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteWork(work.id)}
                    aria-label="Hapus karya"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}