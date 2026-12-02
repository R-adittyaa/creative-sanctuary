import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const blockSchema = z.object({
  targetUserId: z.string().uuid(),
});

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = blockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Target user tidak valid' }, { status: 400 });
  }

  if (parsed.data.targetUserId === userId) {
    return NextResponse.json({ error: 'Tidak bisa memblokir akun sendiri' }, { status: 400 });
  }

  await withUserContext(userId, async (client) => {
    await client.query(
      `INSERT INTO user_blocks (blocker_user_id, blocked_user_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [userId, parsed.data.targetUserId]
    );
  });

  return NextResponse.json({ ok: true });
}