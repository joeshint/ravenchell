/** URL sort value <-> { key, dir }: "created_at" is ascending, "-created_at" descending. */
export function parseSort(value) {
  if (!value) return null;
  return value.startsWith('-') ? { key: value.slice(1), dir: 'desc' } : { key: value, dir: 'asc' };
}

export const formatSort = (sort) => (sort ? `${sort.dir === 'desc' ? '-' : ''}${sort.key}` : '');

/** Applies a { key, dir } sort to a PostgREST query when the key is allowed. */
export function applySort(query, sort, allowed, fallback) {
  if (sort && allowed.includes(sort.key)) {
    return query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id', { ascending: true });
  }
  return fallback(query);
}
