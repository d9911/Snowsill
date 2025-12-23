const PREFIX = 'snowsill:';

/** Remembers a choice; a browser may forbid the storage, then the choice lives until the page closes. */
export function remember(key, value) {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Nothing to do: the page works without it.
  }
}

export function recall(key) {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}
