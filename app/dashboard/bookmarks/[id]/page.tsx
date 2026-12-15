import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pageUser } from '@/lib/auth';
import { getBookmark } from '@/lib/bookmarks';
import { idSchema } from '@/lib/schema';
import { AppError } from '@/lib/http';
import { BookmarkEditor } from '@/components/bookmark-editor';

function safeReturnPath(raw: string | undefined, fallback: string) {
  if (!raw || !raw.startsWith('/dashboard') || raw.startsWith('//')) return fallback;
  return raw;
}

export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await pageUser();
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();

  let bookmark;
  try {
    bookmark = await getBookmark(user.id, id.data);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }

  const query = await searchParams;
  const fallback = bookmark.category && bookmark.category !== 'unsorted' ? `/dashboard/${bookmark.category}` : '/dashboard/review';
  const backHref = safeReturnPath(typeof query.from === 'string' ? query.from : undefined, fallback);

  return (
    <>
      <Link href={backHref} className="back-link">← Back to collection</Link>
      <BookmarkEditor
        key={`${bookmark.id}-${bookmark.version}`}
        initial={bookmark}
        timezone={user.timezone}
        year={user.graduation_year}
        backHref={backHref}
      />
    </>
  );
}
