import { describe, expect, it, vi } from "vitest";
import { loadEvents } from "../scripts/lib/load-events.ts";
import { CLIENT_SCRIPT, createApp } from "./app.tsx";
import { fixturesDir } from "../scripts/lib/fixtures.ts";
import { parsePayload } from "./client/payload.ts";
import { SITE } from "./site.ts";

const app = createApp(loadEvents(fixturesDir).data);
const emptyApp = createApp({ index: [], events: {} });

const get = async (path: string) => (await app.request(path)).text();

describe("TOP ページ", () => {
  it("HTML を返す", async () => {
    const res = await app.request("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  it("doctype で始まり、検索エンジンに載せない指定がある", async () => {
    const body = await (await app.request("/")).text();
    expect(body.startsWith("<!doctype html>")).toBe(true);
    expect(body).toContain('<meta name="robots" content="noindex"/>');
  });

  it("サイトの設定（src/site.ts）の名前・説明・コピーライト・リポジトリを出す", async () => {
    const body = await (await app.request("/")).text();
    expect(body).toContain(`<title>${SITE.name}</title>`);
    expect(body).toContain(`>${SITE.name}</h1>`);
    expect(body).toContain(`<meta name="description" content="${SITE.description}"/>`);
    expect(body).toContain(`© ${SITE.copyright.year} ${SITE.copyright.holder}`);
    expect(body).toContain(`<a href="${SITE.repositoryUrl}">GitHub</a>`);
  });

  it("公開イベントを新しい順に並べ、非公開イベントは出さない", async () => {
    const body = await (await app.request("/")).text();
    const fes = body.indexOf('href="/e/example-fes-2026"');
    const conf = body.indexOf('href="/e/older-conf-2026"');
    expect(fes).toBeGreaterThan(-1);
    expect(conf).toBeGreaterThan(fes);
    expect(body).toContain("2026年12月5日（土）〜12月6日（日）");
    expect(body).not.toContain("secret-meetup-2026");
  });

  it("終わったイベントにだけ「終了」の印を付ける", async () => {
    // 日本時間の 2026-12-06 12:00。example-fes-2026（12/5〜12/6）は開催中、older-conf-2026（4/18）は終了
    const timedApp = createApp(loadEvents(fixturesDir).data, { now: () => new Date("2026-12-06T03:00:00Z") });
    const body = await (await timedApp.request("/")).text();
    const card = (id: string) => {
      const start = body.indexOf(`href="/e/${id}"`);
      return body.slice(start, body.indexOf("</a>", start));
    };
    expect(card("example-fes-2026")).not.toContain("終了");
    expect(card("older-conf-2026")).toContain("終了");
  });

  it("公開イベントがなければその旨を出す", async () => {
    const body = await (await emptyApp.request("/")).text();
    expect(body).toContain("公開中のイベントはまだありません。");
  });
});

describe("イベントページ", () => {
  it("イベント名・会場と、noindex の指定を出す", async () => {
    const res = await app.request("/e/example-fes-2026");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body.startsWith("<!doctype html>")).toBe(true);
    expect(body).toContain(`<title>Example Fes 2026 | ${SITE.name}</title>`);
    expect(body).toContain("Example Hall");
    expect(body).toContain('<meta name="robots" content="noindex"/>');
  });

  it("初期データを script 要素に埋め込み、ブラウザ側のスクリプトを読み込む", async () => {
    const body = await get("/e/example-fes-2026");
    const embedded = /<script type="application\/json" id="payload">(.*?)<\/script>/s.exec(body);
    expect(embedded).not.toBeNull();
    const payload = parsePayload(embedded?.[1] ?? "");
    expect(payload).toMatchObject({ doc: { id: "example-fes-2026", event: { name: "Example Fes 2026" } } });
    expect(body).toContain(`<script type="module" src="${CLIENT_SCRIPT}"></script>`);
    expect(body).toContain('<div id="app">');
  });

  it("ブラウザ側のスクリプトの URL を差し替えられる（開発サーバー用）", async () => {
    const devApp = createApp(loadEvents(fixturesDir).data, { clientScript: "/src/client/main.tsx" });
    const body = await (await devApp.request("/e/example-fes-2026")).text();
    expect(body).toContain('<script type="module" src="/src/client/main.tsx"></script>');
  });

  it("非公式である旨・公式サイトへのリンク・取り込み元を出す", async () => {
    const body = await get("/e/example-fes-2026");
    expect(body).toContain("非公式のマイテーブルです");
    expect(body).toContain('<a href="https://example.com/" target="_blank" rel="noopener noreferrer">公式サイト</a>');
    expect(body).toContain("取り込み元: 公式タイムテーブル画像");
  });

  it("存在しない ID は 404", async () => {
    const res = await app.request("/e/no-such-event");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("ページが見つかりません");
  });

  it("非公開イベントは 404", async () => {
    const res = await app.request("/e/secret-meetup-2026");
    expect(res.status).toBe(404);
  });

  it("オブジェクトが元から持つ名前をイベントID と取り違えない", async () => {
    const res = await app.request("/e/constructor");
    expect(res.status).toBe(404);
  });
});

