// サイト固有の設定。テンプレートや Deploy to Cloudflare のボタンで自分のサイトを作ったら、まずここを書き換える。
// 画面のほかの箇所に出る「マイテーブル」は機能の名前なので、ここには入れていない

export const SITE = {
  /** サイト名。ページのタイトル（<title>）の末尾と、トップの見出しに出る */
  name: "マイテーブル",
  /** ページの説明（<meta name="description">） */
  description: "フェスやカンファレンスのタイムテーブルから、自分だけのマイテーブルを作る非公式ツール",
  /** フッターのコピーライトに出す名前と年 */
  copyright: { holder: "WhyK", year: 2026 },
  /** フッターの「GitHub」のリンク先。サイトのソースのリポジトリ */
  repositoryUrl: "https://github.com/windchime-yk/my-table",
};
