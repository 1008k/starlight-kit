# Starlight Kit

製品リポジトリのMarkdownからGitHub Pagesを生成する共通基盤。Astro・Starlight・Bunの管理をこのリポジトリに集約し、製品側はサイトの内容と使う基盤の版を管理する。

## 最小構成

製品リポジトリに公開用の `website/content/index.md` または `index.mdx` を置く。トップページが生成されない場合はビルドが失敗する。設定ファイルやサイト用の `package.json`、ロックファイルは不要。

```md
---
title: はじめに
template: splash
---

製品の使い方をここに書く。
```

- `website/content/`: 日本語のMarkdown・MDX。英語を追加する場合は `en/` に同じ構成で置く。
- `website/public/`: HTML・CSS・JS・JSON・画像などを元のパスで配信する。生成ページと同じパスに置かない。Pages用のArtifactでは隠しファイル・ディレクトリ（例: `.well-known/`）が除外される。
- `website/site.json`: 製品名、ブランド、ロゴの上書きが必要になったときだけ追加する。設定項目は[仕様書](docs/project-spec.md)を参照する。

## ローカルで確認

Starlight Kitを取得し、使うリビジョンに揃える。Bunは基盤の `package.json`、Node.jsは `.node-version` にある版を使う。Bunで依存関係とコマンドを管理し、AstroはNode.jsで実行する。初回と依存更新時だけ、基盤のルートで依存関係をインストールする。

```sh
bun install --frozen-lockfile
```

日々のプレビューでは、同じディレクトリから製品の `website/` を指定する。製品側のコンテンツは元の場所で編集する。

```sh
KIT_WEBSITE=/absolute/path/to/product/website KIT_REPOSITORY=owner/product bun run dev
```

GitHub Pagesのリポジトリ配下を再現してビルドする場合:

```sh
KIT_WEBSITE=/absolute/path/to/product/website \
  KIT_REPOSITORY=owner/product KIT_SITE=https://owner.github.io \
  KIT_BASE=/product bun run build
```

独自ドメインの直下なら `KIT_SITE=https://docs.example.com`、`KIT_BASE=/` にする。出力は `dist/`。製品の代わりに `examples/single/website` または `examples/bilingual/website` を指定すれば同じ手順で試せる。

## GitHub Pagesへ接続

製品リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選ぶ。すでに運用中の公開ワークフローがある場合は、公開切り替えまでは無効にしない。

以下は既定ブランチが `main` の例。両方の `KIT_COMMIT_SHA` を同じ基盤コミットの完全SHAに置き換える。検証だけ先に有効にする場合は `publish` ジョブを追加せず、`validate` の条件を外す。

```yaml
name: Product website
on:
  pull_request:
    paths: ['website/**', '.github/workflows/website.yml']
  push:
    branches: [main]
    paths: ['website/**', '.github/workflows/website.yml']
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
        .github/workflows/website.yml
```

Pagesの公開URLは設定から取得する。明示する場合は `site-url` に `https://owner.github.io/product/` のように、パスも含めたURLを渡す。製品の既存ビルドが必要な場合は、同じ実行内で `website/` の内容をArtifactにまとめ、`content-artifact` にArtifact名を渡す。

後続のpushが公開に関係しない場合は、実行中の公開を続ける。`publish-paths` には、対象のワークフローファイルと製品側の前処理を含む全ビルド入力を、リポジトリ相対パスで1行ずつ指定する。ディレクトリは `website/**` ではなく `website` と書く。公開対象を変えたら `push.paths` も合わせて更新する。未指定の場合は、既定ブランチの最新コミットからのビルドだけを公開する。

### 更新・再ビルド・切り戻し

1. 基盤を更新する際は製品側のワークフローのSHAを変更する。PRでビルドとプレビューを確認してから公開する。
2. コンテンツを変えずに再ビルドする場合は、製品側のActionsでワークフローを既定ブランチから手動実行する。
3. 基盤だけを切り戻す場合は前のSHAへ戻して再ビルドする。コンテンツに原因がある場合は製品側の該当変更を戻す。

[仕様と受け入れ条件](docs/project-spec.md) · [アーキテクチャ](ARCHITECTURE.md) · [作業ルールの参照先](AGENTS.md)
