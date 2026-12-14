import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// npm run dev 에서도 /api/ask 가 동작하게 해 주는 개발용 연결 (배포에서는 Vercel 함수가 처리)
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const k of ['OPENAI_API_KEY', 'OPENAI_MODEL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'DAILY_LIMIT', 'IP_DAILY_LIMIT', 'IP_SALT']) {
        if (env[k] && !process.env[k]) process.env[k] = env[k];
      }
      server.middlewares.use('/api/ask', async (req, res) => {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        let body: unknown = {};
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          body = {};
        }
        const mod = await server.ssrLoadModule('/api/ask.ts');
        let code = 200;
        const vres = {
          status(c: number) {
            code = c;
            return vres;
          },
          json(data: unknown) {
            res.statusCode = code;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(data));
            return vres;
          },
        };
        await mod.default({ method: req.method, body, headers: req.headers, socket: req.socket }, vres);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi()],
  test: { environment: 'node' },
} as any);
