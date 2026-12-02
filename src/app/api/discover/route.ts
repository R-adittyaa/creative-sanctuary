import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/auth';
import { withUserContext } from '@/lib/db';

export async function GET(req: Request) {
  const currentUserId = await getCurrentUserId();
  const { searchParams } = new URL(req.url);
  const mood = searchParams.get('mood');
  const medium = searchParams.get('medium');

  try {
    const works = await withUserContext(currentUserId, async (client) => {
      const conditions: string[] = [
        `w.visibility = 'PUBLIC'`,
        `w.is_draft = FALSE`,
      ];
      const values: unknown[] = [];

      if (currentUserId) {
        values.push(currentUserId);
        conditions.push(`
          NOT EXISTS (
            SELECT 1 FROM user_blocks b
            WHERE (b.blocker_user_id = $1 AND b.blocked_user_id = w.owner_user_id)
               OR (b.blocker_user_id = w.owner_user_id AND b.blocked_user_id = $1)
          )
        `);
      }

      if (mood && mood !== 'ALL') {
        values.push(mood);
        conditions.push(`w.mood = $${values.length}`);
      }

      if (medium && medium !== 'ALL') {
        values.push(medium);
        conditions.push(`w.medium = $${values.length}`);
      }

      const query = `
        SELECT
          w.id,
          w.owner_user_id,
          w.identity_mode,
          w.persona_id,
          w.medium,
          w.title,
          w.summary,
          w.content_blocks,
          w.mood,
          w.allow_comments,
          w.published_at,
          p.handle AS persona_handle,
          p.display_name AS persona_display_name,
          p.avatar_url AS persona_avatar_url
        FROM works w
        LEFT JOIN personas p ON p.id = w.persona_id AND p.is_active = TRUE
        WHERE ${conditions.join(' AND ')}
        ORDER BY w.published_at DESC NULLS LAST, w.created_at DESC
        LIMIT 50
      `;

      const worksRes = await client.query(query, values);
      if (worksRes.rows.length === 0) return [];

      const workIds = worksRes.rows.map((r) => r.id);

      const commentsRes = await client.query(
        `SELECT
           c.id,
           c.work_id,
           c.author_user_id,
           c.parent_comment_id,
           c.body,
           c.created_at,
           p.display_name AS author_name,
           p.handle AS author_handle
         FROM comments c
         LEFT JOIN personas p ON p.id = c.author_persona_id AND p.is_active = TRUE
         WHERE c.work_id = ANY($1::uuid[]) AND c.is_hidden = FALSE
         ORDER BY c.created_at ASC`,
        [workIds]
      );

      let userReactions = new Map<string, Set<string>>();
      if (currentUserId) {
        const reactRes = await client.query(
          `SELECT work_id, reaction_type
           FROM reactions
           WHERE user_id = $1 AND work_id = ANY($2::uuid[])`,
          [currentUserId, workIds]
        );
        userReactions = new Map<string, Set<string>>();
        for (const r of reactRes.rows) {
          if (!userReactions.has(r.work_id)) {
            userReactions.set(r.work_id, new Set<string>());
          }
          userReactions.get(r.work_id)!.add(r.reaction_type);
        }
      }

      const commentsByWork = new Map<string, typeof commentsRes.rows>();
      for (const c of commentsRes.rows) {
        if (!commentsByWork.has(c.work_id)) {
          commentsByWork.set(c.work_id, []);
        }
        commentsByWork.get(c.work_id)!.push(c);
      }

      return worksRes.rows.map((row) => ({
        id: row.id,
        authorUserId: row.owner_user_id,
        identityMode: row.identity_mode,
        medium: row.medium,
        title: row.title,
        summary: row.summary,
        contentBlocks: row.content_blocks,
        mood: row.mood,
        allowComments: row.allow_comments,
        publishedAt: row.published_at,
        persona:
          row.identity_mode === 'PSEUDONYM' && row.persona_id
            ? {
                id: row.persona_id,
                handle: row.persona_handle,
                displayName: row.persona_display_name,
                avatarUrl: row.persona_avatar_url,
              }
            : null,
        myReactions: Array.from(userReactions.get(row.id) ?? []),
        comments: (commentsByWork.get(row.id) ?? []).map((c) => ({
          id: c.id,
          workId: c.work_id,
          parentCommentId: c.parent_comment_id,
          body: c.body,
          createdAt: c.created_at,
          authorLabel: c.author_name ? `${c.author_name} (@${c.author_handle})` : 'Anonim',
        })),
      }));
    });

    return NextResponse.json({ works });
  } catch (err) {
    console.error('Discover error:', err);
    return NextResponse.json({ error: 'Gagal memuat feed Discover' }, { status: 500 });
  }
}