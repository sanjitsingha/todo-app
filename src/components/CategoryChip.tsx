// Just this icon, not the whole icon set.
import Hash from 'lucide-react-native/icons/hash';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useColors } from '@/hooks/useTheme';
import {
  categoryHex,
  categoryInk,
  categoryWash,
  type CategoryColor,
} from '@/lib/categories';

/** A category's color, as a # before its name. `ink` is the deeper tone, as in a chip. */
export function CategoryHash({
  color,
  ink = false,
  size = 16,
}: {
  color: CategoryColor;
  ink?: boolean;
  size?: number;
}) {
  const colors = useColors();
  return (
    <Hash
      size={size}
      color={ink ? categoryInk(color, colors.text) : categoryHex(color)}
      strokeWidth={size <= 12 ? 3 : 2.5}
    />
  );
}

type ChipSize = keyof typeof SIZES;

/**
 * A category as a chip, as in the web app: a # and its name in its color, on a soft wash of the
 * color, with no border. Until it has a name, "Category name" stands in, grayed. `small` sits
 * beside a todo's due date in the list, `medium` by a todo's name, `large` stands on its own, as
 * a preview.
 */
export function CategoryChip({
  name,
  color,
  size = 'medium',
  style,
}: {
  name: string;
  color: CategoryColor;
  size?: ChipSize;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const look = SIZES[size];
  return (
    <View style={[styles.chip, look.chip, { backgroundColor: categoryWash(color) }, style]}>
      <CategoryHash color={color} ink size={look.icon} />
      <Text
        style={[look.text, { color: name ? categoryInk(color, colors.text) : colors.textSubtle }]}
        numberOfLines={1}
      >
        {name || 'Category name'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // As wide as its name, up to the room it's given, where the name is cut short.
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
});

const SIZES = {
  // The size of the due date beside it in the list.
  small: {
    icon: 10,
    ...StyleSheet.create({
      chip: { gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
      text: { flexShrink: 1, fontSize: 11, lineHeight: 16, fontWeight: '500' },
    }),
  },
  medium: {
    icon: 14,
    ...StyleSheet.create({
      chip: { gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
      text: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
    }),
  },
  large: {
    icon: 16,
    ...StyleSheet.create({
      chip: { gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
      text: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
    }),
  },
} as const;
