function normalizeValue(value: unknown) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value && typeof value === "object" && "toJSON" in value && typeof (value as { toJSON: () => unknown }).toJSON === "function") {
    return (value as { toJSON: () => unknown }).toJSON();
  }

  return value;
}

function areEqual(left: unknown, right: unknown) {
  return JSON.stringify(normalizeValue(left)) === JSON.stringify(normalizeValue(right));
}

export function buildDiff<T extends Record<string, unknown>>(previous: T, next: T, keys: (keyof T)[]) {
  const changes: Record<string, { from: unknown; to: unknown }> = {};

  for (const key of keys) {
    const before = previous[key];
    const after = next[key];

    if (!areEqual(before, after)) {
      changes[String(key)] = {
        from: normalizeValue(before),
        to: normalizeValue(after)
      };
    }
  }

  return changes;
}
