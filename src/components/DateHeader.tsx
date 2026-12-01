import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createThemedStyles } from '@/hooks/useTheme';
import { formatLongDate, headerDay, headerMonth, type DateKey } from '@/lib/dates';

type Props = {
  /** The picked day. */
  date: DateKey;
  /** Shows the day, "01 Dec, 26", rather than its month, and smaller. */
  showDay?: boolean;
  /** Shown right after the month, e.g. the goal ring. */
  accessory?: ReactNode;
  /** Shown on the right, level with the month, e.g. the timeline button. */
  action?: ReactNode;
};

/**
 * Screen header: the picked day's month, big, then the year's last two digits in gray,
 * e.g. "November 26" (the date strip below already shows the weekday and date). On Overview, which
 * has no date strip, the day takes the month's place: "01 Dec, 26". An optional accessory sits
 * right after it and an optional button on the right. Screen readers get the full date.
 */
export function DateHeader({ date, showDay = false, accessory, action }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { month, year } = headerMonth(date);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 36 }]}>
      <View style={styles.title}>
        <Text
          style={[styles.month, showDay && styles.day]}
          // Long months like "September 26" shrink a little on narrow phones instead of wrapping.
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityRole="header"
          accessibilityLabel={formatLongDate(date)}
        >
          {showDay ? headerDay(date).day : `${month} `}
          <Text style={styles.year}>{showDay ? `, ${year}` : year}</Text>
        </Text>
        {accessory}
      </View>
      {action}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  // The month and its accessory side by side; it gives way to the button on the right.
  title: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  month: {
    flexShrink: 1,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.8,
    color: colors.text,
  },
  // The size of the other pages' titles, so it doesn't compete with the sentence below it on
  // Overview.
  day: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  // The same size and weight as the month, in gray.
  year: {
    color: colors.textMuted,
  },
}));
