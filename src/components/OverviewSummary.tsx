// Just these icons, not the whole icon set.
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import ListTodo from 'lucide-react-native/icons/list-todo';
import type { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { createThemedStyles, useColors } from '@/hooks/useTheme';

const ICON_SIZE = 30;
const COMPACT_ICON_SIZE = 25;
const ICON_STROKE = 2;

/** As far as the sentence grows with the phone's text size: it's large to begin with. */
export const SUMMARY_MAX_FONT_SCALE = 1.2;

/** A count in the sentence, like "3 todos", with its icon. */
type Count = {
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  color: string;
  text: string;
};

type Props = {
  /** Open todos due today. */
  today: number;
  /** Open todos left over from earlier days. */
  overdue: number;
  /** Open todos after today, up to Sunday. */
  weekend: number;
  /** Smaller, for a short screen. */
  compact: boolean;
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Overview's sentence, as on the web app: "You have 3 todos today, 2 left over from earlier days
 * and 4 more coming up by the weekend." The counts are bright, the words gray. Laid out word by
 * word, wrapping like text, so each count stays on one line with its icon.
 */
export function OverviewSummary({ today, overdue, weekend, compact }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const anyBefore = today + overdue > 0;

  const parts: (string | Count)[] = [
    'You have',
    {
      icon: ListTodo,
      color: colors.primary,
      text: today === 0 ? 'no todos' : plural(today, 'todo'),
    },
    overdue > 0 ? 'today,' : 'today',
    ...(overdue > 0
      ? [
          { icon: CircleAlert, color: colors.danger, text: String(overdue) },
          'left over from earlier days',
        ]
      : []),
    'and',
    {
      icon: CalendarClock,
      color: colors.amberDark,
      text: weekend > 0 ? String(weekend) : anyBefore ? 'nothing else' : 'nothing',
    },
    `${weekend > 0 && anyBefore ? 'more ' : ''}coming up by the weekend.`,
  ];
  const sentence = parts.map((part) => (typeof part === 'string' ? part : part.text)).join(' ');
  const wordStyle = [styles.word, compact && styles.wordCompact];

  return (
    <View style={styles.sentence} accessible accessibilityLabel={sentence}>
      {parts.flatMap((part, index) => {
        if (typeof part === 'string') {
          return part.split(' ').map((word, place) => (
            <Text
              key={`${index}.${place}`}
              style={wordStyle}
              maxFontSizeMultiplier={SUMMARY_MAX_FONT_SCALE}
            >
              {word}
            </Text>
          ));
        }
        const { icon: Icon, color, text } = part;
        return (
          <View key={index} style={styles.count}>
            <Icon
              size={compact ? COMPACT_ICON_SIZE : ICON_SIZE}
              color={color}
              strokeWidth={ICON_STROKE}
            />
            <Text
              style={[wordStyle, styles.countText]}
              maxFontSizeMultiplier={SUMMARY_MAX_FONT_SCALE}
            >
              {text}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  // The gap between words is about a space of this size.
  sentence: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
  },
  word: {
    fontSize: 34,
    lineHeight: 45,
    fontWeight: '500',
    letterSpacing: -0.8,
    color: colors.textSubtle,
  },
  wordCompact: {
    fontSize: 28,
    lineHeight: 37,
    letterSpacing: -0.6,
  },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countText: {
    color: colors.text,
  },
}));
