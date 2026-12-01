import { useMemo } from 'react';
import { SectionList, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AddTodoFab, FAB_CLEARANCE } from '@/components/AddTodoFab';
import { DateHeader } from '@/components/DateHeader';
import { DayHeading } from '@/components/DayHeading';
import { OverviewSummary, SUMMARY_MAX_FONT_SCALE } from '@/components/OverviewSummary';
import { TodoItem } from '@/components/TodoItem';
import { TopGlow } from '@/components/TopGlow';
import { createThemedStyles, useColors } from '@/hooks/useTheme';
import { comingSunday, toDateKey, type DateKey } from '@/lib/dates';
import { compareByDueDate, groupByDueDate } from '@/lib/todoGroups';
import { useSelectedDate } from '@/store/selectedDate';
import { useTodos, type Todo } from '@/store/todos';

/** A line of the list: a day's heading, or a todo due that day. */
type Row = { day: DateKey; count: number } | { todo: Todo };

/** On a screen shorter than this, the sentence is smaller, to leave the list enough room. */
const SHORT_SCREEN = 740;
/** The room below a category's title. */
const FADE_HEIGHT = 16;

/** A category's todos as lines: each day's heading, then its todos. */
function toRows(todos: readonly Todo[]): Row[] {
  return groupByDueDate(todos).flatMap(({ day, data }): Row[] => [
    { day, count: data.length },
    ...data.map((todo) => ({ todo })),
  ]);
}

/**
 * The room below a category's title: the page's color fading out, so the todos fade into the page
 * as they go behind the title, rather than being cut off at an edge.
 */
function CategoryFade() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.fade} aria-hidden>
      <Svg width="100%" height={FADE_HEIGHT}>
        <Defs>
          <LinearGradient id="fadeBelow" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.page} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.page} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fadeBelow)" />
      </Svg>
    </View>
  );
}

/**
 * The Overview tab, as on the web app: where your todos stand, in a sentence, then the ones left
 * over from earlier days and the ones coming by the weekend, by day. Only open todos count: a
 * done one is off your plate. Each todo is the same card as on Today: tap it to open its
 * details, or tick it off. Today's date, as the month is on Today, and the sentence stay put, over
 * a glow of the Dooist orange from the top of the screen, and the list scrolls behind them,
 * each category's title staying just below.
 */
export default function OverviewScreen() {
  const styles = useStyles();
  const { height, fontScale } = useWindowDimensions();
  // Larger text needs a taller screen, as far as the sentence grows with it.
  const compact = height < SHORT_SCREEN * Math.min(Math.max(fontScale, 1), SUMMARY_MAX_FONT_SCALE);
  const { todos } = useTodos();
  const { today, todayKey } = useSelectedDate();

  const { dueToday, overdue, weekend } = useMemo(() => {
    const sunday = toDateKey(comingSunday(today));
    const open = todos.filter((todo) => !todo.completed).sort(compareByDueDate);
    return {
      dueToday: open.filter((todo) => todo.dueDate === todayKey).length,
      overdue: open.filter((todo) => todo.dueDate < todayKey),
      weekend: open.filter((todo) => todo.dueDate > todayKey && todo.dueDate <= sunday),
    };
  }, [todos, today, todayKey]);

  const sections = useMemo(
    () => [
      {
        title: 'Left over from earlier days',
        emptyMessage: 'No todos left over from earlier days.',
        count: overdue.length,
        data: toRows(overdue),
      },
      {
        title: 'Coming by the weekend',
        emptyMessage: 'No more todos coming up by the weekend.',
        count: weekend.length,
        data: toRows(weekend),
      },
    ],
    [overdue, weekend],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.glow} aria-hidden>
          <TopGlow />
        </View>
        <DateHeader date={todayKey} showDay />
        <View style={[styles.summary, compact && styles.summaryCompact]}>
          <OverviewSummary
            today={dueToday}
            overdue={overdue.length}
            weekend={weekend.length}
            compact={compact}
          />
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(row) => ('todo' in row ? row.todo.id : row.day)}
        renderItem={({ item }) =>
          'todo' in item ? (
            <TodoItem todo={item.todo} />
          ) : (
            <View style={styles.day}>
              <DayHeading day={item.day} today={todayKey} count={item.count} />
            </View>
          )
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.categoryTop}>
            <View style={styles.category}>
              <Text style={styles.categoryTitle} accessibilityRole="header">
                {section.title}
              </Text>
              <Text style={styles.categoryCount}>{section.count}</Text>
            </View>
            <CategoryFade />
          </View>
        )}
        renderSectionFooter={({ section }) => (
          <View style={styles.categoryEnd}>
            {section.count === 0 ? <Text style={styles.empty}>{section.emptyMessage}</Text> : null}
          </View>
        )}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.content}
      />
      <AddTodoFab />
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  // Above the list, so the todos go out of sight behind it as they scroll up. Just over its top
  // edge, so nothing scrolling by shows through a hairline between the two.
  top: {
    zIndex: 1,
    marginBottom: -1,
    backgroundColor: colors.page,
  },
  // Behind the status bar, the date and the sentence. Never past the bottom of them, where its
  // fading out would be cut off at a line.
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
    maxHeight: '100%',
    pointerEvents: 'none',
  },
  // Lined up with the date above it, which has room below it already.
  summary: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 48,
  },
  summaryCompact: {
    paddingTop: 0,
    paddingBottom: 24,
  },
  // A little room at the top, and at the end for the last card to scroll up clear of the Add todo
  // button.
  content: {
    paddingTop: 12,
    paddingBottom: FAB_CLEARANCE,
  },
  // The title and the fade below it, which lets taps through to the todos under it.
  categoryTop: {
    pointerEvents: 'box-none',
  },
  // On the page's color, as it stays at the top while its todos scroll under it.
  category: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: colors.page,
  },
  fade: {
    height: FADE_HEIGHT,
    pointerEvents: 'none',
  },
  categoryTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  categoryCount: {
    fontSize: 16,
    color: colors.textMuted,
  },
  // Room between a day's line and its first card.
  day: {
    paddingBottom: 8,
  },
  // Between one category's last line and the next category.
  categoryEnd: {
    paddingBottom: 16,
  },
  empty: {
    paddingHorizontal: 18,
    paddingBottom: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
}));
