'use client';

import React from 'react';
import { Ghost, UserCheck, Plus } from 'lucide-react';
import type { IdentityMode, Persona } from '@/types/domain';

interface IdentitySelectorProps {
  mode: IdentityMode;
  personas: Persona[];
  selectedPersonaId: string | null;
  onChangeMode: (mode: IdentityMode) => void;
  onSelectPersona: (personaId: string) => void;
  onOpenCreatePersona: () => void;
}

export function IdentitySelector({
  mode,
  personas,
  selectedPersonaId,
  onChangeMode,
  onSelectPersona,
  onOpenCreatePersona,
}: IdentitySelectorProps) {
  const activePersona = personas.find((p) => p.id === selectedPersonaId) ?? personas[0] ?? null;

  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
          Identitas Publikasi
        </span>
        <span className="text-xs text-neutral-500">
          {mode === 'ANONYMOUS'
            ? 'Tanpa nama/persona publik'
            : activePersona
            ? `Tampil sebagai @${activePersona.handle}`
            : 'Pilih persona'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChangeMode('ANONYMOUS')}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            mode === 'ANONYMOUS'
              ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
          }`}
        >
          <Ghost className="w-4 h-4 shrink-0" />
          <span>Anonymous</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onChangeMode('PSEUDONYM');
            if (!selectedPersonaId && personas[0]) {
              onSelectPersona(personas[0].id);
            }
          }}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            mode === 'PSEUDONYM'
              ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>Persona</span>
        </button>
      </div>

      {mode === 'PSEUDONYM' && (
        <div className="pt-1 space-y-2">
          {personas.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {personas.map((persona) => {
                const isSelected = (selectedPersonaId ?? personas[0]?.id) === persona.id;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => onSelectPersona(persona.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                      isSelected
                        ? 'border-neutral-900 bg-neutral-100 text-neutral-900 dark:border-neutral-200 dark:bg-neutral-800 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {persona.displayName} <span className="opacity-60">@{persona.handle}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-neutral-500">Belum ada persona samaran.</p>
          )}

          <button
            type="button"
            onClick={onOpenCreatePersona}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:underline pt-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat persona baru
          </button>
        </div>
      )}
    </div>
  );
}