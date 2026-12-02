import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: personaId } = await context.params;

  try {
    const updated = await withUserContext(userId, async (client) => {
      const check = await client.query(
        `SELECT id FROM personas WHERE id = $1 AND user_id = $2 AND is_active = TRUE`,
        [personaId, userId]
      );
      if (!check.rowCount) return false;

      // Kembalikan karya lama yang terikat ke persona ini menjadi ANONYMOUS agar tidak melanggar constraint
      await client.query(
        `UPDATE works
         SET identity_mode = 'ANONYMOUS', persona_id = NULL, updated_at = NOW()
         WHERE owner_user_id = $1 AND persona_id = $2`,
        [userId, personaId]
      );

      await client.query(
        `UPDATE personas
         SET is_active = FALSE, updated_at = NOW()
         WHERE id = $1 AND user_id = $2`,
        [personaId, userId]
      );

      return true;
    });

    if (!updated) {
      return NextResponse.json({ error: 'Persona tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete persona error:', err);
    return NextResponse.json({ error: 'Gagal menghapus persona' }, { status: 500 });
  }
}