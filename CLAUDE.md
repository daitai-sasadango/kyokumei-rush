# Claude 開発ガイド

このプロジェクトの開発ルールは [AGENTS.md](./AGENTS.md) に記載している。
作業前に AGENTS.md と README.md を読み、既存仕様とデプロイ方式を維持すること。

- 開発・検証: `npm test`
- 公開: main への反映で GitHub Actions がテスト後に GitHub Pages へ反映
- 変更は対象の新規リポジトリに限定。ユーザーが公開を許可するまでは作業ブランチ・PRで管理する。
