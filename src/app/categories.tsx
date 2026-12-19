// Just this icon, not the whole icon set.
import Plus from 'lucide-react-native/icons/plus';
import { Stack, useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryHash } from '@/components/CategoryChip';
import { OverflowMenu } from '@/components/OverflowMenu';
import { createThemedStyles, useColors } from '@/hooks/useTheme';
import type { Category } from '@/lib/categories';
import { useAuth } from '@/store/auth';
import { removeCategory, useCategories } from '@/store/categories';

/** A category: its #, its name and what it's for, and ⋮ with Edit and Delete. */
function CategoryRow({
  category,
  onEdit,
  onDelete,
}: {
  category: Category;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <CategoryHash color={category.color} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {category.name}
        </Text>
        {category.description ? (
          <Text style={styles.rowDescription} numberOfLines={2}>
            {category.description}
          </Text>
        ) : null}
      </View>
      <OverflowMenu
        accessibilityLabel={`${category.name} options`}
        actions={[
          { label: 'Edit', onPress: onEdit },
          { label: 'Delete', onPress: onDelete, destructive: true },
        ]}
      />
    </View>
  );
}

/**
 * The Category page, opened from General, as the web app's Settings › General › Category: the
 * categories made so far, oldest first, each with Edit and Delete in its ⋮, and Add in the header.
 * Add and Edit open the category's own page (src/app/category.tsx). Kept on the phone and
 * synced with the account, so they're the same as the web app's (src/store/categories.ts).
 */
export default function CategoriesScreen() {
  const styles = useStyles();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const categories = useCategories(userId);

  // Asks first: the todos in it lose their category.
  const confirmDelete = (category: Category) => {
    Alert.alert(
      `Delete “${category.name}”?`,
      'It’s deleted in the web app too. Its todos stay, with no category.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (userId) removeCategory(userId, category.id);
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/category')}
              hitSlop={8}
              style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
              accessibilityRole="button"
              accessibilityLabel="Add category"
            >
              <Plus size={18} color={colors.ink} />
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        data={categories}
        keyExtractor={(category) => category.id}
        renderItem={({ item }) => (
          <CategoryRow
            category={item}
            onEdit={() => router.push({ pathname: '/category', params: { id: item.id } })}
            onDelete={() => confirmDelete(item)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <Text style={styles.intro}>
            Organize your todos by category: pick one when you add a todo, or in its details.
            They’re the same here and in the web app.
          </Text>
        }
        ListEmptyComponent={<Text style={styles.message}>No categories yet.</Text>}
      />
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  page: {
    flex: 1,
    backgroundColor: colors.page,
  },
  content: {
    paddingTop: 8,
  },
  intro: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  message: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 15,
    color: colors.textMuted,
  },
  // Same as Recently deleted's rows. The ⋮ is pulled right by its padding, so it meets the edge.
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingStart: 16,
    paddingEnd: 8,
    paddingVertical: 10,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 16,
    color: colors.text,
  },
  rowDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
    backgroundColor: colors.border,
  },
  // Its text ends 16pt from the edge, where Profile's bell does.
  add: {
    marginEnd: 4,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  addPressed: {
    backgroundColor: colors.inputBackground,
  },
  addText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
}));
