import { Hono } from "hono";
import { etag } from "hono/etag";
import { html } from "hono/html";
import { secureHeaders } from "hono/secure-headers";
import { trimTrailingSlash } from "hono/trailing-slash";
import type { Child } from "hono/jsx";
import schema from "../schema/v1/event.schema.json" with { type: "json" };
import { EventPage } from "./pages/Event.tsx";
import { NotFound } from "./pages/NotFound.tsx";
import { ServerError } from "./pages/ServerError.tsx";
import { Top } from "./pages/Top.tsx";
import { isEventOver, nowInZone } from "./core/timetable/day.ts";
import type { EventsData } from "./shared/event.ts";

/** ページを doctype 付きの HTML 文書にする（付けないとブラウザが互換モードで表示する） */
const page = (node: Child) => html`<!doctype html>${node}`;

/** ビルドしたブラウザ側のスクリプト。静的アセットとして配信する（vite.config.ts の出力名と合わせる） */
export const CLIENT_SCRIPT = "/static/client.js";

export interface AppOptions {
  /** イベントページが読み込むブラウザ側のスクリプトの URL。開発サーバーではソースを直接指す */
  clientScript?: string;
  /** すべてのページに入れる、開発サーバー用のスクリプト（Vite のクライアント）の URL。本番では指定しない */
  devClientScript?: string;
  /** いまの時刻。イベントが終わったかの判定に使う。テストでは決まった時刻を渡せる */
  now?: () => Date;
}

/** 同梱するイベントデータを受け取ってアプリを作る。テストでは別のデータを渡せる */
export function createApp(
  data: EventsData,
  { clientScript = CLIENT_SCRIPT, devClientScript, now = () => new Date() }: AppOptions = {},
) {
  const app = new Hono();

  // 念のための守りとして、セキュリティ関連のヘッダーを付ける（埋め込みデータのエスケープなど、XSS への対策は別にしてある）。
  // CSP: スクリプトは自分のオリジンと、本番のゾーンの自動設定で差し込まれる Cloudflare Web Analytics の計測用スクリプトだけ
  // （差し込まれる URL は beacon.min.js/v… と後ろに続きがあり、ファイルの URL では一致しないのでホストで許す。
  // 計測データの送り先は自分のドメインの /cdn-cgi/rum なので、default-src の 'self' で足りる）。
  // hono/css が style 要素を書き出すので、style はインラインを許す。
  // マイテーブルの画像は blob: の URL で表示する。開発サーバーでは Vite のクライアントが動くよう CSP を付けない。
  // JSON Schema は外のエディタやツールから読まれるので、Cross-Origin-Resource-Policy で同一オリジンに絞らない。
  // Referrer-Policy は、Cloudflare Web Analytics の計測データの送信に Referer が要るので、no-referrer にせずブラウザの標準にそろえる
  app.use(
    secureHeaders({
      crossOriginResourcePolicy: false,
      referrerPolicy: "strict-origin-when-cross-origin",
      contentSecurityPolicy: devClientScript
        ? undefined
        : {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "https://static.cloudflareinsights.com"],
            imgSrc: ["'self'", "blob:", "data:"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            objectSrc: ["'none'"],
            baseUri: ["'none'"],
            frameAncestors: ["'none'"],
            formAction: ["'self'"],
          },
    }),
  );
  // 「/e/<id>/」のように末尾にスラッシュを付けた URL は、404 にせずスラッシュなしの URL へ 301 で転送する
  // （共有されたリンクや手入力で付いてしまうことがあるため）
  app.use(trimTrailingSlash());
  // HTML の中身から ETag を作り、ブラウザが同じ ETag で確かめに来たら本文なしの 304 を返す。
  // 電波の弱い会場でも、変わっていないページは取り直さずに済む
  app.use(etag());
  // HTML は保存してよいが、使うたびにサーバーへ確かめさせる（no-cache）。
  // max-age を付けると、当日の押しや時刻変更を反映しても、その間は古いページが出てしまう
  app.use(async (c, next) => {
    await next();
    if (c.res.headers.get("Content-Type")?.startsWith("text/html")) {
      c.header("Cache-Control", "no-cache");
    }
  });

  app.get("/", (c) => {
    // 終わったかは、開くたびにイベントのタイムゾーンでの今日から判定する
    const current = now();
    const events = data.index.map((summary) => {
      if (!Object.hasOwn(data.events, summary.id)) return { ...summary, ended: false };
      const doc = data.events[summary.id];
      const ended = isEventOver(doc.days, nowInZone(doc.event.timezone, current));
      return { ...summary, ended };
    });
    return c.html(page(<Top events={events} devClientScript={devClientScript} />));
  });

  // 同梱しているのは公開イベントだけなので、非公開イベントも存在しない ID と同じ 404 になる
  app.get("/e/:id", (c) => {
    const id = c.req.param("id");
    // "constructor" のようなプロトタイプ上の名前をイベントID と取り違えないよう、自身のキーかを確かめる
    if (!Object.hasOwn(data.events, id)) return c.notFound();
    return c.html(
      page(<EventPage doc={data.events[id]} clientScript={clientScript} devClientScript={devClientScript} />),
    );
  });

  // テンプレートから自分のサイトを作った人やエディタ・AI エージェントが参照できるよう、イベントデータの JSON Schema を配信する
  app.get("/schema/v1/event.schema.json", (c) => {
    c.header("Access-Control-Allow-Origin", "*");
    c.header("Cache-Control", "public, max-age=3600");
    return c.json(schema);
  });

  app.notFound((c) => c.html(page(<NotFound devClientScript={devClientScript} />), 404));

  // 描画中などに思わぬエラーが起きても、素の「Internal Server Error」ではなく 500 のページを返す。
  // 原因を追えるよう、エラーは Workers のログに残す
  app.onError((err, c) => {
    console.error(err);
    return c.html(page(<ServerError devClientScript={devClientScript} />), 500);
  });

  return app;
}
