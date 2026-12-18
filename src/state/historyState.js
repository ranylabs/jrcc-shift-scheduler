import { useEffect, useMemo, useState } from 'react';

const HISTORY_STORAGE_PREFIX = 'JRCC_HISTORY_V1';
const LAST_MONTH_SUFFIX = '__last_month__';

export function applyRosterToHistory(history, employees, reducer) {
  const action = { type: 'SET_EMPLOYEES', payload: employees };
  return {
    ...history,
    past: history.past.map(entry => reducer(entry, action)),
    present: reducer(history.present, action),
    future: history.future.map(entry => reducer(entry, action))
  };
}

export function useHistoryReducer(reducer, initialPresent, options = {}) {
  const [history, setHistory] = useState(() => loadInitialHistory(initialPresent, options));

  const dispatch = (action) => {
    if (action?.type === 'UNDO') {
      setHistory((current) => {
        if (current.past.length === 0) {
          return current;
        }

        const previous = current.past[current.past.length - 1];
        return {
          past: current.past.slice(0, -1),
          present: previous,
          future: [current.present, ...current.future]
        };
      });
      return;
    }

    if (action?.type === 'REDO') {
      setHistory((current) => {
        if (current.future.length === 0) {
          return current;
        }

        const [next, ...rest] = current.future;
        return {
          past: [...current.past, current.present],
          present: next,
          future: rest
        };
      });
      return;
    }

    if (action?.type === 'REPLACE') {
      setHistory((current) => ({
        past: [...current.past, current.present],
        present: action.payload,
        future: []
      }));
      return;
    }

    if (action?.type === 'RESET') {
      setHistory({
        past: [],
        present: action.payload,
        future: []
      });
      return;
    }

    setHistory((current) => {
      const next = reducer(current.present, action);
      if (next === current.present) {
        return current;
      }

      if (action?.type === 'SET_MONTH') {
        const restored = loadStoredHistory(buildStorageKey(options, next?.monthKey));
        if (restored) {
          return applyRosterToHistory(restored, next.employees, reducer);
        }

        return {
          past: [],
          present: next,
          future: []
        };
      }

      if (action?.type === 'SET_EMPLOYEES') {
        return applyRosterToHistory(current, action.payload, reducer);
      }

      if (action?.type === 'LOAD_MONTH') {
        return {
          past: current.past,
          present: next,
          future: current.future
        };
      }

      return {
        past: [...current.past, current.present],
        present: next,
        future: []
      };
    });
  };

  useEffect(() => {
    const storageKey = buildStorageKey(options, history.present?.monthKey);
    if (!storageKey) {
      return;
    }

    persistHistory(storageKey, history);
  }, [history, options]);

  return useMemo(
    () => ({
      state: history.present,
      dispatch,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0
    }),
    [history]
  );
}

function loadInitialHistory(initialPresent, options) {
  const preferredMonthKey = getLastStoredMonthKey(options) || initialPresent?.monthKey;
  const restored = loadStoredHistory(buildStorageKey(options, preferredMonthKey));
  if (restored) {
    return restored;
  }

  return {
    past: [],
    present: initialPresent,
    future: []
  };
}

function buildStorageKey(options, monthKey) {
  if (!monthKey) {
    return '';
  }

  const prefix = options.storagePrefix ?? HISTORY_STORAGE_PREFIX;
  return `${prefix}:${monthKey}`;
}

function loadStoredHistory(storageKey) {
  if (!storageKey || typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!isValidHistoryShape(parsed)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function persistHistory(storageKey, history) {
  if (!storageKey || typeof window === 'undefined') {
    return;
  }

  persistLastStoredMonthKey(storageKey, history.present?.monthKey);

  let nextHistory = history;

  while (true) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextHistory));
      return;
    } catch {
      const trimmed = trimHistoryForStorage(nextHistory);
      if (!trimmed) {
        return;
      }
      nextHistory = trimmed;
    }
  }
}

function trimHistoryForStorage(history) {
  const past = history.past ?? [];
  const future = history.future ?? [];

  if (past.length === 0 && future.length === 0) {
    return null;
  }

  const pastTrimCount = Math.max(1, Math.ceil(past.length * 0.1));
  const futureTrimCount = Math.max(1, Math.ceil(future.length * 0.1));

  return {
    past: past.length > 0 ? past.slice(pastTrimCount) : past,
    present: history.present,
    future: future.length > 0 ? future.slice(0, Math.max(0, future.length - futureTrimCount)) : future
  };
}

function isValidHistoryShape(value) {
  return (
    value &&
    typeof value === 'object' &&
    Array.isArray(value.past) &&
    'present' in value &&
    Array.isArray(value.future)
  );
}

function getLastStoredMonthKey(options) {
  if (typeof window === 'undefined') {
    return '';
  }

  try {
    return window.localStorage.getItem(buildLastMonthKey(options)) ?? '';
  } catch {
    return '';
  }
}

function persistLastStoredMonthKey(storageKey, monthKey) {
  if (!storageKey || !monthKey || typeof window === 'undefined') {
    return;
  }

  try {
    const prefix = storageKey.slice(0, storageKey.lastIndexOf(':'));
    window.localStorage.setItem(`${prefix}:${LAST_MONTH_SUFFIX}`, monthKey);
  } catch {
    // ignore
  }
}

function buildLastMonthKey(options) {
  const prefix = options.storagePrefix ?? HISTORY_STORAGE_PREFIX;
  return `${prefix}:${LAST_MONTH_SUFFIX}`;
}