describe("開発サーバー用の Vite のクライアント", () => {
  const pages = ["/", "/e/example-fes-2026", "/e/no-such-event", "/no-such-page"];
  const script = '<script type="module" src="/@vite/client"></script>';
  const devApp = createApp(loadEvents(fixturesDir).data, { devClientScript: "/@vite/client" });

  it.each(pages)("%s: 指定したときは読み込む", async (path) => {
    expect(await (await devApp.request(path)).text()).toContain(script);
  });

  it.each(pages)("%s: 指定しなければ（本番では）読み込まない", async (path) => {
    expect(await get(path)).not.toContain("/@vite/client");
  });
});

describe("HTML のキャッシュ", () => {
  const pages = ["/", "/e/example-fes-2026"];

  it.each(pages)("%s: 使うたびに確かめさせる指定と ETag を付ける", async (path) => {
    const res = await app.request(path);
    expect(res.headers.get("cache-control")).toBe("no-cache");
    expect(res.headers.get("etag")).toBeTruthy();
  });

  it.each(pages)("%s: 同じ ETag で確かめに来たら 304 を返す", async (path) => {
    const first = await app.request(path);
    const res = await app.request(path, { headers: { "If-None-Match": first.headers.get("etag") ?? "" } });
    expect(res.status).toBe(304);
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });

  it("中身が変われば ETag も変わる", async () => {
    const before = await app.request("/");
    const after = await emptyApp.request("/");
    expect(after.headers.get("etag")).not.toBe(before.headers.get("etag"));
  });

  it("404 ページにも、使うたびに確かめさせる指定を付ける", async () => {
    const res = await app.request("/no-such-page");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });
});

describe("JSON Schema の配信", () => {
  it("イベントデータのスキーマを返す", async () => {
    const res = await app.request("/schema/v1/event.schema.json");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
    const schema: unknown = await res.json();
    expect(schema).toMatchObject({ $id: "https://mt.whyk.dev/schema/v1/event.schema.json" });
  });
});

describe("存在しないページ", () => {
  it("404 を返す", async () => {
    const res = await app.request("/no-such-page");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("ページが見つかりません");
  });
});

describe("セキュリティ関連のヘッダー", () => {
  const pages = ["/", "/e/example-fes-2026", "/no-such-page"];

  it.each(pages)("%s: CSP などを付ける", async (path) => {
    const res = await app.request(path);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    // 本番のゾーンで有効にしている Cloudflare Web Analytics の計測用スクリプトを止めない
    expect(csp).toContain("script-src 'self' https://static.cloudflareinsights.com");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("JSON Schema は、ほかのオリジンから読めるよう Cross-Origin-Resource-Policy を付けない", async () => {
    const res = await app.request("/schema/v1/event.schema.json");
    expect(res.headers.get("cross-origin-resource-policy")).toBeNull();
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("開発サーバーでは、Vite のクライアントが動くよう CSP を付けない", async () => {
    const devApp = createApp(loadEvents(fixturesDir).data, { devClientScript: "/@vite/client" });
    const res = await devApp.request("/");
    expect(res.headers.get("content-security-policy")).toBeNull();
  });
});

describe("末尾のスラッシュ", () => {
  it("末尾にスラッシュを付けたイベントページは、スラッシュなしの URL へ 301 で転送する", async () => {
    const res = await app.request("/e/example-fes-2026/");
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location") ?? "", "http://localhost").pathname).toBe("/e/example-fes-2026");
  });

  it("クエリは転送先に引き継ぐ", async () => {
    const res = await app.request("/e/example-fes-2026/?from=share");
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location") ?? "", "http://localhost").search).toBe("?from=share");
  });

  it("TOP はそのまま返す", async () => {
    const res = await app.request("/");
    expect(res.status).toBe(200);
  });
});

describe("サーバーのエラー", () => {
  it("思わぬエラーが起きたら 500 のページを返し、エラーをログに残す", async () => {
    const errorApp = createApp(loadEvents(fixturesDir).data);
    errorApp.get("/boom", () => {
      throw new Error("boom");
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await errorApp.request("/boom");
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body.startsWith("<!doctype html>")).toBe(true);
    expect(body).toContain("エラーが起きました");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
