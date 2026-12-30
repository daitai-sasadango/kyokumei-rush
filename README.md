# 曲名ラッシュ

AKB48のシングル曲名を90秒で探す非公式ファン制作のブラウザゲーム。
バックエンド・ログイン・広告・外部ライブラリは不要です。オリジナルの効果音・BGMを同梱しています。

## 開発・運用

- 公開対象: `dist/`（GitHub Actionsで静的配信用の `_site/` にコピー）
- 公開先: 新規 GitHub リポジトリ `kyokumei-rush` の GitHub Pages
- 推奨運用: Claude / Codex で修正 → ブランチ・PR → テスト → main マージ → 自動公開
- Node.js 24 推奨（22以上）、依存パッケージなし。npm install は不要。

```sh
npm test
python3 -m http.server 8000 --directory dist
```

ブラウザで http://localhost:8000/ を開きます。HTMLファイルを直接開かないでください。
GitHub Pages向けの公開イメージをローカル生成する場合:

```sh
BASE_URL=https://example.github.io/kyokumei-rush npm run build:pages
```

`_site/` は生成物なので Git に登録しません。

## 初回公開

1. GitHubで **新規の空リポジトリ** `kyokumei-rush` を作成（既存の妄想セトリとは分離）。GitHub Freeなら Public が必要です。既存の公開先や設定には触れません。
2. ZIPを展開し、その中のルートファイルをすべて新規リポジトリに登録します。隠しフォルダ `.github/` と `.gitignore` も必須です。
3. リポジトリの Settings → Pages → Build and deployment → Source を **GitHub Actions** に設定。
4. Actions → Test and publish GitHub Pages → Run workflow → main を実行（初回 push が設定前に失敗した場合も再実行）。
5. Actions の test / build / deploy がすべて成功したら Settings → Pages に表示される URL を開く。
6. Settings → Environments → github-pages で main のみデプロイできるよう設定することを推奨。可能なら main のPR必須化やテスト必須化も設定。

GitHub Pages のURL例: `https://YOUR_ACCOUNT.github.io/kyokumei-rush/`。
実際のアカウント名・カスタムドメインは公開時に確認してください。標準の `GITHUB_TOKEN` 以外にトークンやシークレットを登録する必要はありません。

既存GitHubアカウントでリポジトリを新規作成済みの場合、展開したディレクトリに移動して:

```sh
git init -b main
git add .
git commit -m "Initial release of Kyokumei Rush"
git remote add origin https://github.com/YOUR_ACCOUNT/kyokumei-rush.git
git push -u origin main
```

Claudeに連携済みのGitHubアカウントで、新規リポジトリのアクセス許可を有効にしてください。

## 公開前確認

- [ ] PC、Android Chrome、iPhone Safariで最初の起動・ゲーム操作・90秒終了を確認
- [ ] 10秒コンボ・落下・シャッフル・発見曲一覧・音量調整
- [ ] 結果PNG保存、長押し保存、（対応端末の）共有ボタン、結果保存ページ
- [ ] リロード後、同じブラウザで前回結果が保持される
- [ ] Xへの共有文面とOGP画像（プレビューはキャッシュ等により表示されないこともある）
- [ ] 公開URLと `card.html` にリポジトリ名が含まれ、アセットの404がない
- [ ] 非公式表示・利用とプライバシー・GitHubへのリンクを確認
- [ ] 公開前にGitHub上の内容・アカウント情報・リポジトリの公開範囲を確認

## 仕様

