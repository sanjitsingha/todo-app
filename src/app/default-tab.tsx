// Just these icons, not the whole icon set.
import LayoutDashboard from 'lucide-react-native/icons/layout-dashboard';
import LayoutList from 'lucide-react-native/icons/layout-list';

import { ChoiceSheet, type Choice } from '@/components/ChoiceSheet';
import { useAuth } from '@/store/auth';
import { setDefaultTab, useDefaultTab, type DefaultTab } from '@/store/defaultTab';

// With the tabs' own icons (src/components/BottomNavBar.tsx).
const OPTIONS: readonly Choice<DefaultTab>[] = [
  { value: 'overview', label: 'Overview', icon: LayoutDashboard },
  { value: 'today', label: 'Today', icon: LayoutList },
];

/**
 * Sheet for the tab Dooist opens on: Overview or Today. Opened from General. Picking one saves
 * it and closes the sheet; the app opens there from the next time.
 */
export default function DefaultTabScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const defaultTab = useDefaultTab(userId);

  return (
    <ChoiceSheet
      title="Default tab to open"
      options={OPTIONS}
      value={defaultTab}
      onPick={(value) => {
        if (userId) setDefaultTab(userId, value);
      }}
    />
  );
}
