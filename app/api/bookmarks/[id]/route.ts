import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { assertOrigin, body, failure, AppError, rateLimit } from '@/lib/http';
import { deleteSchema, idSchema, mutationSchema } from '@/lib/schema';
import { deleteBookmark, getBookmark, saveClassification } from '@/lib/bookmarks';
import { getSql } from '@/lib/db';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    assertOrigin(request);
    const user = await requireUser();
    await rateLimit(user.id, 'edit', 60);
    const id = idSchema.parse((await context.params).id);
    const input = await body(request, mutationSchema);
    await getBookmark(user.id, id);
    const sql = getSql();

    if (input.action === 'edit') {
      const { version, ...details } = input.data;
      await saveClassification(user.id, id, version, { ...details, confidence: 1 }, true);
    } else {
      let changed;
      if (input.action === 'status') {
        changed = await sql`WITH current AS (
            UPDATE bookmarks SET version=version+1,updated_at=NOW()
            WHERE id=${id} AND user_id=${user.id} AND version=${input.version} AND category='roles' RETURNING id
          )
          UPDATE roles SET status=${input.status} WHERE bookmark_id IN (SELECT id FROM current) RETURNING bookmark_id`;
      } else if (input.action === 'retry') {
        changed = await sql`UPDATE bookmarks
          SET classification_state=CASE WHEN manual_override THEN 'complete' ELSE 'pending' END,
              classification_attempts=0,
              embedding_state='pending',
              embedding_attempts=0,
              retry_at=NOW(),
              last_error=NULL,
              version=version+1,
              updated_at=NOW()
          WHERE id=${id} AND user_id=${user.id} AND version=${input.version}
          RETURNING id`;
      } else {
        changed = await sql`UPDATE bookmarks
          SET archived_at=CASE WHEN ${input.action === 'archive'} THEN NOW() ELSE NULL END,
              keep_active=${input.action === 'restore'},
              version=version+1,
              updated_at=NOW()
          WHERE id=${id} AND user_id=${user.id} AND version=${input.version}
          RETURNING id`;
      }
      if (!changed[0]) throw new AppError('CONFLICT', 'This bookmark changed. Refresh before saving again.', 409);
    }
    console.info(JSON.stringify({ event: 'bookmark_updated', bookmarkId: id, action: input.action }));
    return NextResponse.json({ bookmark: await getBookmark(user.id, id) });
  } catch (error) { return failure(error); }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertOrigin(request);
    const user = await requireUser();
    await rateLimit(user.id, 'edit', 60);
    const id = idSchema.parse((await context.params).id);
    const input = await body(request, deleteSchema);
    await getBookmark(user.id, id);
    await deleteBookmark(user.id, id, input.version);
    console.info(JSON.stringify({ event: 'bookmark_deleted', bookmarkId: id }));
    return NextResponse.json({ deleted: true, id });
  } catch (error) { return failure(error); }
}
