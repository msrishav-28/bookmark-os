import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Resources" description="Your personal shelf of things worth learning." category="resources" searchParams={searchParams}/>;
}
