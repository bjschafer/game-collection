import archivo from '../assets/fonts/archivo.woff2';

export const ARCHIVO_URL = '/fonts/archivo.woff2?v=1';

export function getArchivo(): Response {
  return new Response(archivo, {
    headers: {
      'Content-Type': 'font/woff2',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
