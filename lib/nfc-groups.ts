export const groupIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const tagSlugPattern = /^[A-Za-z0-9_-]{8,32}$/;

export function groupOptionsPath(id: string) {
  return `/opciones/grupo/${id}`;
}

export function groupEntryUrl(id: string, slug: string) {
  return `${groupOptionsPath(id)}?origen=${encodeURIComponent(slug)}`;
}
