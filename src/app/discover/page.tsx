'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Flag, ShieldBan, MessageSquare, Sparkles, Lock } from 'lucide-react';
import type { ContentBlock, MoodTag } from '@/types/domain';

const MOOD_FILTERS: { value: string; label: string }[] = [
  { value: 'ALL', label: 'Semua Mood' },
  { value: 'CALM', label: 'Calm' },
  { value: 'REFLECTIVE', label: 'Reflective' },
  { value: 'DREAMING', label: 'Dreaming' },
  { value: 'NOSTALGIC', label: 'Nostalgic' },
  { value: 'HOPEFUL', label: 'Hopeful' },
  { value: 'INSPIRED', label: 'Inspired' },
  { value: 'CONFUSED', label: 'Confused' },
];

const REACTIONS: { type: 'RESONATE' | 'WARMTH' | 'INSPIRED' | 'PEACE'; label: string }[] = [
  { type: 'RESONATE', label: 'Resonate' },
  { type: 'WARMTH', label: 'Warmth' },
  { type: 'INSPIRED', label: 'Inspired' },
  { type: 'PEACE', label: 'Peace' },
];

interface DiscoverComment {
  id: string;
  workId: string;
  parentCommentId: string | null;
  body: string;
  createdAt: string;
  authorLabel: string;
}

interface DiscoverWork {
  id: string;
  authorUserId: string;
  identityMode: 'ANONYMOUS' | 'PSEUDONYM';
  medium: string;
  title: string | null;
  summary: string | null;
  contentBlocks: ContentBlock[];
  mood: MoodTag | null;
  allowComments: boolean;
  publishedAt: string | null;
  persona: {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
  myReactions: string[];
  comments: DiscoverComment[];
}

export default function DiscoverPage() {
  const [works, setWorks] = useState<DiscoverWork[]>([]);
  const [mood, setMood] = useState<string>('ALL');
  const [medium, setMedium] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<Record<string, string | null>>({});

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (mood !== 'ALL') params.set('mood', mood);
      if (medium !== 'ALL') params.set('medium', medium);

      const res = await fetch(`/api/discover?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setWorks(data.works ?? []);
      } else {
        setNotice(data.error ?? 'Gagal memuat feed');
      }
    } catch {
      setNotice('Koneksi ke server bermasalah');
    } finally {
      setLoading(false);
    }
  }, [mood, medium]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handleToggleReaction = async (
    workId: string,
    reactionType: 'RESONATE' | 'WARMTH' | 'INSPIRED' | 'PEACE'
  ) => {
    setNotice(null);
    const res = await fetch(`/api/works/${workId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reactionType }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error ?? 'Tidak dapat memberi reaksi');
      return;
    }

