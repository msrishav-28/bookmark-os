import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Tools" description="Useful things, ready when you need them." category="tools" searchParams={searchParams}/>;
}