- 1〜68thのメジャーシングル表題曲、全68曲。34th（鈴懸…）は除外、45th両A面は2曲。データの参照元・確認日は `dist/songs.js` に記載。
- 5×5盤面、1〜3文字ブロック、90秒のノーマルのみ、10秒以内に次の正解でコンボ継続、最大3倍、シャッフル2回。
- 正解でブロック落下。新規落下分だけで次の曲が完成しないように補充し、必要に応じて盤面再構成。
- 記録と音量は端末のブラウザ内。サイトの移行でオリジンが変わるため、旧サイトから記録は自動移行しない。同一GitHubオリジンでは別ゲームとストレージキーを衝突させないこと。
- 結果画像は1080×1350のPNGをCanvasで端末生成。認証済みの記録ではない。共有画像には「自己ベスト」表示をしない。
- 投稿文のURLは `play.html`。`build:pages` が作る、リンクカード（OGP）だけを外した同じゲーム。Xはカードが出ると画像を添付できないため。トップのURLにはカードが出る。`dist/` を直接開くローカル確認では `play.html` は無い。
- 結果は点数ではなくプレイの記録（盤面の種・押したブロック・時刻）で受け渡し、`dist/replay.js` が毎回ゲームを再現して計算し直す。URL・保存データ・画像生成のどれも、数字の書き換えでは通らない。曲や採点を変えると以前の記録は開けなくなる（採点を変えたら `RULES` を上げる）。
- 投稿のリンク（`play.html#r=記録`）を開くと、計算し直した点数を出し、遊び終わると点差を出す。盤面は毎回ランダム（同じ盤面にすると、練習や記録からの答え写しができてしまうため）。画像だけを加工しても、リンクの点数と食い違う。
- 防げないもの：画像そのものの加工、盤面を自動で解くプログラム、端末の時計の細工。点数で景品やランキングを扱わない。
- 称号（研究生〜絶対的センター）はその回のスコアから決めるだけで、保存しない。区切りと文言は `dist/titles.js`。
- 振動はAndroidのブラウザだけ。iPhoneのブラウザには振動の機能がないので、設定ごと表示しない。
- 効果音・BGMは今回のゲーム用に生成したオリジナル音源。AKB48の実際の楽曲、歌詞、ロゴ、公式写真は使わない。
- 曲名はデータとして扱い、公式サイトとの関係・公認を示唆しない。第三者素材を追加する際は利用条件・権利を確認する。
- ホスティング側の通常の処理について、GitHub Pagesはセキュリティ目的でIPアドレスを記録・保存する旨を利用・プライバシーに記載しています。
- このコードにオープンソースライセンスは付与していません。公開リポジトリにする前に、コード等の再利用条件を付ける場合は管理者が判断してください。

## ファイル構成

| ファイル | 役割 |
|---|---|
| dist/index.html / style.css / app.js | ゲームUI |
| dist/engine.js / songs.js | 盤面・得点・曲名データ |
| dist/audio.js / audio/ | オリジナル音声とサウンド制御 |
| dist/fonts/ | 同梱フォント（M PLUS Rounded 1c ほか。SIL OFL 1.1）。使う文字だけに絞ってある |
| scripts/build-fonts.py | 同梱フォントの作り直し。曲や文言を足して `npm test` が文字不足で落ちたら実行 |
| dist/titles.js | スコアに応じた称号 |
| dist/replay.js | プレイの記録から結果を計算し直す検証 |
| dist/quiz.js | 結果画像に載せる1問クイズ（見つけられなかった曲から出す） |
| dist/result.js / result-share.js | 結果画像生成・共有・ローカル保存 |
| dist/card.html / card.js | 結果画像の保存用ページ |
| dist/logo.svg | ロゴ（結果画像の中は result.js が同じ形を描く） |
| dist/ogp.png / favicon.png | 共有用画像・アイコン |
| tests/ | 盤面、音声、結果、Pagesパスの自動テスト |
| scripts/prepare-pages.mjs | 公開URLに合わせてOGP・canonicalを設定 |
| .github/workflows/ci-pages.yml | テスト、公開自動化 |
| AGENTS.md / CLAUDE.md | AI開発・保守方針 |

公式ドキュメント:
- [GitHub PagesのカスタムWorkflow](https://docs.github.com/ja/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [GitHub Pagesについて](https://docs.github.com/ja/pages/getting-started-with-github-pages/what-is-github-pages)
- [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
