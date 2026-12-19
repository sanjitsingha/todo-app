import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { LinkRow, SwitchRow } from '@/components/SettingRows';
import { createThemedStyles } from '@/hooks/useTheme';
import { useAuth } from '@/store/auth';
import { useDefaultTab } from '@/store/defaultTab';
import { setHideCompleted, useHideCompleted } from '@/store/hideCompleted';

/**
 * The General page, opened from Profile, as in the web app's Settings › General:
 * - Default tab to open: Overview or Today, picked in a sheet (src/app/default-tab.tsx). Kept on
 *   this phone for each account (src/store/defaultTab.ts).
 * - Hide completed todos: leaves the done ones out of Today, in the list and the timeline. Kept
 *   on this phone (src/store/hideCompleted.ts).
 * - Category: opens the Category page (src/app/categories.tsx), to make, edit and delete the
 *   categories todos can go in.
 * - Recently deleted: opens its page (src/app/recently-deleted.tsx).
 */
export default function GeneralScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const defaultTab = useDefaultTab(user?.id ?? null);
  const hideCompleted = useHideCompleted();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <LinkRow
        title="Default tab to open"
        description="Choose which page opens when you open Dooist."
        value={defaultTab === 'overview' ? 'Overview' : 'Today'}
        onPress={() => router.push('/default-tab')}
      />
      <SwitchRow
        title="Hide completed todos"
        description="Todos you’ve marked as done don’t show on Today, on this phone. Reporting still shows them."
        value={hideCompleted}
        onChange={setHideCompleted}
      />
      <LinkRow
        title="Category"
        description="Organize your todos by category."
        onPress={() => router.push('/categories')}
      />
      <LinkRow
        title="Recently deleted"
        description="View and restore deleted todos."
        onPress={() => router.push('/recently-deleted')}
      />
    </ScrollView>
  );
}

const useStyles = createThemedStyles((colors) => ({
  page: {
    flex: 1,
    backgroundColor: colors.page,
  },
  content: {
    paddingVertical: 8,
  },
}));
