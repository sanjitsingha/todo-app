import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryHash } from '@/components/CategoryChip';
import { SheetGrabber } from '@/components/SheetGrabber';
import { createThemedStyles, useColors } from '@/hooks/useTheme';
import { NO_CATEGORY, NO_CATEGORY_LABEL } from '@/lib/categories';
import { useAuth } from '@/store/auth';
import { useCategories } from '@/store/categories';
import { setReportFilters, useReportFilters } from '@/store/reportFilters';

const CHECKBOX_SIZE = 18;
/** The list scrolls past this much of the screen, so Done stays in view. */
const LIST_MAX_SHARE = 0.6;

/**
 * Sheet for which categories' todos the Reporting tab shows, opened from its Category filter, as
 * the web app's Category filter: No category, then a row with a checkbox for each category. Any
 * number can be ticked; none ticked shows them all. Each tick shows on the tab straight away;
 * Done (or swiping down) closes it. Just as tall as its rows, up to most of the screen.
 */
export default function ReportCategoriesScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { user } = useAuth();
  const categories = useCategories(user?.id ?? null);
  const { categoryIds } = useReportFilters();

  const toggle = (id: string) =>
    setReportFilters({
      categoryIds: categoryIds.includes(id)
        ? categoryIds.filter((value) => value !== id)
        : [...categoryIds, id],
    });

  // iOS already pads the sheet for the home indicator; Android needs room for the nav bar.
  const bottomPadding = Platform.OS === 'android' ? Math.max(insets.bottom, 16) : 16;

  return (
    <View style={[styles.screen, { paddingBottom: bottomPadding }]}>
      <SheetGrabber />
      <Text style={styles.heading} accessibilityRole="header">
        Category
      </Text>

      <ScrollView style={{ maxHeight: windowHeight * LIST_MAX_SHARE }} bounces={false}>
        <Option
          label={NO_CATEGORY_LABEL}
          checked={categoryIds.includes(NO_CATEGORY)}
          onPress={() => toggle(NO_CATEGORY)}
          muted
        >
          {/* Where a category's # is, so the names line up. */}
          <View style={styles.hashSpace} />
        </Option>
        {categories.map(({ id, name, color }) => (
          <Option
            key={id}
            label={name}
            checked={categoryIds.includes(id)}
            onPress={() => toggle(id)}
          >
            <CategoryHash color={color} size={18} />
          </Option>
        ))}
      </ScrollView>

      <Pressable
        onPress={() => router.back()}
        style={({ pressed }) => [styles.done, pressed && styles.donePressed]}
        accessibilityRole="button"
      >
        <Text style={styles.doneText}>Done</Text>
      </Pressable>
    </View>
  );
}

/** A row: its icon, its name, and the todo list's checkbox at the right. */
function Option({
  label,
  checked,
  onPress,
  muted = false,
  children,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  /** Gray, for No category, as on the web app. */
  muted?: boolean;
  children: ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        // Android shows a ripple instead.
        pressed && Platform.OS !== 'android' && styles.optionPressed,
      ]}
      android_ripple={{ color: colors.ripple }}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
    >
      {children}
      <Text style={[styles.optionText, muted && styles.optionTextMuted]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked ? <Ionicons name="checkmark" size={13} color={colors.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

// As src/app/report-actions.tsx.
const useStyles = createThemedStyles((colors) => ({
  screen: {
    backgroundColor: colors.surface,
    paddingTop: Platform.OS === 'android' ? 10 : 24,
  },
  heading: {
    paddingHorizontal: 20,
    marginBottom: 8,
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  option: {
    minHeight: 52,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionPressed: {
    backgroundColor: colors.inputBackground,
  },
  hashSpace: {
    width: 18,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
  },
  optionTextMuted: {
    color: colors.textMuted,
  },
  checkbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.iconInactive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  done: {
    marginTop: 12,
    marginHorizontal: 20,
    height: 52,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donePressed: {
    backgroundColor: colors.primaryPressed,
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.onPrimary,
  },
}));
