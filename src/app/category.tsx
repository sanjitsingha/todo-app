import Ionicons from '@expo/vector-icons/Ionicons';
// Just this icon, not the whole icon set.
import Plus from 'lucide-react-native/icons/plus';
import type { NativeStackNavigationProp } from 'expo-router/native-stack';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { ErrorMessage, PrimaryButton } from '@/components/auth/AuthButtons';
import { AuthField } from '@/components/auth/AuthField';
import { CategoryChip } from '@/components/CategoryChip';
import { createThemedStyles, useColors } from '@/hooks/useTheme';
import {
  CATEGORY_COLORS,
  MAX_CATEGORY_DESCRIPTION_LENGTH,
  categoryHex,
  categoryNameProblem,
  clipCategoryName,
  colorOnColor,
  hueColor,
  hueOf,
  isCustomColor,
  type CategoryColor,
} from '@/lib/categories';
import { useAuth } from '@/store/auth';
import { addCategory, updateCategory, useCategories } from '@/store/categories';

/** Where a new custom color starts on the rainbow: a blue unlike the presets'. */
const FIRST_CUSTOM_HUE = 200;
/** How far one swipe up or down moves a custom color, for screen readers. */
const HUE_STEP = 15;
/** The rainbow's stops, every 30°, in the presets' mid tones. */
const HUE_STOPS = Array.from({ length: 13 }, (_, index) => index * 30);

/**
 * The page for a category, opened from the Category page, as the web app's New category and Edit
 * category: its name, which can have emoji in it, what it's for if the person wants to say, and
 * its color (one of nine, or any other picked on a rainbow), with a preview of its chip. With an
 * `id`, it edits that category; without, it makes a new one.
 */
export default function CategoryScreen() {
  const styles = useStyles();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const nameRef = useRef<TextInputInstance>(null);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const categories = useCategories(userId);
  // Read once, so a change saved from elsewhere doesn't reset what's being typed.
  const [category] = useState(() => categories.find((item) => item.id === id) ?? null);
  const others = categories.filter((item) => item.id !== category?.id);

  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [color, setColor] = useState<CategoryColor>(category?.color ?? CATEGORY_COLORS[0].value);
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = category ? 'Edit category' : 'New category';

  // A new one puts the cursor in the name once the page has slid in, as Password does. (Web has
  // no transitionEnd event, so it uses autoFocus instead.)
  useEffect(() => {
    if (category || Platform.OS === 'web') return;
    const unsubscribe = navigation.addListener('transitionEnd', (event) => {
      if (event.data.closing) return;
      unsubscribe();
      nameRef.current?.focus();
    });
    return unsubscribe;
  }, [navigation, category]);

  const save = () => {
    if (!userId) return;
    const problem = categoryNameProblem(name, others);
    if (problem) {
      setError(problem);
      return;
    }
    if (category) updateCategory(userId, category.id, { name, description, color });
    else addCategory(userId, { name, description, color });
    router.back();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* No maxLength: it counts an emoji as 2 to 11, where the limit counts it as 1. */}
        <AuthField
          ref={nameRef}
          label="Name"
          value={name}
          onChangeText={(text) => {
            setName(clipCategoryName(text));
            setError(null);
          }}
          autoFocus={!category && Platform.OS === 'web'}
          autoComplete="off"
          autoCapitalize="sentences"
          placeholder="Like 🛒 Groceries"
          returnKeyType="done"
        />

        <View>
          <Text style={styles.label}>
            Description <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            style={[styles.description, descriptionFocused && styles.descriptionFocused]}
            value={description}
            onChangeText={setDescription}
            placeholder="What goes in this category?"
            placeholderTextColor={colors.textSubtle}
            multiline
            textAlignVertical="top"
            maxLength={MAX_CATEGORY_DESCRIPTION_LENGTH}
            autoCapitalize="sentences"
            // Just the line cursor, as in AuthField.
            selectionHandleColor="transparent"
            accessibilityLabel="Description, optional"
            onFocus={() => setDescriptionFocused(true)}
            onBlur={() => setDescriptionFocused(false)}
          />
          {/* Only near the limit, as on Feedback. */}
          {description.length > MAX_CATEGORY_DESCRIPTION_LENGTH * 0.8 ? (
            <Text style={styles.count}>
              {description.length} / {MAX_CATEGORY_DESCRIPTION_LENGTH}
            </Text>
          ) : null}
        </View>

        <View>
          <Text style={styles.label}>Color</Text>
          {/* One line: the presets and the custom circle, smaller on a narrow phone. */}
          <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Color">
            {CATEGORY_COLORS.map(({ value, label, hex }) => {
              const selected = value === color;
              return (
                <Swatch
                  key={value}
                  label={label}
                  selected={selected}
                  onPress={() => setColor(value)}
                >
                  <View style={[styles.circle, { backgroundColor: hex }]}>
                    {selected ? <Ionicons name="checkmark" size={16} color="#ffffff" /> : null}
                  </View>
                </Swatch>
              );
            })}
            <Swatch
              label="Custom color"
              selected={isCustomColor(color)}
              onPress={() => {
                if (!isCustomColor(color)) setColor(hueColor(FIRST_CUSTOM_HUE));
              }}
            >
              {isCustomColor(color) ? (
                <View style={[styles.circle, { backgroundColor: categoryHex(color) }]}>
                  <Ionicons name="checkmark" size={16} color={colorOnColor(categoryHex(color))} />
                </View>
              ) : (
                <View style={styles.circle}>
                  <RainbowCircle />
                  <View style={styles.plus}>
                    <Plus size={16} color="#ffffff" strokeWidth={2.5} />
                  </View>
                </View>
              )}
            </Swatch>
          </View>
          {/* A custom color is picked along the rainbow. */}
          {isCustomColor(color) ? (
            <HueBar hue={hueOf(categoryHex(color))} onChange={(hue) => setColor(hueColor(hue))} />
          ) : null}
        </View>

        <View>
          <Text style={styles.label}>Preview</Text>
          <CategoryChip name={name.trim()} color={color} size="large" />
        </View>

        <ErrorMessage message={error} />
        <PrimaryButton
          label={category ? 'Save' : 'Create category'}
          onPress={save}
          disabled={!name.trim()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * A color circle in the row, as a radio: an even share of the row, at most 36pt, with a ring
 * round it when picked.
 */
function Swatch({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.cell}>
      <Pressable
        onPress={onPress}
        hitSlop={4}
        style={[styles.ring, selected && styles.ringSelected]}
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ checked: selected }}
      >
        {children}
      </Pressable>
    </View>
  );
}

