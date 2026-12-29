/**
 * Storage backend for every persisted store.
 *
 * AsyncStorage's web implementation reaches for `window`, which doesn't
 * exist during Expo's static web render (that pass runs in Node). Hitting
 * it there throws and takes the whole render down, so on the server we
 * swap in an in-memory map: the server render just sees default state and
 * the real values load on the client.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createJSONStorage, StateStorage } from 'zustand/middleware';

const memory = new Map<string, string>();

/**
 * Deliberately async, matching AsyncStorage. A synchronous backend would
 * make zustand rehydrate *during* `create()`, before the exported store
 * constant is assigned — and any `onRehydrateStorage` callback that reads
 * the store would then hit a temporal-dead-zone error.
 */
const memoryStorage: StateStorage = {
  getItem: (name) => Promise.resolve(memory.get(name) ?? null),
  setItem: (name, value) => {
    memory.set(name, value);
    return Promise.resolve();
  },
  removeItem: (name) => {
    memory.delete(name);
    return Promise.resolve();
  },
};

/** True only during the Node-side web render. */
export const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';

export function createAppStorage<T>() {
  return createJSONStorage<T>(() => (isServerRender ? memoryStorage : AsyncStorage));
}
