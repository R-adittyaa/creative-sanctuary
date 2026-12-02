import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const reactionSchema = z.object({
  reactionType: z.enum(['RESONATE', 'WARMTH', 'INSPIRED', 'PEACE']),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Silakan login untuk memberi apresiasi' }, { status: 401 });
  }

  const { id: workId } = await context.params;
  const body = await req.json();
  const parsed = reactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Jenis reaksi tidak valid' }, { status: 400 });
  }

  try {
    const active = await withUserContext(userId, async (client) => {
      const workCheck = await client.query(
        `SELECT id FROM works WHERE id = $1 AND visibility = 'PUBLIC' AND is_draft = FALSE`,
        [workId]
      );
      if (!workCheck.rowCount) {
        throw new Error('WORK_NOT_FOUND');
      }

      const existing = await client.query(
        `SELECT id FROM reactions WHERE work_id = $1 AND user_id = $2 AND reaction_type = $3`,
        [workId, userId, parsed.data.reactionType]
      );

      if (existing.rowCount && existing.rowCount > 0) {
        await client.query(`DELETE FROM reactions WHERE id = $1`, [existing.rows[0].id]);
        return false;
      }

      await client.query(
        `INSERT INTO reactions (work_id, user_id, reaction_type) VALUES ($1, $2, $3)`,
        [workId, userId, parsed.data.reactionType]
      );
      return true;
    });

    return NextResponse.json({ active });
  } catch (err) {
    if (err instanceof Error && err.message === 'WORK_NOT_FOUND') {
      return NextResponse.json({ error: 'Karya tidak tersedia untuk publik' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Gagal memperbarui apresiasi' }, { status: 500 });
  }
}