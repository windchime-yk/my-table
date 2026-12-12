// Zod の設定。ほかのモジュールがスキーマを作る前に効かせるため、入口（main.tsx）でいちばん最初に import する

import { z } from "zod";

// Zod はスキーマを作るときに new Function が使えるかを試す。CSP で eval を許していないので試しは失敗し、
// 動作には影響しないが、毎回 CSP 違反としてコンソールに出て本物の違反と見分けにくくなる。試さずに済むよう jitless にする
z.config({ jitless: true });
