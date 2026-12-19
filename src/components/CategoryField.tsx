import Ionicons from '@expo/vector-icons/Ionicons';
// Just this icon, not the whole icon set.
import Hash from 'lucide-react-native/icons/hash';
import { useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type PressableInstance,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { CategoryHash } from '@/components/CategoryChip';
import { createThemedStyles, useColors } from '@/hooks/useTheme';
import type { Category } from '@/lib/categories';

type Anchor = { x: number; y: number; width: number; height: number };

/** Space between the row and its menu. */
const MENU_GAP = 4;
const ITEM_HEIGHT = 44;
const MENU_PADDING = 6;
/** Six and a half items, so a longer list shows it scrolls. */
const MENU_MAX_HEIGHT = 6.5 * ITEM_HEIGHT + MENU_PADDING * 2;
const MENU_WIDTH = 240;
/** The menu never comes closer than this to the screen's edges. */
const SCREEN_MARGIN = 16;
/** If the keyboard says it's gone but never does, open the menu anyway after this long. */
const KEYBOARD_WAIT_MS = 500;
/** The menu's quick fade in as it opens, as the ⋮ menu's (src/components/OverflowMenu.tsx). */
const MENU_FADE_IN = FadeIn.duration(120);

type Props = {
  categories: readonly Category[];
  /** The picked category's id, or null for none. */
  value: string | null;
  onChange: (value: string | null) => void;
};

/**
 * Category row in the add-todo sheet and a todo's details, as in the web app: a # and "Category"
 * on the left, and the picked one (a # in its color and its name) or None on the right. Tapping
 * it opens a menu of None and every category, under the row at its right edge (above it when
 * there isn't room below). With no categories made yet, it says where to make one.
 */
export function CategoryField({ categories, value, onChange }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const triggerRef = useRef<PressableInstance>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Where the row was when the menu last opened.
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [layerHeight, setLayerHeight] = useState(windowHeight);

  const chosen = categories.find((category) => category.id === value);

  const label = (
    <View style={styles.label}>
      <Hash size={20} color={colors.ink} />
      <Text style={styles.labelText}>Category</Text>
    </View>
  );

  if (categories.length === 0) {
    return (
      <View style={styles.row} accessible accessibilityLabel="Category, none. Add one in Profile, General">
        {label}
        <Text style={styles.valueEmpty}>Add one in Profile</Text>
      </View>
    );
  }

  const measureAndOpen = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      setIsOpen(true);
    });
  };

  const open = () => {
    if (!Keyboard.isVisible()) {
      measureAndOpen();
      return;
    }
    // A sheet moves back down as the keyboard goes, taking the row with it, so the menu is
    // placed once the keyboard is gone.
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      subscription.remove();
      clearTimeout(fallback);
      requestAnimationFrame(measureAndOpen);
    });
    fallback = setTimeout(() => {
      subscription.remove();
      measureAndOpen();
    }, KEYBOARD_WAIT_MS);
    Keyboard.dismiss();
  };

  const close = () => setIsOpen(false);

  const pick = (next: string | null) => {
    onChange(next);
    close();
  };

  const options: { id: string | null; name: string; category: Category | null }[] = [
    { id: null, name: 'None', category: null },
    ...categories.map((category) => ({ id: category.id, name: category.name, category })),
  ];
  const menuHeight = Math.min(options.length * ITEM_HEIGHT + MENU_PADDING * 2, MENU_MAX_HEIGHT);
  const menuWidth = Math.min(MENU_WIDTH, windowWidth - 2 * SCREEN_MARGIN);
  const opensUp =
    anchor !== null &&
    anchor.y + anchor.height + MENU_GAP + menuHeight > layerHeight - SCREEN_MARGIN &&
    anchor.y - MENU_GAP - menuHeight >= SCREEN_MARGIN;

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={open}
        style={styles.row}
        android_ripple={{ color: colors.ripple }}
        accessibilityRole="button"
        accessibilityLabel={`Category, ${chosen?.name ?? 'none'}`}
        accessibilityHint="Opens the list of categories"
        accessibilityState={{ expanded: isOpen }}
      >
        {label}
        <View style={styles.value}>
          {chosen ? <CategoryHash color={chosen.color} /> : null}
          <Text style={chosen ? styles.valueText : styles.valueEmpty} numberOfLines={1}>
            {chosen?.name ?? 'None'}
          </Text>
          <Ionicons
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.iconInactive}
          />
        </View>
      </Pressable>

      {/* Full-screen and edge-to-edge, so window coordinates line up with the row. */}
      <Modal
        visible={isOpen}
        transparent
        animationType="none"
        onRequestClose={close}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          onLayout={(event) => setLayerHeight(event.nativeEvent.layout.height)}
          accessibilityLabel="Close menu"
        />
        {anchor ? (
          <Animated.View
            entering={MENU_FADE_IN}
            style={[
              styles.menu,
              { width: menuWidth, maxHeight: menuHeight },
              opensUp
                ? { bottom: layerHeight - anchor.y + MENU_GAP }
                : { top: anchor.y + anchor.height + MENU_GAP },
              {
                right: Math.max(windowWidth - (anchor.x + anchor.width), SCREEN_MARGIN),
              },
            ]}
            accessibilityRole="menu"
            accessibilityLabel="Category"
          >
            <ScrollView contentContainerStyle={styles.menuContent} bounces={false}>
              {options.map((option) => {
                const selected = option.id === (chosen?.id ?? null);
                return (
                  <Pressable
                    key={option.id ?? 'none'}
                    onPress={() => pick(option.id)}
                    style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected }}
                  >
                    {option.category ? (
                      <CategoryHash color={option.category.color} />
                    ) : (
                      <View style={styles.hashSpace} />
                    )}
                    <Text
                      style={[styles.itemText, !option.category && styles.itemTextNone]}
                      numberOfLines={1}
                    >
                      {option.name}
                    </Text>
                    {selected ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}

// The same as the Duration and Reminder rows.
const useStyles = createThemedStyles((colors) => ({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    // Keeps the Android ripple inside the row.
    overflow: 'hidden',
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  labelText: {
    fontSize: 16,
    color: colors.text,
  },
  // Shrinks before the label does, cutting a long name short.
  value: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valueText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  valueEmpty: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.textMuted,
  },
  menu: {
    position: 'absolute',
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 8,
    shadowColor: colors.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    overflow: 'hidden',
  },
  menuContent: {
    paddingVertical: MENU_PADDING,
  },
  item: {
    minHeight: ITEM_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemPressed: {
    backgroundColor: colors.inputBackground,
  },
  // Where a category's # is, so None lines up with the names.
  hashSpace: {
    width: 16,
  },
  itemText: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },
  itemTextNone: {
    color: colors.textMuted,
  },
}));
