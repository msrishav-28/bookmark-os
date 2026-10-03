import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { assertOrigin, body, failure } from '@/lib/http';
import { settingsSchema } from '@/lib/schema';
import { getSql } from '@/lib/db';
export async function PATCH(request:Request) {
  try {
    assertOrigin(request); const user=await requireUser(); const input=await body(request,settingsSchema);
    const sql=getSql();
    await sql`UPDATE users SET graduation_year=${input.graduation_year},timezone=${input.timezone},updated_at=NOW() WHERE id=${user.id}`;
    return NextResponse.json({saved:true});
  } catch(error) { return failure(error); }
}
