import { useCallback, useSyncExternalStore } from 'react';
import type { AppState, AppStatePatch, RedactionBox } from './types';
import { initialState } from './types';

type Action =
  | { type: 'files/add'; docs: AppState['files'] }
  | { type: 'files/remove'; fileIndex: number }
  | { type: 'navigate'; file?: number; page?: number }
  | { type: 'boxes/set'; boxes: RedactionBox[] }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'bates/set'; bates: AppState['bates'] }
  | { type: 'cursor/set'; n: number }
  | { type: 'boxes/undo' }
  | { type: 'boxes/redo' };

function reducer(state: AppState, a: Action): AppState {
  switch (a.type) {
    case 'files/add':
      return {
        ...state,
        files: [...state.files, ...a.docs],
        currentFile:
          state.currentFile === -1 ? 0 : state.currentFile,
        currentPage: 1,
      };
    case 'files/remove': {
      if (a.fileIndex < 0 || a.fileIndex >= state.files.length)
        return state;
      const removedKey = state.files[a.fileIndex].fileKey;
      const files = state.files.filter((_, i) => i !== a.fileIndex);
      const currentFile =
        a.fileIndex < state.currentFile
          ? state.currentFile - 1
          : a.fileIndex === state.currentFile
            ? Math.min(a.fileIndex, files.length - 1)
            : state.currentFile;
      // Filter out boxes, past, future that reference the removed fileKey
      const boxes = state.boxes.filter((b) => b.fileKey !== removedKey);
      const past = state.past.map((arr) => arr.filter((b) => b.fileKey !== removedKey));
      const future = state.future.map((arr) => arr.filter((b) => b.fileKey !== removedKey));
      return { ...state, files, currentFile, boxes, past, future };
    }
    case 'navigate':
      return {
        ...state,
        currentFile: a.file ?? state.currentFile,
        currentPage: a.page ?? state.currentPage,
      };
    case 'boxes/set':
      return {
        ...state,
        past: [...state.past, state.boxes],
        future: [],
        boxes: a.boxes,
      };
    case 'undo': {
      if (state.past.length === 0) return state;
      const prev = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        future: [state.boxes, ...state.future],
        boxes: prev,
      };
    }
    case 'redo': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        future: state.future.slice(1),
        past: [...state.past, state.boxes],
        boxes: next,
      };
    }
    case 'boxes/undo': {
      if (state.past.length === 0) return state;
      const prev = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        future: [state.boxes, ...state.future],
        boxes: prev,
      };
    }
    case 'boxes/redo': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        future: state.future.slice(1),
        past: [...state.past, state.boxes],
        boxes: next,
      };
    }
    case 'bates/set':
      return { ...state, bates: a.bates };
    case 'cursor/set':
      return { ...state, batesCursor: a.n };
    default:
      return state;
  }
}

// Single shared store: views communicate through window events, so every
// useVault() caller must see the same state. useReducer-per-component gave
// each view an isolated copy (loaded files never reached the other panes).
let vaultState: AppState = initialState();
const vaultListeners = new Set<() => void>();

export function dispatch(action: Action): void {
  const next = reducer(vaultState, action);
  if (next !== vaultState) {
    vaultState = next;
    vaultListeners.forEach((l) => l());
  }
}

export function getVaultState(): AppState {
  return vaultState;
}

function subscribe(fn: () => void): () => void {
  vaultListeners.add(fn);
  return () => {
    vaultListeners.delete(fn);
  };
}

export function useVault() {
  const state = useSyncExternalStore(
    subscribe,
    getVaultState,
    getVaultState,
  );
  const dispatchCb = useCallback((a: Action) => dispatch(a), []);
  return { state, dispatch: dispatchCb };
}

export type Vault = ReturnType<typeof useVault>;

/** Convenience helper for components that take the whole store. */
export function applyPatch(
  state: AppState,
  patch: AppStatePatch,
): AppState {
  if (patch.setBoxes !== undefined) {
    return {
      ...state,
      past: [...state.past, state.boxes],
      future: [],
      boxes: patch.setBoxes,
    };
  }
  return { ...state, ...patch };
}
