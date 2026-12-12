import { getCover } from './handlers/covers';
import { getArchivo } from './handlers/fonts';
import { getCategory, getGameById, getPlatforms } from './handlers/games';
import { getIcon } from './handlers/icons';
import { getCollectionPage } from './pages/collection';
import { getHomePage } from './pages/home';
import { Environment } from './types/database';
import { Router } from './utils/router';

const router = new Router();
const html = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

router.get('/api/games', async (_request: Request, env: Environment) => getCategory(env, 'games'));
router.get('/api/consoles', async (_request: Request, env: Environment) =>
  getCategory(env, 'consoles'),
);
router.get('/api/accessories', async (_request: Request, env: Environment) =>
  getCategory(env, 'accessories'),
);

router.get(
  '/api/games/:id',
  async (_request: Request, env: Environment, params: Record<string, string>) =>
    getGameById(env, params.id),
);

router.get('/api/platforms', async () => getPlatforms());

router.get(
  '/covers/:itemId',
  async (request: Request, env: Environment, params: Record<string, string>) =>
    getCover(request, env, params.itemId),
);

router.get(
  '/icons/:filename',
  async (_request: Request, _env: Environment, params: Record<string, string>) =>
    getIcon(params.filename),
);

router.get('/fonts/archivo.woff2', async () => getArchivo());

router.get('/games', async (_request: Request, env: Environment) =>
  html(await getCollectionPage(env, 'games')),
);
router.get('/consoles', async (_request: Request, env: Environment) =>
  html(await getCollectionPage(env, 'consoles')),
);
router.get('/accessories', async (_request: Request, env: Environment) =>
  html(await getCollectionPage(env, 'accessories')),
);
router.get('/', async (_request: Request, env: Environment) => html(await getHomePage(env)));

export default {
  async fetch(request: Request, env: Environment): Promise<Response> {
    return router.handle(request, env);
  },
};
