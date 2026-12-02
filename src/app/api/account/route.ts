import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

export async function DELETE() {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await withUserContext(userId, async (client) => {
      await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
    });

    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete account error:', err);
    return NextResponse.json({ error: 'Gagal menghapus akun' }, { status: 500 });
  }
}