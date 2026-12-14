import { defineConfig } from 'vitest/config';

// 위 폴더의 vite.config.ts(웹사이트용)를 읽지 않게 따로 둠
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
