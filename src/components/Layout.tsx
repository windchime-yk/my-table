import { Style, css, cx } from "hono/css";
import type { FC, PropsWithChildren } from "hono/jsx";
import { SITE } from "../site.ts";
import { globalClass, wrap } from "../styles.ts";

const footer = css`
  padding: 20px 0 32px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 0.8rem;
`;

const footerInner = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
`;

export interface LayoutProps {
  title?: string;
  /** 開発サーバー用のスクリプトの URL。本番では指定しない */
  devClientScript?: string;
}

export const Layout: FC<PropsWithChildren<LayoutProps>> = ({ title, devClientScript, children }) => (
  <html lang="ja">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <meta name="description" content={SITE.description} />
      {/* 非公式ツールのため、検索エンジンには載せない */}
      <meta name="robots" content="noindex" />
      <title>{title ? `${title} | ${SITE.name}` : SITE.name}</title>
      <Style />
      {devClientScript ? <script type="module" src={devClientScript} /> : null}
    </head>
    <body class={globalClass}>
      {children}
      <footer class={footer}>
        <div class={cx(wrap, footerInner)}>
          <span>
            © {SITE.copyright.year} {SITE.copyright.holder}
          </span>
          <a href={SITE.repositoryUrl}>GitHub</a>
        </div>
      </footer>
    </body>
  </html>
);
