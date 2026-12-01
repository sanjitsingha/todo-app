import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

/** The tabs Dooist can open on. */
export type DefaultTab = 'overview' | 'today';

const STORAGE_PREFIX = 'defaultTab.';

const saved = new Map<string, DefaultTab>();
/** The account that has got to its opening tab, or null before that (or signed out). */
let openedFor: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  listeners.forEach((listener) => listener());
}

function readDefaultTab(userId: string | null): DefaultTab {
  if (!userId) return 'today';
  let tab = saved.get(userId);
  if (!tab) {
    try {
      tab = Storage.getItemSync(STORAGE_PREFIX + userId) === 'overview' ? 'overview' : 'today';
    } catch {
      tab = 'today';
    }
    saved.set(userId, tab);
  }
  return tab;
}

/**
 * Picks the tab Dooist opens on (Profile › General). Kept on this phone per account, as the web
 * app keeps it in each browser.
 */
export function setDefaultTab(userId: string, tab: DefaultTab) {
  saved.set(userId, tab);
  try {
    Storage.setItemSync(STORAGE_PREFIX + userId, tab);
  } catch (error) {
    console.warn('Could not save the default tab', error);
  }
  notify();
}

/** The tab Dooist opens on for this account. Today until another is picked. */
export function useDefaultTab(userId: string | null): DefaultTab {
  return useSyncExternalStore(subscribe, () => readDefaultTab(userId));
}

/**
 * Notes that this account has got to the tab it opens on, so going to Today from then on stays
 * on Today. Null on signing out, so signing in opens on the default tab again.
 */
export function setOpenedFor(userId: string | null) {
  if (openedFor === userId) return;
  openedFor = userId;
  notify();
}

/**
 * Whether the app is still to move on to Overview: it has just been opened (or signed in to),
 * which always starts at Today (the / route), and this account opens on Overview.
 */
export function useOpensOnOverview(userId: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => userId !== null && openedFor !== userId && readDefaultTab(userId) === 'overview',
  );
}
