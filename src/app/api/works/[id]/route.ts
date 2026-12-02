import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const patchWorkSchema = z.object({
  visibility: z.enum(['PRIVATE', 'UNLISTED', 'PUBLIC']).optional(),
  revokeUnlistedLink: z.boolean().optional(),
  isDraft: z.boolean().optional(),
  allowComments: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchWorkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data pembaruan tidak valid' }, { status: 400 });
  }

  const updated = await withUserContext(userId, async (client) => {
    const existingRes = await client.query(
      'SELECT * FROM works WHERE id = $1 AND owner_user_id = $2',
      [id, userId]
    );
    const existing = existingRes.rows[0];
    if (!existing) return null;

    const nextVisibility = parsed.data.visibility ?? existing.visibility;
    const nextIsDraft = parsed.data.isDraft ?? existing.is_draft;
    const nextAllowComments = parsed.data.allowComments ?? existing.allow_comments;

    let nextUnlistedToken = existing.unlisted_token;
    if (nextVisibility === 'UNLISTED') {
      if (parsed.data.revokeUnlistedLink || !nextUnlistedToken) {
        nextUnlistedToken = crypto.randomBytes(18).toString('base64url');
      }
    } else if (parsed.data.revokeUnlistedLink) {
      nextUnlistedToken = null;
    }

    const nextPublishedAt =
      !nextIsDraft && nextVisibility !== 'PRIVATE'
        ? existing.published_at ?? new Date().toISOString()
        : nextVisibility === 'PRIVATE'
        ? null
        : existing.published_at;

    const res = await client.query(
      `UPDATE works
       SET visibility = $1,
           unlisted_token = $2,
           is_draft = $3,
           allow_comments = $4,
           published_at = $5,
           updated_at = NOW()
       WHERE id = $6 AND owner_user_id = $7
       RETURNING *`,
      [
        nextVisibility,
        nextUnlistedToken,
        nextIsDraft,
        nextAllowComments,
        nextPublishedAt,
        id,
        userId,
      ]
    );
    return res.rows[0];
  });

  if (!updated) {
    return NextResponse.json({ error: 'Karya tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ work: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const deleted = await withUserContext(userId, async (client) => {
    const res = await client.query(
      'DELETE FROM works WHERE id = $1 AND owner_user_id = $2 RETURNING id',
      [id, userId]
    );
    return (res.rowCount ?? 0) > 0;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Karya tidak ditemukan' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}