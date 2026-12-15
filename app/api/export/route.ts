import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { failure, rateLimit } from '@/lib/http';
import { exportBookmarks } from '@/lib/bookmarks';

function csvCell(value: unknown): string {
  const raw = value == null ? '' : Array.isArray(value) ? value.join('; ') : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    await rateLimit(user.id, 'export', 10);
    const format = new URL(request.url).searchParams.get('format') === 'csv' ? 'csv' : 'json';
    const items = await exportBookmarks(user.id);

    if (format === 'csv') {
      const headers = ['id', 'x_post_id', 'category', 'status', 'is_archived', 'author_handle', 'text', 'quoted_author', 'quoted_text', 'imported_at', 'published_at', 'details'];
      const lines = [
        headers.join(','),
        ...items.map(item => {
          const details = item.category && item.category !== 'unsorted' ? JSON.stringify(item[item.category]) : '';
          return [
            item.id, item.x_post_id, item.category || 'unsorted', item.status, item.is_archived,
            item.author_handle, item.text, item.quoted_author, item.quoted_text,
            item.imported_at, item.published_at, details,
          ].map(csvCell).join(',');
        }),
      ];
      return new Response(lines.join('\r\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="bookmark-os-export.csv"',
          'Cache-Control': 'private, no-store',
        },
      });
    }

    return new NextResponse(JSON.stringify({ exported_at: new Date().toISOString(), count: items.length, items }, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bookmark-os-export.json"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) { return failure(error); }
}
