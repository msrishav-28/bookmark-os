import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Hackathons" description="A place for the things you want to build." category="hackathons" searchParams={searchParams}/>;
}
