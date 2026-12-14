import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// npm run dev 에서도 /api/ask, /api/auth 가 동작하게 해 주는 개발용 연결 (배포에서는 Vercel 함수가 처리)
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const k of [
        'OPENAI_API_KEY', 'OPENAI_MODEL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DAILY_LIMIT', 'IP_DAILY_LIMIT', 'IP_SALT',
        'LOGIN_DAILY_LIMIT', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'SESSION_SECRET', 'SITE_URL',
      ]) {
        if (env[k] && !process.env[k]) process.env[k] = env[k];
      }
      for (const name of ['ask', 'auth']) {
        server.middlewares.use(`/api/${name}`, async (req, res) => {
          let raw = '';
          for await (const chunk of req) raw += chunk;
          let body: unknown = {};
          try {
            body = raw ? JSON.parse(raw) : {};
          } catch {
            body = {};
          }
          const query = Object.fromEntries(new URL(req.url ?? '/', 'http://localhost').searchParams);
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          // Vercel 응답처럼 status(), json()을 붙여 줌
          const vres = Object.assign(res, {
            status(c: number) {
              res.statusCode = c;
              return vres;
            },
            json(data: unknown) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify(data));
              return vres;
            },
          });
          await mod.default({ method: req.method, body, query, headers: req.headers, socket: req.socket }, vres);
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi()],
  test: { environment: 'node' },
} as any);
