import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

const contentBlockSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('text'),
    data: z.object({
      html: z.string(),
      variant: z.enum(['prose', 'poetry']).optional().default('prose'),
    }),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('image'),
    data: z.object({
      mediaId: z.string().optional().default(''),
      url: z.string().min(1),
      altText: z.string().optional().default('Karya visual'),
      caption: z.string().optional(),
    }),
  }),
]);

const createWorkSchema = z.object({
  id: z.string().uuid().optional(), // Opsional untuk update autosave draf yang sudah ada
  identityMode: z.enum(['ANONYMOUS', 'PSEUDONYM']).default('ANONYMOUS'),
  personaId: z.string().uuid().nullable().optional(),
  visibility: z.enum(['PRIVATE', 'UNLISTED', 'PUBLIC']).default('PRIVATE'),
  medium: z.enum(['WRITING', 'DRAWING', 'PHOTOGRAPHY', 'MIXED_MEDIA', 'AUDIO']),
  title: z.string().max(150).nullable().optional(),
  summary: z.string().max(500).nullable().optional(),
  contentBlocks: z.array(contentBlockSchema).default([]),
  mood: z
    .enum(['NOSTALGIC', 'DREAMING', 'HOPEFUL', 'CONFUSED', 'CALM', 'INSPIRED', 'REFLECTIVE'])
    .nullable()
    .optional(),
  allowComments: z.boolean().default(true),
  isDraft: z.boolean().default(true),
});

export async function GET(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const medium = searchParams.get('medium');
  const visibility = searchParams.get('visibility');
  const draftParam = searchParams.get('isDraft');

  const works = await withUserContext(userId, async (client) => {
    const conditions: string[] = ['w.owner_user_id = $1'];
    const values: unknown[] = [userId];

    if (medium && medium !== 'ALL') {
      values.push(medium);
      conditions.push(`w.medium = $${values.length}`);
    }
    if (visibility && visibility !== 'ALL') {
      values.push(visibility);
      conditions.push(`w.visibility = $${values.length}`);
    }
    if (draftParam === 'true' || draftParam === 'false') {
      values.push(draftParam === 'true');
      conditions.push(`w.is_draft = $${values.length}`);
    }

    const query = `
      SELECT
        w.id,
        w.identity_mode,
        w.persona_id,
        w.visibility,
        w.unlisted_token,
        w.medium,
        w.title,
        w.summary,
        w.content_blocks,
        w.mood,
        w.allow_comments,
        w.is_draft,
        w.published_at,
        w.created_at,
        w.updated_at,
        p.handle AS persona_handle,
        p.display_name AS persona_display_name,
        p.avatar_url AS persona_avatar_url
      FROM works w
      LEFT JOIN personas p ON p.id = w.persona_id AND p.user_id = w.owner_user_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY w.updated_at DESC
    `;

    const res = await client.query(query, values);
    return res.rows.map((row) => ({
      id: row.id,
      identityMode: row.identity_mode,
      visibility: row.visibility,
      unlistedToken: row.unlisted_token,
      medium: row.medium,
      title: row.title,
      summary: row.summary,
      contentBlocks: row.content_blocks,
      mood: row.mood,
      allowComments: row.allow_comments,
      isDraft: row.is_draft,
      publishedAt: row.published_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      persona:
        row.identity_mode === 'PSEUDONYM' && row.persona_id
          ? {
              id: row.persona_id,
              handle: row.persona_handle,
              displayName: row.persona_display_name,
              avatarUrl: row.persona_avatar_url,
            }
          : null,
    }));
  });

  return NextResponse.json({ works });
}

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createWorkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Payload karya tidak valid' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const effectivePersonaId = data.identityMode === 'PSEUDONYM' ? data.personaId ?? null : null;

    if (data.identityMode === 'PSEUDONYM' && !effectivePersonaId) {
      return NextResponse.json(
        { error: 'Pilih persona terlebih dahulu untuk mode Persona' },
        { status: 400 }
      );
    }

    const work = await withUserContext(userId, async (client) => {
      // Pastikan persona memang milik user yang sedang login
      if (effectivePersonaId) {
        const personaCheck = await client.query(
          'SELECT id FROM personas WHERE id = $1 AND user_id = $2 AND is_active = TRUE',
          [effectivePersonaId, userId]
        );
        if (!personaCheck.rowCount) {
          throw new Error('PERSONA_NOT_FOUND');
        }
      }

      const unlistedToken =
        data.visibility === 'UNLISTED' ? crypto.randomBytes(18).toString('base64url') : null;
      const publishedAt = !data.isDraft && data.visibility !== 'PRIVATE' ? new Date().toISOString() : null;

      if (data.id) {
        const updated = await client.query(
          `UPDATE works
           SET identity_mode = $1,
               persona_id = $2,
               visibility = $3,
               unlisted_token = COALESCE(unlisted_token, $4),
               medium = $5,
               title = $6,
               summary = $7,
               content_blocks = $8::jsonb,
               mood = $9,
               allow_comments = $10,
               is_draft = $11,
               published_at = COALESCE(published_at, $12),
               updated_at = NOW()
           WHERE id = $13 AND owner_user_id = $14
           RETURNING *`,
          [
            data.identityMode,
            effectivePersonaId,
            data.visibility,
            unlistedToken,
            data.medium,
            data.title ?? null,
            data.summary ?? null,
            JSON.stringify(data.contentBlocks),
            data.mood ?? null,
            data.allowComments,
            data.isDraft,
            publishedAt,
            data.id,
            userId,
          ]
        );
        if (updated.rowCount) {
          return updated.rows[0];
        }
      }

      const inserted = await client.query(
        `INSERT INTO works (
           owner_user_id, persona_id, identity_mode, visibility, unlisted_token,
           medium, title, summary, content_blocks, mood, allow_comments, is_draft, published_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13)
         RETURNING *`,
        [
          userId,
          effectivePersonaId,
          data.identityMode,
          data.visibility,
          unlistedToken,
          data.medium,
          data.title ?? null,
          data.summary ?? null,
          JSON.stringify(data.contentBlocks),
          data.mood ?? null,
          data.allowComments,
          data.isDraft,
          publishedAt,
        ]
      );
      return inserted.rows[0];
    });

    return NextResponse.json({ work }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === 'PERSONA_NOT_FOUND') {
      return NextResponse.json({ error: 'Persona tidak valid' }, { status: 400 });
    }
    console.error('Create/save work error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan karya' }, { status: 500 });
  }
}