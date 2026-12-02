import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const reportSchema = z.object({
  targetWorkId: z.string().uuid().optional().nullable(),
  targetCommentId: z.string().uuid().optional().nullable(),
  reason: z.string().trim().min(3, 'Tuliskan alasan laporan').max(500),
});

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Silakan login untuk melaporkan' }, { status: 401 });
  }

  const raw = await req.json();
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Laporan tidak valid' },
      { status: 400 }
    );
  }

  await withUserContext(userId, async (client) => {
    await client.query(
      `INSERT INTO reports (reporter_user_id, target_work_id, target_comment_id, reason)
       VALUES ($1, $2, $3, $4)`,
      [
        userId,
        parsed.data.targetWorkId ?? null,
        parsed.data.targetCommentId ?? null,
        parsed.data.reason,
      ]
    );
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}