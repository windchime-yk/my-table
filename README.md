# my-table

フェスやカンファレンスのタイムテーブルから、見たい枠を選んで自分だけのマイテーブルを作る非公式ツール。

https://mt.whyk.dev

- ログインなし。選んだ枠はブラウザにだけ保存し、サーバーには送らない
- Cloudflare Workers 上の Hono で動かし、Vite と Cloudflare の Vite プラグインでビルドする。デプロイは Cloudflare CLI（`cf`）

設計とデータの流れ、イベントデータの形式（スキーマ）は [docs/SPEC.md](docs/SPEC.md) を参照。

## このリポジトリについて

このリポジトリと https://mt.whyk.dev は、マイテーブルの**リファレンス実装**。個人のプロジェクトなので、イベントデータの追加や更新の依頼には対応しづらい。PR を出してもらえれば、できる範囲で対応する。コードや文書の PR も受けるが、大きな変更は先に Issue で相談してほしい。

ほかのイベントで使いたいときは、Deploy to Cloudflare のボタンか「Use this template」で、自分なりのマイテーブルのサイトを作ってほしい。

| やりたいこと                                   | 方法                                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| このリポジトリに PR を出す（データの追加など） | フォーク（[AI エージェントに PR を出してもらう](#ai-エージェントに-pr-を出してもらう)） |
| 自分のサイトを作る（かんたん）                 | Deploy to Cloudflare のボタン（[自分のサイトを作る](#自分のサイトを作る)）              |
| 自分のサイトを作る（自分で設定する）           | 「Use this template」（[テンプレートから作る](#テンプレートから作る)）                  |

### 自分のサイトを作る

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/windchime-yk/my-table)

1. 上のボタンを押し、Cloudflare と GitHub（または GitLab）にログインする
2. 画面で、リポジトリ名と Worker 名を決める。Worker 名は、同じ Cloudflare アカウントにある Worker と重ねない（重ねると、その Worker を上書きするおそれがある）
3. デプロイを始める。自分の GitHub にリポジトリが作られ、Cloudflare Workers Builds でビルドとデプロイが行われる。以後、そのリポジトリの main に push すると、自動で反映される
4. 「[デプロイしたら最初にすること](#デプロイしたら最初にすること)」を行う

作られるリポジトリはフォークではなく、このリポジトリ（本家）とはつながらない。あとの本家の更新は、自動では入らない。

「You must reinstall the Cloudflare GitHub App to use templates」と出たときは、GitHub の [Authorized GitHub Apps](https://github.com/settings/apps/authorizations) で「Cloudflare Workers and Pages」を Revoke してから、もう一度ボタンを押して認可し直す。

#### テンプレートから作る

ボタンを使わず、自分で設定したいときの方法。

1. GitHub の「Use this template」で、自分のリポジトリを作る
2. `cloudflare.config.ts` の `worker.name` を、自分の Worker の名前にする（`package.json` の `name` も合わせてよい）
3. Cloudflare のダッシュボードの「Workers & Pages」→「Create application」から、作ったリポジトリを選んで繋ぐ（Cloudflare Workers Builds）。ダッシュボードの Worker 名は、`cloudflare.config.ts` の `worker.name` と同じにする。ビルドの設定は、ビルドコマンドを `npx cf build`、デプロイコマンドを `npx cf deploy --prebuilt`、main 以外のブランチのデプロイコマンドを `npx cf previews deploy` にする
4. 「[デプロイしたら最初にすること](#デプロイしたら最初にすること)」を行う

#### デプロイしたら最初にすること

ボタンでも「Use this template」でも、そのままだと本家の内容が公開される。次のところを自分のものに置き換える。

- `src/site.ts`: サイト名・説明・フッターのコピーライト・リポジトリの URL
- `events/`: 入っているイベントを消し、自分のイベントを置く（[イベントを追加・更新する](#イベントを追加更新する)）
- `README.md`: このリポジトリ（本家）の紹介や案内、Deploy to Cloudflare のボタンを、自分のサイトの説明にする（ボタンは本家を指している）
- `AGENTS.md` の「本家の決まり」: 自分のリポジトリの決まりに書き換えるか、消す。AI エージェントは、テンプレートから作ったリポジトリではこの節を当てはめず、本家に PR を出さないよう書いてあるが、書き換えておくと迷わない
- `LICENSE`: MIT ライセンスの条件として、元の著作権表示は消さずに残す（自分の名前を足すのはよい）
- CI: ボタンで作ったリポジトリには、`.github/`（CI の設定）が入らないことがある。PR ごとにチェックしたいなら、本家の [`.github/workflows/ci.yml`](.github/workflows/ci.yml) をコピーする

スキーマを変えないなら、`$schema` の URL はそのまま使える。変えるときは、`schema/v1/event.ts` の `SCHEMA_URL` を自分の URL にして、`pnpm schema` で JSON Schema を作り直す。

## 手元で動かす

Node は `.node-version` のバージョンを使う。pnpm は別に入れておく（Node 26 には Corepack が入っていない）。

```sh
pnpm install
pnpm dev
```

## イベントデータ

タイムテーブルは `events/<event-id>.json` に1イベント1ファイルで置く。形式は [docs/SPEC.md](docs/SPEC.md#イベントデータ) と [JSON Schema](schema/v1/event.schema.json)（https://mt.whyk.dev/schema/v1/event.schema.json でも配信）を参照。スキーマの定義元は Zod で書いた [schema/v1/event.ts](schema/v1/event.ts) で、JSON Schema はそこから生成している。

### イベントを追加・更新する

手順は、AI エージェント用の Skill にまとめている。人が手で作るときも、同じ手順で進められる。

- [イベントを追加する](.agents/skills/add-event/SKILL.md)（`add-event`）: 公式のタイムテーブルから `events/<event-id>.json` を作る
- [イベントのデータを更新する](.agents/skills/update-event/SKILL.md)（`update-event`）: 押し・時刻変更・リトライ・キャンセルを反映する

Skill の本体は `.agents/skills/` にあり、Codex などはここから読む。Claude Code は `.claude/skills/` を読むので、そこに Skill ごとのシンボリックリンクを置いている。

### AI エージェントに PR を出してもらう

1. このリポジトリをフォークし、手元に clone する。Node と pnpm を入れて（[手元で動かす](#手元で動かす)）、`pnpm install` を実行する
2. フォークしたフォルダで、Claude Code や Codex を開く
3. 公式のタイムテーブル（画像・URL・テキスト）を渡して、次のように頼む

   ```text
   add-event の手順で、◯◯フェス 2027 を追加して。
   会場は◯◯、公式サイトは https://…、出どころは公式サイト。公開してほしい。
   できたら、windchime-yk/my-table に PR を出して
   ```

4. AI の質問に答え、PR を出す前に、データが公式と合っているかを自分で確かめる
5. PR が main より古くなったら、PR の画面の「Update branch」で main を取り込む（取り込まないとマージできない）

時刻変更などは `update-event` の手順で頼む。GitHub CLI（`gh`）でログインしていないときは、PR だけ手で作る。公開するか（`visibility`）は、PR を見て持ち主が決める。PR の決まり（タイトルなど）は、[AGENTS.md](AGENTS.md) の「作業の進め方」と「本家の決まり」にある。

## スクリプト

| コマンド                      | 内容                                              |
| ----------------------------- | ------------------------------------------------- |
| `pnpm dev`                    | 開発サーバー（Worker を本番に近い環境で動かす）   |
| `pnpm build`                  | ビルド                                            |
| `pnpm preview`                | ビルドして、ビルド結果を手元で確認する            |
| `pnpm lint` / `pnpm lint:fix` | Oxlint による lint（型チェックを含む） / 自動修正 |
| `pnpm fmt` / `pnpm fmt:check` | Oxfmt による整形 / 整形のチェック                 |
| `pnpm test`                   | Vitest によるテスト                               |
| `pnpm validate`               | イベントデータ（`events/*.json`）の整合チェック   |
| `pnpm schema`                 | Zod の定義から JSON Schema を生成する             |

## ライセンス

コードは [MIT](LICENSE)。

イベントデータ（`events/`）は、公式の情報から時刻や出演者名などの事実を書き出したもの。自分で使うときは、各公式の案内を確認してほしい。