/** The custom circle before one's picked: the rainbow, in twelve slices. */
function RainbowCircle() {
  const size = 32;
  const radius = size / 2;
  const point = (degrees: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${radius + radius * Math.cos(radians)} ${radius + radius * Math.sin(radians)}`;
  };
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`}>
      {HUE_STOPS.slice(0, 12).map((hue) => (
        <Path
          key={hue}
          d={`M ${radius} ${radius} L ${point(hue)} A ${radius} ${radius} 0 0 1 ${point(hue + 30)} Z`}
          fill={hueColor(hue + 15)}
        />
      ))}
    </Svg>
  );
}

const HUE_BAR_HEIGHT = 28;
const HUE_THUMB_SIZE = 24;

/**
 * The rainbow a custom color is picked along: tap or drag on it, and the circle shows where the
 * color is. Screen readers swipe up or down to move it.
 */
function HueBar({ hue, onChange }: { hue: number; onChange: (hue: number) => void }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);

  const pick = (x: number) => {
    if (width > 0) onChange((Math.min(Math.max(x / width, 0), 1) * 360) % 360);
  };

  return (
    <View
      style={styles.hueBar}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      // Takes the touch, and keeps it while dragging, so the page doesn't scroll instead.
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => pick(event.nativeEvent.locationX)}
      onResponderMove={(event) => pick(event.nativeEvent.locationX)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Custom color"
      accessibilityValue={{ min: 0, max: 359, now: Math.round(hue) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        const step = event.nativeEvent.actionName === 'increment' ? HUE_STEP : -HUE_STEP;
        onChange((hue + step + 360) % 360);
      }}
    >
      <Svg width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="hues" x1="0" y1="0" x2="1" y2="0">
            {HUE_STOPS.map((stop) => (
              <Stop key={stop} offset={stop / 360} stopColor={hueColor(stop)} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect
          width="100%"
          height="100%"
          rx={HUE_BAR_HEIGHT / 2}
          ry={HUE_BAR_HEIGHT / 2}
          fill="url(#hues)"
        />
      </Svg>
      {width > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.hueThumb,
            {
              left: Math.min(
                Math.max((hue / 360) * width - HUE_THUMB_SIZE / 2, 0),
                width - HUE_THUMB_SIZE,
              ),
              backgroundColor: hueColor(hue),
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  page: {
    flex: 1,
    backgroundColor: colors.page,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 20,
  },
  // As AuthField's label.
  label: {
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  optional: {
    fontWeight: '400',
    color: colors.textMuted,
  },
  // As Feedback's message, a few lines tall.
  description: {
    minHeight: 96,
    maxHeight: 200,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    // Hides the browser's focus box on web.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  descriptionFocused: {
    borderColor: colors.primary,
  },
  count: {
    marginTop: 6,
    alignSelf: 'flex-end',
    fontSize: 13,
    color: colors.textMuted,
  },
  swatches: {
    flexDirection: 'row',
    gap: 2,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
  },
  // Always 2pt of border, clear until picked, so picking one doesn't move the others.
  ring: {
    width: '100%',
    maxWidth: 36,
    aspectRatio: 1,
    padding: 2,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  ringSelected: {
    borderColor: colors.ink,
  },
  circle: {
    flex: 1,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: {
    position: 'absolute',
  },
  hueBar: {
    marginTop: 14,
    height: HUE_BAR_HEIGHT,
    justifyContent: 'center',
  },
  hueThumb: {
    position: 'absolute',
    width: HUE_THUMB_SIZE,
    height: HUE_THUMB_SIZE,
    borderRadius: HUE_THUMB_SIZE / 2,
    borderWidth: 3,
    borderColor: '#ffffff',
    elevation: 3,
    shadowColor: colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
}));
