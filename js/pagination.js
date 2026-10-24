export const PAGE_SIZE = 20;
export function paginate(items, requestedPage = 1) {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(requestedPage) || 1));
  const offset = (page - 1) * PAGE_SIZE;
  return { items: items.slice(offset, offset + PAGE_SIZE), page, pages, total,
    start: total ? offset + 1 : 0, end: Math.min(offset + PAGE_SIZE, total) };
}
