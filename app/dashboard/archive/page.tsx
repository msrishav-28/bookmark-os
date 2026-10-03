import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Archive" description="Out of the way. Never lost." view="archive" searchParams={searchParams}/>;
}
