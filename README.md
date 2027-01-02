# Starlight Kit

製品リポジトリのMarkdownからGitHub Pagesを生成する共通基盤。Astro・Starlight・Bunの管理をこのリポジトリに集約し、製品側はサイトの内容と使う基盤の版を管理する。

## 製品サイトを作る

### 1. まず1枚だけ置く

製品リポジトリに公開用の `website/content/index.md` または `index.mdx` を置く。トップページが生成されない場合はビルドが失敗する。設定ファイル、サイト用の `package.json`、ロックファイルは不要。

```md
---
title: 製品紹介
template: splash
---

製品の概要と、最初に試す手順を書く。
```

この構成では検索や文書ナビゲーションは出ない。公開には[呼び出しワークフロー](#github-pagesへ接続)を追加する。

### 2. 英語版やガイドを足す

英語のトップだけを追加するなら `website/content/en/index.md` を置く。トップは言語ごとに1枚のままなので、検索や文書ナビゲーションを出さず、翻訳があるトップ同士を言語切替で行き来できる。

日英のガイドまで用意する場合は、対応するページ名を揃える。

```text
website/content/
├── index.md
├── guide.md
└── en/
    ├── index.md
    └── guide.md
```

ガイドなどのファイルを追加すると検索が有効になり、通常の文書ページにはその言語のサイドバーと前後リンクが出る。splashのトップには同じページ情報からコンパクトな案内を自動表示する。日本語トップからガイドへのリンクは `[ガイド](./guide/)` と書ける。実在する翻訳がないページには言語切替を出さない。詳しい挙動は[仕様書](docs/project-spec.md#入力と表示)を参照する。

### 3. 操作ページと静的資産を足す

ガイドはMarkdownで書き、製品固有の部品やスクリプトが必要なページだけMDXを使う。例として、動作するデモを `website/public/demo/index.html` に置き、`website/content/playground.mdx` からつなぐ。

```mdx
---
title: Playground
template: splash
---
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

<a href={base + 'demo/'}>デモを開く</a>
```

`template: splash` は広い操作領域が必要な場合に使える。静的デモ内では、同じフォルダの資産を `./demo.js`、`./demo.css`、`fetch('./example.json')` のように指定する。MDXから `website/public/assets/preview.webp` を参照するなら、同様に `src={base + 'assets/preview.webp'}` とする。ホスト直下を前提とする `/demo/` などのリンクは、リポジトリ配下で壊れる。

Kitは共通ヘッダー、検索、言語切替、明暗を受け持つ。製品固有のCSS・JSはそのページの部品に閉じる。製品側で別ビルドが必要なら、[Pagesへの接続](#github-pagesへ接続)の前処理から完成済み資産を渡す。

### 表示名・ブランド・ロゴを指定する

上書きしたいときだけ `website/site.json` を置く。たとえば `website/public/assets/logo.svg` をロゴにする場合:

```json
{
  "title": "Example Product",
  "brand": "none",
  "logo": "assets/logo.svg",
  "accent": "#FFA2A7"
}
```

省略時はリポジトリ名と標準の見た目を使う。 `brand: "happas"` を選ぶと共通配色と既定ロゴが適用され、`logo` があれば既定ロゴより優先する。明示するファイルは元の `website/public/` に置く。製品ルートの既定素材は `logo` を指定せず自動取り込みに任せる。`accent` は任意の6桁HEXカラーで、明暗それぞれのアクセント配色を生成する。`brand` のアクセントより優先する。公開可能な入力と制約は[仕様書](docs/project-spec.md#製品側の対応条件)を参照する。

### 共通素材と更新履歴

製品ルートの `assets/logo-icon.svg`、`assets/logo-horizontal.svg`、`assets/eyecatch.webp` と `CHANGELOG.md`（英語）、`CHANGELOG.ja.md`（日本語）を任意で置く。ローカル・CIともに公開用の一時ディレクトリに素材を取り込み、対応言語のトップがある場合に更新履歴を生成する。明示した公開素材を優先し、明示ロゴ、happasブランドの既定ロゴ、公開素材のlogo-icon.svgの順に優先する。公開URLが指定されている場合、公開素材のeyecatch.webpを既定のOGP・Twitter画像に使う。日英の履歴がある場合はバージョン見出しを揃える。バージョン見出しは `## X.Y.Z`（任意のプレリリース識別子付き）形式とし、リリースへのリンクはv付きタグを前提とする。更新履歴内のリンクや画像は絶対URLを使い、製品ルート基準の相対パスは扱わない。

前処理Artifactを渡す製品では、Artifact直下に同じ名前の履歴と素材を含める（既存のpublic素材はそのまま利用できる）。生成ページと同名の手書きページは併用しない。PR・公開の対象パスにも入力ファイルを追加する。

公開素材の `assets/logo-icon.svg` はfaviconにも使う。1008kの製品サイトでは、外観設定とは独立してhappas公式サイト・問い合わせ・コピーライトを共通フッターに表示する。

## ローカルで確認

Starlight Kitを取得し、使うリビジョンに揃える。Bunは基盤の `package.json` にある版を使う。依存関係の管理とAstroの実行にはBunを使う。初回と依存更新時だけ、基盤のルートで依存関係をインストールする。

```sh
bun install --frozen-lockfile
```

日々の編集はAstro標準のdevサーバーで確認する。製品のwebsiteを直接参照し、共通素材と更新履歴の自動取り込みはビルド時に行う。構成変更時はdevサーバーを再起動する。MDXの相対importはwebsite内で完結させる。前処理済み入力では `KIT_PRODUCT` に共通素材・更新履歴のあるディレクトリを指定できる。

```sh
KIT_WEBSITE=/absolute/path/to/product/website KIT_REPOSITORY=owner/product bun run dev
```

GitHub Pagesのリポジトリ配下を再現してビルドする場合:

```sh
KIT_WEBSITE=/absolute/path/to/product/website \
  KIT_REPOSITORY=owner/product KIT_SITE=https://owner.github.io \
  KIT_BASE=/product bun run build
```

独自ドメインの直下なら `KIT_SITE=https://docs.example.com`、`KIT_BASE=/` にする。出力は `dist/`。生成済みサイトは同じ `KIT_WEBSITE`、`KIT_SITE`、`KIT_BASE` を指定して `bun run preview` で確認する。製品の代わりに `examples/single/website` 、`examples/bilingual-landing/website` または `examples/bilingual/website` を指定すれば同じ手順で試せる。

標準コンポーネントの表示確認には `examples/showcase/website` を指定する。既定はhappasテーマ。標準との比較はローカルの `site.json` の `brand` を `none` に変更してプレビューを再起動する。明暗、狭い画面、キーボード操作も確認する。

依存更新PRでは `update-lockfile` ラベルを付けると、Bunで `bun.lock` を再生成し、差分があればコミットして検証を起動する。同一リポジトリの非mainブランチに限る。

## GitHub Pagesへ接続

製品リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選ぶ。すでに運用中の公開ワークフローがある場合は、公開切り替えまでは無効にしない。

以下は既定ブランチが `main` の例。両方の `KIT_COMMIT_SHA` を同じ基盤コミットの完全SHAに置き換える。管理対象サイトで最新版に追従する場合は両方を `main` にする。検証だけ先に有効にする場合は `publish` ジョブを追加せず、`validate` の条件を外す。

```yaml
name: Product website
on:
  pull_request:
    paths: ['website/**', 'assets/**', 'CHANGELOG.md', 'CHANGELOG.ja.md', '.github/workflows/website.yml']
  push:
    branches: [main]
    paths: ['website/**', 'assets/**', 'CHANGELOG.md', 'CHANGELOG.ja.md', '.github/workflows/website.yml']
  workflow_dispatch:

permissions: {}

jobs:
  validate:
    if: github.event_name == 'pull_request'
    permissions:
      contents: read
      pages: read
    uses: 1008k/starlight-kit/.github/workflows/pages.yml@KIT_COMMIT_SHA

  publish:
    if: github.event_name != 'pull_request'
    permissions:
      contents: read
      pages: write
      id-token: write
    uses: 1008k/starlight-kit/.github/workflows/deploy.yml@KIT_COMMIT_SHA
    with:
      publish-paths: |
        website
        assets
        CHANGELOG.md
        CHANGELOG.ja.md
        .github/workflows/website.yml
```

Pagesの公開URLは設定から取得する。明示する場合は `site-url` に `https://owner.github.io/product/` のように、パスも含めたURLを渡す。製品の既存ビルドが必要な場合は、同じ実行内で `website/` の内容をArtifactにまとめ、`content-artifact` にArtifact名を渡す。

後続のpushが公開に関係しない場合は、実行中の公開を続ける。`publish-paths` には、対象のワークフローファイルと製品側の前処理を含む全ビルド入力を、リポジトリ相対パスで1行ずつ指定する。ディレクトリは `website/**` ではなく `website` と書く。公開対象を変えたら `push.paths` も合わせて更新する。未指定の場合は、既定ブランチの最新コミットからのビルドだけを公開する。

### 独自ドメインとアクセス解析

独自ドメインを使う場合は、製品リポジトリのPages設定でドメインを登録し、DNSとHTTPSを設定してから再ビルドする。`site-url` を明示している場合は新しい公開URLに合わせる。

Cloudflareを利用する場合は、DNS onlyでPagesのDNS認証とHTTPSを確認してから、必要に応じてプロキシを有効にする。切り替え後もHTTPSと証明書の更新を確認する。

アクセス解析は公開環境側で管理できる。たとえば[Googleタグゲートウェイ](https://developers.cloudflare.com/google-tag-gateway/)のタグ自動挿入を利用する場合、Kitへのタグ追加は不要。公開後にタグ配信と計測を確認し、二重配信を避ける。プライバシー通知や同意管理はサイト運営者が扱う。

### 更新・再ビルド・切り戻し

1. SHA固定のサイトは製品側のワークフローのSHAを変更し、PRで確認してから公開する。`main` 参照のサイトは再ビルドで最新版を利用する。
2. コンテンツを変えずに再ビルドする場合は、製品側のActionsでワークフローを既定ブランチから手動実行する。
3. 基盤だけを切り戻す場合は前のSHAへ戻して再ビルドする。コンテンツに原因がある場合は製品側の該当変更を戻す。

### 管理対象サイトの一括更新

`main` を参照する管理対象サイトは、このリポジトリの Actions → Redeploy all sites から一括再ビルドできる。対象は `.github/workflows/redeploy-sites.yml` の matrix で管理する。対象追加時に製品側の両方の参照が `main` であることを確認する。初回は既定の dry-run で対象とワークフローの有効状態を確認する。

実行には対象リポジトリだけにアクセスできる fine-grained PAT（Actions: Read and write）を Environment `site-redeploy` の secret `SITE_DEPLOY_TOKEN` に登録する。Environment の Deployment branches and tags は Selected branches and tags とし、branch `main` のみを許可する。dry-run を解除すると各製品の既定ブランチの公開ワークフローを起動する。Summary は起動結果を示し、公開完了は各製品の Actions で確認する。SHA固定の製品は事前に参照先を変更する。

[仕様と受け入れ条件](docs/project-spec.md) · [アーキテクチャ](ARCHITECTURE.md) · [作業ルールの参照先](AGENTS.md)
