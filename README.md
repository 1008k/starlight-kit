# Project Starter

新規プロジェクトの仕様と文書構成を整える `docs-first` テンプレート。

Templateからリポジトリを生成したら、このタイトルと冒頭の説明はプロジェクトの内容へ書き換える。仕様は `docs/project-spec.md` に目的や要件、完了条件を記入する。方向が未整理なら、同ファイルの初期メモから記入する。

## Overview
- 用途: 新規プロジェクトの仕様整理、実装前レビュー、エージェント作業の入口
- 対象: Webアプリ、モバイルアプリ、ゲーム、CLI、ライブラリなど

## Documents
参照先と読み順は `docs/policy-index.yaml` に従う。

### Start Here
- `docs/policy-index.yaml`: 参照ハブ、優先順位、通常読む範囲
- `docs/project-spec.md`: 要件、非目的、受け入れ条件の正本

### Task References
- `docs/rules-coding.md`: 実装判断の最小ルール
- `docs/rules-ux.md`: UI/UX判断基準
- `docs/rules-writing.md`: 文書表記ルール

### Optional References
- `DESIGN.md`: UIや体験を持つ案件のデザイン方向テンプレート
- `ARCHITECTURE.md`: 実装構造、責務分割、依存関係の整理先
- `docs/project-history.md`: 将来の設計理解に役立つ判断理由を残す補助文書

Changelog、移行ガイド、FAQなどは標準では作らず、利用者への案内が必要になった時に用意する。バージョン配布ではrelease note、継続デプロイ型ではGitHubのIssue / Pull Request / Git履歴など、提供形態に合う記録方法を選ぶ。新たな文書は必要に応じて `docs/policy-index.yaml` に登録する。

GitHub Releaseを利用する場合は `.github/release.yml` でPRのラベルに応じた変更履歴を自動生成できる。必要なラベルを付与し、公開時に重要な変更の概要や移行時の注意事項を補足する。Releaseを使わないプロジェクトでは設定ファイルを削除してよい。

### Shared Reference
共有リファレンスの参照は `AGENTS.md` に従う。開発やContributionに必要なプロジェクト固有の手順・制約は、READMEまたは `CONTRIBUTING.md` に記載する。

`1008k` 配下でプロジェクト固有の `CONTRIBUTING.md` を設ける場合は、[共通Contributionガイドライン](https://github.com/1008k/.github/blob/main/CONTRIBUTING.md) へのリンクを冒頭に記載し、固有ルールを併記する。

## How To Start

決定事項は `docs/project-spec.md` にまとめ、未決事項と分ける。補助文書は必要な項目から記入する。

UIや体験の方向を継続して共有する価値がある場合は `DESIGN.md` を使う。実装スタックや構成に応じた整理が必要なら、技術固有のルールを `docs/rules-coding.md`、実装構造や責務分割を `ARCHITECTURE.md` に記載する。実装スタックや外部ツールは固定しない。

公開向けの紹介文やCTAは、必要になった時点の仕様・実装に基づいて作成する。

GitHubでは調査・未決事項をIssue、変更・レビュー履歴をPull Requestに残す。現行仕様は正本文書へ反映し、長期的な判断理由は必要に応じて `docs/project-history.md` に残す。独立したADRや作業trackは標準では作らない。

作業の基本的な流れ:

1. **開始**: 作業の目的と完了状態を把握する。背景や未決事項の記録が必要ならIssueへ残す。
2. **作業**: 完了条件に直結する最小の次手を進める。自分だけでは解決できない判断や確認が必要な場合、権限不足、想定外の影響がある場合は中断する。
3. **完了**: 必要な確認を実行し、Pull Requestと正本文書へ必要な内容を反映して、`結果`、`確認`、必要な場合だけ `残件` を報告する。

## Agent Workflow
リポジトリ側のAIエージェント入口はルートの `AGENTS.md` に統一する。エージェントは `AGENTS.md` から `docs/policy-index.yaml` を解決し、通常の読み順へ作業内容に対応する参照先を加える。

`AGENTS.md` を自動で読まないエージェントには、ユーザー環境側で参照を設定する。転送専用のツール別入口ファイルは追加しない。

## Maintenance Notes
- READMEには理解と着手に必要な入口情報を置き、仕様詳細は `docs/project-spec.md` に集約する。
- 実装を追加したら、セットアップ、実行、テスト、ビルド手順をこのREADMEに追記する。
- `ARCHITECTURE.md` を使っている場合は、記載した実装構造の変更に合わせて更新する。
- 作業履歴やレビュー履歴はIssue / Pull Requestへ委ね、repo内へ同じ内容を重複保存しない。
- `docs/project-history.md` は長期的な判断理由を中心とし、日報・作業計画・PR要約の置き場所にしない。
- ツール固有のローカル状態はリポジトリへ残さず、必要な履歴はGitから追跡する。
- 文書を変更したら、関連する参照先と `docs/policy-index.yaml` の登録・読み順が実際の文書構成と合っているか確認する。
