import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { assertOrigin, body, failure, rateLimit } from '@/lib/http';
import { searchBookmarks } from '@/lib/bookmarks';
export async function POST(request:Request) {
  try {
    assertOrigin(request); const user=await requireUser(); await rateLimit(user.id,'search',10);
    const input=await body(request,z.object({query:z.string().trim().min(2).max(300),mode:z.enum(['semantic','keyword']),includeArchived:z.boolean()}).strict());
    return NextResponse.json({items:await searchBookmarks(user,input.query,input.mode==='semantic',input.includeArchived),mode:input.mode});
  } catch(error) { return failure(error); }
}
