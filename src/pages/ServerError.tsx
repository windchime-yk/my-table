import { cx } from "hono/css";
import type { FC } from "hono/jsx";
import { Layout } from "../components/Layout.tsx";
import { lead, main, title, wrap } from "../styles.ts";

/** サーバーで思わぬエラーが起きたときのページ。素の「Internal Server Error」ではなく、いつもの見た目で戻り先を示す */
export const ServerError: FC<{ devClientScript?: string }> = ({ devClientScript }) => (
  <Layout title="エラーが起きました" devClientScript={devClientScript}>
    <main class={cx(wrap, main)}>
      <h1 class={title}>エラーが起きました</h1>
      <p class={lead}>ページを表示できませんでした。時間をおいて、もう一度開いてください。</p>
      <p>
        <a href="/">トップへ戻る</a>
      </p>
    </main>
  </Layout>
);
