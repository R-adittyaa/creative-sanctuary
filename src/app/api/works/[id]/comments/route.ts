    import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const commentSchema = z.object({
  body: z.string().trim().min(1, 'Komentar tidak boleh kosong').max(1000),
  personaId: z.string().uuid().nullable().optional(),
  parentCommentId: z.string().uuid().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Silakan login untuk berkomentar' }, { status: 401 });
  }

  const { id: workId } = await context.params;
  const raw = await req.json();
  const parsed = commentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Komentar tidak valid' },
      { status: 400 }
    );
  }

  try {
    const created = await withUserContext(userId, async (client) => {
      const workRes = await client.query(
        `SELECT id, owner_user_id, allow_comments
         FROM works
         WHERE id = $1 AND visibility = 'PUBLIC' AND is_draft = FALSE`,
        [workId]
      );
      const work = workRes.rows[0];
      if (!work) throw new Error('WORK_NOT_FOUND');
      if (!work.allow_comments) throw new Error('COMMENTS_DISABLED');

      const blocked = await client.query(
        `SELECT 1 FROM user_blocks
         WHERE (blocker_user_id = $1 AND blocked_user_id = $2)
            OR (blocker_user_id = $2 AND blocked_user_id = $1)`,
        [userId, work.owner_user_id]
      );
      if (blocked.rowCount && blocked.rowCount > 0) {
        throw new Error('BLOCKED');
      }

      let validPersonaId: string | null = null;
      if (parsed.data.personaId) {
        const pRes = await client.query(
          `SELECT id FROM personas WHERE id = $1 AND user_id = $2 AND is_active = TRUE`,
          [parsed.data.personaId, userId]
        );
        if (pRes.rowCount) {
          validPersonaId = pRes.rows[0].id;
        }
      }

      const ins = await client.query(
        `INSERT INTO comments (work_id, author_user_id, author_persona_id, parent_comment_id, body)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, work_id, parent_comment_id, body, created_at`,
        [
          workId,
          userId,
          validPersonaId,
          parsed.data.parentCommentId ?? null,
          parsed.data.body,
        ]
      );

      return ins.rows[0];
    });

    return NextResponse.json({ comment: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'WORK_NOT_FOUND') {
        return NextResponse.json({ error: 'Karya tidak ditemukan' }, { status: 404 });
      }
      if (err.message === 'COMMENTS_DISABLED') {
        return NextResponse.json(
          { error: 'Komentar dinonaktifkan oleh kreator karya ini' },
          { status: 403 }
        );
      }
      if (err.message === 'BLOCKED') {
        return NextResponse.json({ error: 'Interaksi tidak tersedia' }, { status: 403 });
      }
    }
    return NextResponse.json({ error: 'Gagal mengirim komentar' }, { status: 500 });
  }
}