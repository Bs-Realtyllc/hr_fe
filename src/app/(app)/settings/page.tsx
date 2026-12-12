import { Suspense } from 'react';
import SettingsPage from '@/features/settings/components/SettingsPage';

// SettingsPage reads ?tab=, which needs a Suspense boundary.
export default function Page() {
  return (
    <Suspense>
      <SettingsPage />
    </Suspense>
  );
}
