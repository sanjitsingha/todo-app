import Storage from 'expo-sqlite/kv-store';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { parseCategories, type Category } from '@/lib/categories';

/**
 * A category as the phone keeps it: the category, and what syncing needs to know about it
 * (src/lib/categorySync.ts).
 */
export type StoredCategory = Category & {
  /** When it last changed on the phone, to tell whether it changed again while being sent. */
  updatedAt: number;
  /** Changed (or made, or deleted) on the phone since it was last sent to the account. */
  unsynced: boolean;
  /** Deleted on the phone: kept, out of sight, until the account hears of it. */
  deleted: boolean;
  /**
   * Made before categories were kept in the account. Until it first reaches the account, it
   * becomes the account's category of the same name, if there is one (one made on the web).
   */
  legacy: boolean;
};

type Snapshot = {
  all: readonly StoredCategory[];
  /** The ones not deleted, oldest first: what the app shows. */
  live: readonly Category[];
};

const KEY_PREFIX = 'categoryList.';
const EMPTY: Snapshot = { all: [], live: [] };
const listeners = new Set<() => void>();
/** Per account, so each read hands back the same snapshot until it changes. */
const remembered = new Map<string, Snapshot>();

function parseStored(saved: unknown): StoredCategory[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((item: unknown): StoredCategory[] => {
    const [category] = parseCategories([item]);
    if (!category) return [];
    const { updatedAt, unsynced, deleted, legacy } = item as Record<string, unknown>;
    return [
      {
        ...category,
        updatedAt: typeof updatedAt === 'number' ? updatedAt : 0,
        unsynced: unsynced === true,
        deleted: deleted === true,
        legacy: legacy === true,
      },
    ];
  });
}

function snapshotOf(all: readonly StoredCategory[]): Snapshot {
  const live = all
    .filter((category) => !category.deleted)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  return { all, live };
}

function read(userId: string | null): Snapshot {
  if (!userId) return EMPTY;
  const known = remembered.get(userId);
  if (known) return known;
  let all: StoredCategory[] = [];
  try {
    const saved = Storage.getItemSync(KEY_PREFIX + userId);
    if (saved !== null) all = parseStored(JSON.parse(saved));
  } catch (error) {
    // Unreadable: nothing saved, rather than a broken screen. The next sync brings them back.
    console.warn('Could not read categories', error);
  }
  const snapshot = snapshotOf(all);
  remembered.set(userId, snapshot);
  return snapshot;
}

/**
 * Changes `userId`'s categories and saves them on the phone. An update that returns the same
 * list changes nothing.
 */
export function updateStoredCategories(
  userId: string,
  update: (current: readonly StoredCategory[]) => readonly StoredCategory[],
) {
  const current = read(userId).all;
  const next = update(current);
  if (next === current) return;
  remembered.set(userId, snapshotOf(next));
  try {
    Storage.setItemSync(KEY_PREFIX + userId, JSON.stringify(next));
  } catch (error) {
    // It still shows until the app is closed, and syncing still sends it.
    console.warn('Could not save categories', error);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useSnapshot(userId: string | null): Snapshot {
  const getSnapshot = useCallback(() => read(userId), [userId]);
  return useSyncExternalStore(subscribe, getSnapshot);
}

/** A new id, unlike any other category's. */
function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * The account's categories, oldest first, made in Profile › General › Category here or in the
 * web app's Settings. Kept on the phone, so they work offline, and synced with the account.
 */
export function useCategories(userId: string | null): readonly Category[] {
  return useSnapshot(userId).live;
}

/** The account's categories, outside React. */
export function getCategories(userId: string | null): readonly Category[] {
  return read(userId).live;
}

/** Every category the phone keeps for `userId`, deleted ones not sent yet included. */
export function getStoredCategories(userId: string): readonly StoredCategory[] {
  return read(userId).all;
}

/** Every category the phone keeps for `userId`, for seeing what waits to be sent. */
export function useStoredCategories(userId: string | null): readonly StoredCategory[] {
  return useSnapshot(userId).all;
}

export function addCategory(
  userId: string,
  category: Pick<Category, 'name' | 'description' | 'color'>,
) {
  const now = Date.now();
  updateStoredCategories(userId, (current) => [
    ...current,
    {
      ...category,
      name: category.name.trim(),
      description: category.description.trim(),
      id: createId(),
      createdAt: now,
      updatedAt: now,
      unsynced: true,
      deleted: false,
      legacy: false,
    },
  ]);
}

export function updateCategory(
  userId: string,
  id: string,
  changes: Pick<Category, 'name' | 'description' | 'color'>,
) {
  updateStoredCategories(userId, (current) =>
    current.map((category) =>
      category.id === id
        ? {
            ...category,
            ...changes,
            name: changes.name.trim(),
            description: changes.description.trim(),
            updatedAt: Date.now(),
            unsynced: true,
          }
        : category,
    ),
  );
}

/**
 * Deletes a category, here and, at the next sync, in the account and so on the web too. Its
 * todos stay where they are, in no category.
 */
export function removeCategory(userId: string, id: string) {
  updateStoredCategories(userId, (current) =>
    current.map((category) =>
      category.id === id
        ? { ...category, deleted: true, updatedAt: Date.now(), unsynced: true }
        : category,
    ),
  );
}

/**
 * The category a todo (or its history) is in: undefined for none, and for one whose category
 * was deleted. Re-renders when the categories change.
 */
export function useCategoryOf(
  userId: string | null,
): (item: { categoryId?: string }) => Category | undefined {
  const categories = useCategories(userId);
  return useMemo(() => {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return ({ categoryId }: { categoryId?: string }) =>
      categoryId ? byId.get(categoryId) : undefined;
  }, [categories]);
}
