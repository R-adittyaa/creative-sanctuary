import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

export async function GET() {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ user: null, personas: [] }, { status: 401 });
    }

    const data = await withUserContext(userId, async (client) => {
      const userRes = await client.query(
        `SELECT u.id, u.email, u.is_minor, u.created_at,
                s.default_visibility, s.allow_ai_assistance, s.theme_preference
         FROM users u
         LEFT JOIN user_settings s ON s.user_id = u.id
         WHERE u.id = $1`,
        [userId]
      );

      const personasRes = await client.query(
        `SELECT id, handle, display_name, bio, avatar_url, created_at
         FROM personas
         WHERE user_id = $1 AND is_active = TRUE
         ORDER BY created_at ASC`,
        [userId]
      );

      return {
        user: userRes.rows[0] ?? null,
        personas: personasRes.rows,
      };
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error('Auth me error:', err);
    return NextResponse.json({ error: 'Gagal memuat sesi' }, { status: 500 });
  }
}