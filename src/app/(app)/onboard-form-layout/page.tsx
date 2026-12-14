import { redirect } from 'next/navigation';

// The form layout moved into Settings; old links and bookmarks land there.
export default function Page() {
  redirect('/settings?tab=form');
}
