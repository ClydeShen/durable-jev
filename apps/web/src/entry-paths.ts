export function valueAt(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (value, key) =>
        value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined,
      source,
    )
}

export function withValue<T extends object>(source: T, path: string, value: unknown): T {
  const [key, ...rest] = path.split('.')
  if (key === undefined) return source
  const current = (source as Record<string, unknown>)[key]
  const next =
    rest.length === 0 ? value : withValue((current ?? {}) as object, rest.join('.'), value)
  return { ...source, [key]: next }
}

/** Every value at `path`, collecting through arrays met on the way. */
export function valuesAt(source: unknown, path: string): unknown[] {
  const found = path.split('.').reduce<unknown[]>(
    (values, key) =>
      values.flatMap((value) => {
        const items = Array.isArray(value) ? value : [value]
        return items
          .map((item) =>
            item && typeof item === 'object' ? (item as Record<string, unknown>)[key] : undefined,
          )
          .filter((item) => item !== undefined)
      }),
    [source],
  )
  return found.flat()
}
