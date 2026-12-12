import { Environment } from '../types/database';

// Shelf thumbnails use 320; the detail dialog uses 480. Anything else would let
// arbitrary query strings mint uncached transformations.
const COVER_WIDTHS = new Set([320, 480]);

export async function getCover(
  request: Request,
  env: Environment,
  itemId: string,
): Promise<Response> {
  const width = Number(new URL(request.url).searchParams.get('w'));
  if (!/^\d+$/.test(itemId) || !COVER_WIDTHS.has(width)) {
    return new Response('Not Found', { status: 404 });
  }

  const cache = caches.default;
  const cached = await cache.match(request);
  if (cached) return cached;

  const object = await env.COVERS.get(`covers/${itemId}`);
  if (!object) return new Response('Not Found', { status: 404 });

  const image = await env.IMAGES.input(object.body)
    .transform({ width, fit: 'scale-down' })
    .output({ format: 'image/webp', quality: 82 });
  const response = new Response(image.image(), {
    headers: {
      'Content-Type': image.contentType(),
      // URLs carry ?v=<checked_at>, so a re-uploaded cover gets a new URL.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
  await cache.put(request, response.clone());
  return response;
}
