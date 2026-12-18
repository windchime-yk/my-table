import { defineConfig } from "cf/config";

// Worker の設定（cf と Cloudflare の Vite プラグイン v2 が読む）。
// 本番は main への push で `cf deploy`、ほかのブランチは `cf previews deploy` でプレビューを作る（Workers Builds）
export default defineConfig({
  worker: {
    name: "my-table",
    entrypoint: "./src/index.tsx",
    // 入っている Vite プラグイン（workerd）が対応する日付までしか上げられない
    compatibilityDate: "2026-11-17",
  },
});
