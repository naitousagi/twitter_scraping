import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Nexus ダッシュボードはエッジハブ上のダッシュボードサーバーから配信される想定。
// 開発時は Vite dev server を利用する。
//
// SINGLEFILE=1 でビルドすると、JS/CSS を 1 つの index.html に全て埋め込んだ
// 単一ファイル版を生成する（HTTP サーバー不要・ダブルクリックで動作）。
const singleFile = process.env.SINGLEFILE === "1";

export default defineConfig({
  plugins: [react(), ...(singleFile ? [viteSingleFile()] : [])],
  server: {
    port: 5173,
    host: true,
  },
});
