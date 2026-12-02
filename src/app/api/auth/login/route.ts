import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withUserContext } from '@/lib/db';
import { setSessionCookie, verifyPassword } from '@/lib/auth';

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Input tidak valid' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    const result = await withUserContext(null, async (client) => {
      const res = await client.query(
        'SELECT id, email, password_hash, is_minor FROM users WHERE email = $1',
        [email]
      );
      return res.rows[0] ?? null;
    });

    if (!result || !verifyPassword(parsed.data.password, result.password_hash)) {
      return NextResponse.json({ error: 'Email atau password salah' }, { status: 401 });
    }

    await setSessionCookie(result.id);

    return NextResponse.json({
      user: {
        id: result.id,
        email: result.email,
        isMinor: result.is_minor,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server' }, { status: 500 });
  }
}