'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, UserPlus, AlertTriangle } from 'lucide-react';
import type { Persona } from '@/types/domain';

interface AccountInfo {
  id: string;
  email: string;
  is_minor: boolean;
  default_visibility: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!res.ok) {
        setAccount(null);
        setPersonas([]);
        setLoading(false);
        return;
      }
      const data = await res.json();
      setAccount(data.user ?? null);
      setPersonas(
        (data.personas ?? []).map((p: Record<string, string>) => ({
          id: p.id,
          handle: p.handle,
          displayName: p.display_name,
          bio: p.bio ?? null,
          avatarUrl: p.avatar_url ?? null,
          createdAt: p.created_at,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleCreatePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: handle.trim().toLowerCase(),
          displayName: displayName.trim(),
          bio: bio.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error ?? 'Gagal membuat persona');
      } else {
        setHandle('');
        setDisplayName('');
        setBio('');
        setNotice(`Persona @${data.persona.handle} berhasil dibuat.`);
        await loadProfile();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePersona = async (personaId: string) => {
    setNotice(null);
    const res = await fetch(`/api/personas/${personaId}`, { method: 'DELETE' });
    if (res.ok) {
      setNotice('Persona dihapus.');
      await loadProfile();
    } else {
      const data = await res.json().catch(() => ({}));
      setNotice(data.error ?? 'Gagal menghapus persona');
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = confirm(
      'Hapus akun secara permanen? Semua persona, draf, dan karya milik akun ini akan ikut terhapus.'
    );
    if (!confirmed) return;

    const res = await fetch('/api/account', { method: 'DELETE' });
    if (res.ok) {
      router.push('/auth');
      router.refresh();
    } else {
      setNotice('Gagal menghapus akun.');
    }
  };

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-sm text-neutral-500">Memuat profil & persona...</p>
      </main>
    );
  }

  if (!account) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Profile & Personas</h1>
        <p className="text-sm text-neutral-500">
          Silakan login terlebih dahulu untuk mengelola persona dan pengaturan akun.
        </p>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile & Personas</h1>
        <p className="text-sm text-neutral-500">
          Kelola identitas samaran terpisah untuk berbagai mode ekspresi tanpa mengekspos akun utama.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-3 text-xs text-neutral-700 dark:text-neutral-300">
          {notice}
        </div>
      )}

      {/* Buat Persona Baru */}
      <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4" />
          <h2 className="text-base font-semibold">Buat Persona Baru</h2>
        </div>

        <form onSubmit={(e) => void handleCreatePersona(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-neutral-500">Handle (huruf kecil, angka, _)</label>
            <input
              type="text"
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="penyair_malam"
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-neutral-500">Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Catatan Malam"
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs text-neutral-500">Bio Singkat (Opsional)</label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Fragmen puisi, sketsa hujan, dan refleksi sunyi."
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 px-4 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Menyimpan...' : 'Tambah Persona'}
            </button>
          </div>
        </form>
      </section>

      {/* Daftar Persona Aktif */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Persona Aktif ({personas.length})</h2>
        {personas.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Belum ada persona samaran. Kamu tetap bisa memublikasikan karya dalam mode <strong>Anonymous</strong>.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {personas.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="font-medium text-sm">{p.displayName}</div>
                  <div className="text-xs text-neutral-500">@{p.handle}</div>
                  {p.bio && <p className="text-xs text-neutral-600 dark:text-neutral-300 pt-1">{p.bio}</p>}
                </div>

                <button
                  type="button"
                  onClick={() => void handleDeletePersona(p.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Informasi Akun & Hapus Akun */}
      <section className="rounded-2xl border border-red-200 dark:border-red-900/40 bg-white dark:bg-neutral-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
          <AlertTriangle className="w-4 h-4" />
          <h2 className="text-base font-semibold">Akun & Penghapusan Data</h2>
        </div>
        <p className="text-xs text-neutral-500">
          Email akun privat: <span className="font-medium text-neutral-700 dark:text-neutral-300">{account.email}</span> • Visibilitas default: {account.default_visibility}
        </p>
        <button
          type="button"
          onClick={() => void handleDeleteAccount()}
          className="rounded-xl border border-red-300 dark:border-red-800 px-4 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
        >
          Hapus Akun Permanen
        </button>
      </section>
    </main>
  );
}