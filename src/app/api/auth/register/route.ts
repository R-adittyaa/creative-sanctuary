import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withUserContext } from '@/lib/db';
import { hashPassword, setSessionCookie } from '@/lib/auth';

const registerSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  isMinor: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data tidak valid' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const user = await withUserContext(null, async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rowCount && existing.rowCount > 0) {
        return null;
      }

      const created = await client.query(
        `INSERT INTO users (email, password_hash, is_minor)
         VALUES ($1, $2, $3)
         RETURNING id, email, is_minor, created_at`,
        [email, passwordHash, parsed.data.isMinor]
      );
      const newUser = created.rows[0];

      // Buat pengaturan default: visibilitas PRIVATE & AI opt-in false
      await client.query(
        `INSERT INTO user_settings (user_id, default_visibility, allow_ai_assistance)
         VALUES ($1, 'PRIVATE', FALSE)`,
        [newUser.id]
      );

      return newUser;
    });

    if (!user) {
      return NextResponse.json({ error: 'Email sudah terdaftar' }, { status: 409 });
    }

    await setSessionCookie(user.id);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          isMinor: user.is_minor,
          createdAt: user.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
  console.error('Register error:', err);
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan server';
  return NextResponse.json(
    { error: `Kesalahan server: ${message}` },
    { status: 500 }
  );
}
}