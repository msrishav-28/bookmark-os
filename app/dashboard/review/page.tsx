import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Needs review" description="A second look makes your library more useful." view="review" searchParams={searchParams}/>;
}
