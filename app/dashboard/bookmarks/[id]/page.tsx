import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pageUser } from '@/lib/auth';
import { getBookmark } from '@/lib/bookmarks';
import { idSchema } from '@/lib/schema';
import { AppError } from '@/lib/http';
import { BookmarkEditor } from '@/components/bookmark-editor';
export default async function Detail({params}:{params:Promise<{id:string}>}) {
  const user=await pageUser(); const id=idSchema.safeParse((await params).id);
  if(!id.success) notFound();
  let bookmark;
  try {bookmark=await getBookmark(user.id,id.data);} catch(e) {if(e instanceof AppError&&e.status===404) notFound();throw e;}
  return <><Link href={bookmark.category&&bookmark.category!=='unsorted'?`/dashboard/${bookmark.category}`:'/dashboard/review'} className="back-link">← Back to collection</Link><BookmarkEditor initial={bookmark} timezone={user.timezone} year={user.graduation_year}/></>;
}
