/** @jsxImportSource hono/jsx/dom */
// ブラウザ側の入口。ページに埋め込まれた初期データを読み、タイムテーブルを描く

import { render } from "hono/jsx/dom";
import { APP_ELEMENT_ID, PAYLOAD_ELEMENT_ID } from "../shared/payload.ts";
import { App } from "./App.tsx";
import { parsePayload } from "./payload.ts";

const root = document.getElementById(APP_ELEMENT_ID);
const payload = parsePayload(document.getElementById(PAYLOAD_ELEMENT_ID)?.textContent ?? "");

if (root && payload) {
  // サーバーが出した「読み込み中…」を消してから描く
  root.textContent = "";
  render(<App doc={payload.doc} />, root);
} else if (root) {
  // 初期データを読めないとき（デプロイの前後で、古いスクリプトと新しいページが組み合わさったときなど）は、
  // 「読み込み中…」のまま止めず、再読み込みを促す。文言だけ差し替え、サーバーが出した見た目（p 要素）はそのまま使う
  const message = root.querySelector("p") ?? root;
  message.textContent = "タイムテーブルを読み込めませんでした。ページを再読み込みしてください。";
}
