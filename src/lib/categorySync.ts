import Storage from 'expo-sqlite/kv-store';

import {
  categoryNameKey,
  fromCategoryRows,
  parseCategories,
  parseTodoCategories,
  toCategoryRow,
  type Category,
} from '@/lib/categories';
import { supabase } from '@/lib/supabase';
import {
  getStoredCategories,
  updateStoredCategories,
  type StoredCategory,
} from '@/store/categories';
import { updateTodos } from '@/store/todos';

/** Where the phone kept categories, and which todo was in which, before they were in the account. */
const legacyKeys = (userId: string) => ({
  categories: `categories.${userId}`,
  links: `todoCategories.${userId}`,
});

function readLegacy(key: string): unknown {
  try {
    const saved = Storage.getItemSync(key);
    return saved === null ? undefined : JSON.parse(saved);
  } catch {
    // Unreadable: nothing to bring over.
    return undefined;
  }
}

/**
 * Brings over the categories kept on the phone before they were in the account, and puts the
 * todos back in them, all on the phone, so it works offline. They're sent like new ones; on
 * the way, one named like a category the account has already becomes that one (pullCategories).
 */
function moveLegacyCategories(userId: string) {
  const keys = legacyKeys(userId);
  let present = false;
  try {
    present = Storage.getItemSync(keys.categories) !== null || Storage.getItemSync(keys.links) !== null;
  } catch {
    // Unreadable storage: nothing to bring over.
  }
  if (!present) return;

  const kept = parseCategories(readLegacy(keys.categories));
  const links = parseTodoCategories(readLegacy(keys.links));
  const now = Date.now();
  /** Each kept category's id from now on. */
  const idFor = new Map<string, string>();

  updateStoredCategories(userId, (current) => {
    const ids = new Set(current.map((category) => category.id));
    const byName = new Map(
      current
        .filter((category) => !category.deleted)
        .map((category) => [categoryNameKey(category.name), category.id]),
    );
    const added: StoredCategory[] = [];
    for (const category of kept) {
      const key = categoryNameKey(category.name);
      const match = ids.has(category.id) ? category.id : byName.get(key);
      if (match) {
        idFor.set(category.id, match);
        continue;
      }
      idFor.set(category.id, category.id);
      byName.set(key, category.id);
      added.push({
        ...category,
        updatedAt: now,
        unsynced: true,
        deleted: false,
        legacy: true,
      });
    }
    return added.length > 0 ? [...current, ...added] : current;
  });

  updateTodos((current) => {
    let any = false;
    const next = current.map((todo) => {
      const categoryId = idFor.get(links[todo.id] ?? '');
      if (!categoryId || todo.categoryId !== undefined) return todo;
      if (todo.userId !== undefined && todo.userId !== userId) return todo;
      any = true;
      return { ...todo, categoryId, unsynced: true, updatedAt: now };
    });
    return any ? next : current;
  });

  try {
    Storage.removeItemSync(keys.categories);
    Storage.removeItemSync(keys.links);
  } catch (error) {
    // Brought over again next time, which changes nothing.
    console.warn('Could not clear the old categories', error);
  }
}

function sameCategory(a: Category, b: Category): boolean {
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.color === b.color &&
    a.createdAt === b.createdAt
  );
}

/**
 * Brings in the account's categories, as made or changed on the web or another phone. A
 * category changed on the phone and not sent yet keeps the phone's version (it's sent next);
 * one deleted elsewhere goes from the phone too. Categories are few, so it asks for them all.
 */
async function pullCategories(userId: string) {
  if (!supabase) return;
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null);
  if (error) throw error;
  const remote = fromCategoryRows(data);
  const remoteById = new Map(remote.map((category) => [category.id, category]));
  const remoteByName = new Map(remote.map((category) => [categoryNameKey(category.name), category.id]));
  /** Categories from before the account that turn out to be the account's, by name. */
  const sameAs = new Map<string, string>();
  const now = Date.now();

  updateStoredCategories(userId, (current) => {
    let any = false;
    const kept = new Set<string>();
    const next: StoredCategory[] = [];
    for (const local of current) {
      const fresh = remoteById.get(local.id);
      if (local.unsynced) {
        const match =
          local.legacy && !local.deleted && !fresh
            ? remoteByName.get(categoryNameKey(local.name))
            : undefined;
        if (match) {
          sameAs.set(local.id, match);
          any = true;
          continue;
        }
        next.push(local);
        kept.add(local.id);
        continue;
      }
      if (!fresh) {
        // Deleted in the account.
        any = true;
        continue;
      }
      kept.add(local.id);
      if (sameCategory(local, fresh)) {
        next.push(local);
        continue;
      }
      next.push({ ...local, ...fresh });
      any = true;
    }
    for (const fresh of remote) {
      if (kept.has(fresh.id)) continue;
      next.push({ ...fresh, updatedAt: now, unsynced: false, deleted: false, legacy: false });
      any = true;
    }
    return any ? next : current;
  });

  if (sameAs.size === 0) return;
  updateTodos((current) => {
    let any = false;
    const next = current.map((todo) => {
      const categoryId = sameAs.get(todo.categoryId ?? '');
      if (!categoryId) return todo;
      any = true;
      return { ...todo, categoryId, unsynced: true, updatedAt: now };
    });
    return any ? next : current;
  });
}

/** Sends the categories made, changed or deleted on the phone to the account. */
async function pushCategories(userId: string) {
  if (!supabase) return;
  const waiting = getStoredCategories(userId).filter((category) => category.unsynced);
  if (waiting.length === 0) return;
  const deletedAt = new Date().toISOString();
  const { error } = await supabase.from('categories').upsert(
    waiting.map((category) => ({
      ...toCategoryRow(category, userId),
      deleted_at: category.deleted ? deletedAt : null,
    })),
    { onConflict: 'user_id,id' },
  );
  if (error) throw error;

  // Sent, unless it changed again while this was on its way: then it goes next time. A deleted
  // one the account now knows of can go.
  const sent = new Map(waiting.map((category) => [category.id, category.updatedAt]));
  updateStoredCategories(userId, (current) => {
    let any = false;
    const next = current.flatMap((category) => {
      if (!category.unsynced || sent.get(category.id) !== category.updatedAt) return [category];
      any = true;
      return category.deleted ? [] : [{ ...category, unsynced: false, legacy: false }];
    });
    return any ? next : current;
  });
}

/**
 * Makes the phone's categories and `userId`'s account agree: brings over ones kept on the
 * phone from before, brings in what changed elsewhere, then sends what changed here. Run before
 * the todos sync, so a todo never reaches the account before the category it's in, and todos
 * moved to the account's category of the same name go up in the same sync. Throws if the
 * network or Supabase fails partway; the next sync picks up where it stopped.
 */
export async function syncCategories(userId: string) {
  moveLegacyCategories(userId);
  if (!supabase) return;
  await pullCategories(userId);
  await pushCategories(userId);
}
