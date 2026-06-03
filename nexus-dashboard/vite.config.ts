import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Nexus ダッシュボードはエッジハブ上のダッシュボードサーバーから配信される想定。
// 開発時は Vite dev server を利用する。
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
