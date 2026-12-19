import Storage from 'expo-sqlite/kv-store';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import {
  parseCategories,
  parseTodoCategories,
  type Category,
} from '@/lib/categories';

/**
 * A value kept on this phone per account, read once and then from memory, that every hook using
 * it sees change at once.
 */
function phoneStore<T>(prefix: string, parse: (saved: unknown) => T, empty: T) {
  const listeners = new Set<() => void>();
  /** The parsed value per account, so each read hands back the same one until it changes. */
  const remembered = new Map<string, T>();

  const read = (userId: string | null): T => {
    if (!userId) return empty;
    if (remembered.has(userId)) return remembered.get(userId) as T;
    let value = empty;
    try {
      const saved = Storage.getItemSync(prefix + userId);
      if (saved !== null) value = parse(JSON.parse(saved));
    } catch (error) {
      // Unreadable: nothing saved, rather than a broken screen.
      console.warn(`Could not read ${prefix}`, error);
    }
    remembered.set(userId, value);
    return value;
  };

  const save = (userId: string, next: T) => {
    remembered.set(userId, next);
    try {
      Storage.setItemSync(prefix + userId, JSON.stringify(next));
    } catch (error) {
      // It still shows until the app is closed.
      console.warn(`Could not save ${prefix}`, error);
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const useValue = (userId: string | null): T => {
    const getSnapshot = useCallback(() => read(userId), [userId]);
    return useSyncExternalStore(subscribe, getSnapshot);
  };

  return { read, save, useValue };
}

const EMPTY_CATEGORIES: readonly Category[] = [];
const categoryStore = phoneStore('categories.', parseCategories, EMPTY_CATEGORIES);

const EMPTY_LINKS: Readonly<Record<string, string>> = {};
const linkStore = phoneStore('todoCategories.', parseTodoCategories, EMPTY_LINKS);

/** A new id, unlike any other category's. */
function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * The account's categories, oldest first, made in Profile › General › Category. Kept on this
 * phone per account for now, as the web app keeps its own in each browser, until they have a
 * place in the account itself.
 */
export function useCategories(userId: string | null): readonly Category[] {
  return categoryStore.useValue(userId);
}

/** The account's categories, outside React. */
export function getCategories(userId: string | null): readonly Category[] {
  return categoryStore.read(userId);
}

export function addCategory(userId: string, category: Omit<Category, 'id' | 'createdAt'>) {
  categoryStore.save(userId, [
    ...categoryStore.read(userId),
    {
      ...category,
      name: category.name.trim(),
      description: category.description.trim(),
      id: createId(),
      createdAt: Date.now(),
    },
  ]);
}

export function updateCategory(
  userId: string,
  id: string,
  changes: Pick<Category, 'name' | 'description' | 'color'>,
) {
  categoryStore.save(
    userId,
    categoryStore.read(userId).map((category) =>
      category.id === id
        ? {
            ...category,
            ...changes,
            name: changes.name.trim(),
            description: changes.description.trim(),
          }
        : category,
    ),
  );
}

/** Takes a category away. Its todos are in none from then on. */
export function removeCategory(userId: string, id: string) {
  categoryStore.save(
    userId,
    categoryStore.read(userId).filter((category) => category.id !== id),
  );
}

/** Puts a todo in a category, or in none with null. */
export function setTodoCategory(userId: string, todoId: string, categoryId: string | null) {
  const next = { ...linkStore.read(userId) };
  if (categoryId) next[todoId] = categoryId;
  else delete next[todoId];
  linkStore.save(userId, next);
}

/**
 * The category each todo is in, looked up by todo id: undefined for none, and for a todo whose
 * category was deleted. Re-renders when categories or links change.
 */
export function useCategoryOf(userId: string | null): (todoId: string) => Category | undefined {
  const categories = categoryStore.useValue(userId);
  const links = linkStore.useValue(userId);
  return useMemo(() => {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return (todoId: string) => {
      const categoryId = links[todoId];
      return categoryId ? byId.get(categoryId) : undefined;
    };
  }, [categories, links]);
}
