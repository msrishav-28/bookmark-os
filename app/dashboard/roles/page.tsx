import { BookmarkListPage } from '@/components/bookmark-list-page';
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <BookmarkListPage title="Roles" description="Find your next chapter. Keep each application moving." category="roles" searchParams={searchParams}/>;
}
