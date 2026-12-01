import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useMemo } from 'react';

import { BackButton } from '@/components/BackButton';
import { BottomNavBar } from '@/components/BottomNavBar';
import { NotificationBell } from '@/components/NotificationBell';
import type { ThemeColors } from '@/constants/theme';
import { useColors } from '@/hooks/useTheme';
import { useAuth } from '@/store/auth';
import { setOpenedFor, useDefaultTab, useOpensOnOverview } from '@/store/defaultTab';
import { useSelectedDate } from '@/store/selectedDate';

/**
 * The bottom navbar, plus two rules for the tabs as a whole. Going to another tab (Overview,
 * Upcoming, Reporting, Sticky, Profile) puts the date strip back on today, so the Todo tab
 * always comes back to today.
 * Sheets opened on top of the Todo tab (add, todo details) aren't tabs, so they keep the day
 * you were on. It's done on the way out, so the strip is already on today when the Todo tab
 * shows again. And once the tab the app opens on is up, it's noted
 * (src/store/defaultTab.ts), so Today doesn't send you on to Overview again.
 */
function TabBar(props: BottomTabBarProps) {
  const { selectDate, todayKey } = useSelectedDate();
  const activeTab = props.state.routes[props.state.index]?.name;

  useEffect(() => {
    if (activeTab !== 'index') selectDate(todayKey);
  }, [activeTab, selectDate, todayKey]);

  const { user } = useAuth();
  const userId = user?.id ?? null;
  const opensOnOverview = useOpensOnOverview(userId);

  useEffect(() => {
    if (userId && (activeTab !== 'index' || !opensOnOverview)) setOpenedFor(userId);
  }, [userId, activeTab, opensOnOverview]);

  return <BottomNavBar {...props} />;
}

/**
 * Options for a page in `colors`, with a flat header. `gray` is a gray page (the light gray
 * behind the Todo tab's date strip) rather than a white one. In the light look the header is
 * the page's own color, so it reads as part of the page; in the dark look every page is the
 * darkest gray and its header a step lighter.
 */
function pageOptions(colors: ThemeColors, gray = false) {
  const backgroundColor = gray ? colors.background : colors.page;
  const headerColor = gray ? colors.headerBackground : colors.pageHeader;
  return {
    headerLeft: () => <BackButton />,
    headerTitleAlign: 'left',
    headerTitleStyle: { fontSize: 22, fontWeight: '700', color: colors.text },
    headerStyle: { backgroundColor: headerColor },
    headerShadowVisible: false,
    sceneStyle: { backgroundColor },
  } as const;
}

export default function TabsLayout() {
  const colors = useColors();
  const page = useMemo(() => pageOptions(colors), [colors]);
  const grayPage = useMemo(() => pageOptions(colors, true), [colors]);
  const { user } = useAuth();
  const opensOn = useDefaultTab(user?.id ?? null);

  // The Todo screen draws its own date header (src/components/DateHeader.tsx).
  const today = (
    <Tabs.Screen key="index" name="index" options={{ title: 'Today', headerShown: false }} />
  );
  // Where your todos stand, as on the web app, on a white page. No header: its sentence is at the
  // top.
  const overview = (
    <Tabs.Screen
      key="overview"
      name="overview"
      options={{ title: 'Overview', ...page, headerShown: false }}
    />
  );

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ sceneStyle: { backgroundColor: colors.background } }}
    >
      {/* Back goes to the first tab here, then leaves the app, so the tab it opens on is first.
          (The navbar has an order of its own.) */}
      {opensOn === 'overview' ? [overview, today] : [today, overview]}
      {/* Every open todo due after today, by day, as on the web app, on a white page. Hidden for
          now: no tab in the bar until FEATURES.upcoming is turned on. */}
      <Tabs.Screen name="upcoming" options={{ title: 'Upcoming', ...page }} />
      {/* A log of what happened to your todos, as on the web app, on a white page. */}
      <Tabs.Screen name="reporting" options={{ title: 'Reporting', ...page }} />
      {/* A dotted wall of sticky notes, on the same light gray. Hidden for now: no tab in the
          bar until FEATURES.sticky is turned on. */}
      <Tabs.Screen name="sticky" options={{ title: 'Sticky', ...grayPage }} />
      {/* With the bell for the Notifications page at the right of its header. */}
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', ...page, headerRight: () => <NotificationBell /> }}
      />
    </Tabs>
  );
}
