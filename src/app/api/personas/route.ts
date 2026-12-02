import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const createPersonaSchema = z.object({
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, 'Handle 3-24 karakter (huruf kecil, angka, underscore)'),
  displayName: z.string().trim().min(1, 'Display name wajib diisi').max(50),
  bio: z.string().trim().max(300).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
});

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const personas = await withUserContext(userId, async (client) => {
    const res = await client.query(
      `SELECT id, handle, display_name, bio, avatar_url, created_at
       FROM personas
       WHERE user_id = $1 AND is_active = TRUE
       ORDER BY created_at ASC`,
      [userId]
    );
    return res.rows;
  });

  return NextResponse.json({ personas });
}

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createPersonaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data persona tidak valid' },
        { status: 400 }
      );
    }

    const persona = await withUserContext(userId, async (client) => {
      const handleTaken = await client.query('SELECT id FROM personas WHERE handle = $1', [
        parsed.data.handle,
      ]);
      if (handleTaken.rowCount && handleTaken.rowCount > 0) {
        return null;
      }

      const inserted = await client.query(
        `INSERT INTO personas (user_id, handle, display_name, bio, avatar_url)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, handle, display_name, bio, avatar_url, created_at`,
        [
          userId,
          parsed.data.handle,
          parsed.data.displayName,
          parsed.data.bio ?? null,
          parsed.data.avatarUrl ?? null,
        ]
      );
      return inserted.rows[0];
    });

    if (!persona) {
      return NextResponse.json({ error: 'Handle sudah digunakan' }, { status: 409 });
    }

    return NextResponse.json({ persona }, { status: 201 });
  } catch (err) {
    console.error('Create persona error:', err);
    return NextResponse.json({ error: 'Gagal membuat persona' }, { status: 500 });
  }
}