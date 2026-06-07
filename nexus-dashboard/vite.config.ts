import type { Plugin } from "vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Nexus ダッシュボードはエッジハブ上のダッシュボードサーバーから配信される想定。
// 開発時は Vite dev server を利用する。
//
// SINGLEFILE=1 でビルドすると、JS/CSS を 1 つの index.html に全て埋め込んだ
// 単一ファイル版を生成する（HTTP サーバー不要・ダブルクリックで動作）。
const singleFile = process.env.SINGLEFILE === "1";

/**
 * 埋め込みスクリプトを type="module" から通常スクリプト（classic）へ変換する。
 * バンドルは IIFE 形式なので module セマンティクスは不要。
 * Firefox / Safari は file:// 上の ES Module を CORS 制約で実行しないため、
 * classic script にすることで全ブラウザのダブルクリック起動を保証する。
 */
function classicInlineScript(): Plugin {
  return {
    name: "classic-inline-script",
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "asset" && file.fileName.endsWith(".html") && typeof file.source === "string") {
          file.source = file.source
            .replace(/<script\s+type="module"\s+crossorigin>/g, "<script>")
            .replace(/<script\s+type="module">/g, "<script>");
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), ...(singleFile ? [viteSingleFile(), classicInlineScript()] : [])],
  server: {
    port: 5173,
    host: true,
  },
  // 単一ファイル版は IIFE 形式（通常スクリプト）でバンドルする。
  // type="module" を使わないため、HTTP サーバーなしの file:// でも
  // 確実にダブルクリックで動作する。
  build: singleFile
    ? {
        target: "es2019",
        modulePreload: false,
        cssCodeSplit: false,
        assetsInlineLimit: 100000000,
        rollupOptions: {
          output: {
            format: "iife",
            inlineDynamicImports: true,
            entryFileNames: "app.js",
          },
        },
      }
    : {},
});