    setWorks((prev) =>
      prev.map((w) => {
        if (w.id !== workId) return w;
        const next = new Set(w.myReactions);
        if (data.active) {
          next.add(reactionType);
        } else {
          next.delete(reactionType);
        }
        return { ...w, myReactions: Array.from(next) };
      })
    );
  };

  const handleSubmitComment = async (workId: string) => {
    const text = (commentDrafts[workId] ?? '').trim();
    if (!text) return;

    setNotice(null);
    const res = await fetch(`/api/works/${workId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: text,
        parentCommentId: replyTo[workId] ?? null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error ?? 'Gagal mengirim komentar');
      return;
    }

    setCommentDrafts((prev) => ({ ...prev, [workId]: '' }));
    setReplyTo((prev) => ({ ...prev, [workId]: null }));
    void loadFeed();
  };

  const handleBlockAuthor = async (targetUserId: string) => {
    const res = await fetch('/api/safety/block', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId }),
    });
    if (res.ok) {
      setWorks((prev) => prev.filter((w) => w.authorUserId !== targetUserId));
      setNotice('Kreator diblokir. Karya dari akun ini tidak akan muncul lagi.');
    } else {
      const data = await res.json();
      setNotice(data.error ?? 'Gagal memblokir');
    }
  };

  const handleReportWork = async (targetWorkId: string) => {
    const reason = prompt('Tuliskan alasan pelaporan konten ini:');
    if (!reason || reason.trim().length < 3) return;

    const res = await fetch('/api/safety/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetWorkId, reason: reason.trim() }),
    });
    if (res.ok) {
      setNotice('Laporan terkirim ke antrean moderasi. Terima kasih sudah menjaga ruang aman.');
    } else {
      const data = await res.json();
      setNotice(data.error ?? 'Gagal mengirim laporan');
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Discover</h1>
          <p className="text-sm text-neutral-500">
            Jelajahi karya berdasarkan suasana hati dan perspektif—tanpa papan peringkat popularitas.
          </p>
        </div>

        <Link
          href="/my-space"
          className="rounded-xl border border-neutral-200 dark:border-neutral-800 px-3.5 py-2 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-900 transition"
        >
          Ke My Space
        </Link>
      </div>

      {/* Filter Mood & Medium */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {MOOD_FILTERS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMood(m.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                mood === m.value
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter Medium"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs"
          >
            <option value="ALL">Semua Medium</option>
            <option value="WRITING">Writing</option>
            <option value="DRAWING">Drawing</option>
            <option value="PHOTOGRAPHY">Photography</option>
            <option value="MIXED_MEDIA">Mixed Media</option>
          </select>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-4 py-3 text-xs text-neutral-700 dark:text-neutral-300">
          {notice}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-neutral-500">Memuat karya publik...</p>
      ) : works.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 p-8 text-center text-sm text-neutral-500">
          Belum ada karya publik pada filter ini. Coba publikasikan karya di My Space dengan visibilitas <strong>Public</strong>.
        </div>
      ) : (
        <div className="space-y-5">
          {works.map((work) => {
            const topComments = work.comments.filter((c) => !c.parentCommentId);
            const repliesByParent = new Map<string, DiscoverComment[]>();
            for (const c of work.comments) {
              if (c.parentCommentId) {
                if (!repliesByParent.has(c.parentCommentId)) {
                  repliesByParent.set(c.parentCommentId, []);
                }
                repliesByParent.get(c.parentCommentId)!.push(c);
              }
            }

            return (
              <article
                key={work.id}
                className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs text-neutral-500">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        {work.identityMode === 'PSEUDONYM' && work.persona
                          ? `${work.persona.displayName} (@${work.persona.handle})`
                          : 'Anonim'}
                      </span>
                      <span>•</span>
                      <span>{work.medium}</span>
                      {work.mood && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            {work.mood}
                          </span>
                        </>
                      )}
                    </div>

                    {work.title && (
                      <h2 className="text-lg font-semibold tracking-tight pt-1">{work.title}</h2>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleReportWork(work.id)}
                      title="Laporkan karya"
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Laporkan
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBlockAuthor(work.authorUserId)}
                      title="Blokir kreator"
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <ShieldBan className="w-3.5 h-3.5" />
                      Blokir
                    </button>
                  </div>
                </div>

                {/* Isi Blok Karya */}
                <div className="space-y-3">
                  {work.contentBlocks.map((block) => {
                    if (block.type === 'image') {
                      return (
                        <img
                          key={block.id}
                          src={block.data.url}
                          alt={block.data.altText}
                          className="w-full max-h-[420px] object-contain rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950"
                        />
                      );
                    }
                    return (
                      <p
                        key={block.id}
                        className={`text-sm leading-relaxed whitespace-pre-line text-neutral-700 dark:text-neutral-200 ${
                          block.data.variant === 'poetry' ? 'italic pl-3 border-l-2 border-neutral-300 dark:border-neutral-700' : ''
                        }`}
                      >
                        {block.data.html}
                      </p>
                    );
                  })}
                </div>

                {/* Reaksi Apresiasi (Tanpa Counter Angka Kompetitif) */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  {REACTIONS.map((r) => {
                    const active = work.myReactions.includes(r.type);
                    return (
                      <button
                        key={r.type}
                        type="button"
                        onClick={() => void handleToggleReaction(work.id, r.type)}
                        className={`rounded-full px-3 py-1 text-xs border transition ${
                          active
                            ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>

                {/* Komentar & Balasan */}
                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Diskusi ({work.comments.length})</span>
                  </div>

                  {topComments.length > 0 && (
                    <div className="space-y-2.5">
                      {topComments.map((c) => {
                        const childReplies = repliesByParent.get(c.id) ?? [];
                        return (
                          <div key={c.id} className="space-y-1.5">
                            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-950/60 px-3.5 py-2.5 text-xs space-y-1">
                              <div className="flex items-center justify-between text-neutral-500">
                                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                                  {c.authorLabel}
                                </span>
                                {work.allowComments && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyTo((prev) => ({ ...prev, [work.id]: c.id }))
                                    }
                                    className="hover:underline"
                                  >
                                    Balas
                                  </button>
                                )}
                              </div>
                              <p className="text-neutral-700 dark:text-neutral-300 whitespace-pre-line">
                                {c.body}
                              </p>
                            </div>

                            {childReplies.map((rep) => (
                              <div
                                key={rep.id}
                                className="ml-6 rounded-xl border border-neutral-200/80 dark:border-neutral-800/80 px-3 py-2 text-xs space-y-0.5"
                              >
                                <div className="font-medium text-neutral-800 dark:text-neutral-200">
                                  {rep.authorLabel}
                                </div>
                                <p className="text-neutral-600 dark:text-neutral-300 whitespace-pre-line">
                                  {rep.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {work.allowComments ? (
                    <div className="space-y-1.5">
                      {replyTo[work.id] && (
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 px-1">
                          <span>Membalas komentar terpilih</span>
                          <button
                            type="button"
                            onClick={() => setReplyTo((prev) => ({ ...prev, [work.id]: null }))}
                            className="hover:underline"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentDrafts[work.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [work.id]: e.target.value }))
                          }
                          placeholder="Tulis tanggapan yang suportif..."
                          className="flex-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-transparent px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-neutral-400"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSubmitComment(work.id)}
                          className="rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 px-3.5 py-2 text-xs font-medium hover:opacity-90"
                        >
                          Kirim
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                      <Lock className="w-3.5 h-3.5" />
                      Komentar dinonaktifkan oleh kreator.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}