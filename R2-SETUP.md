# 簿記論演習ツールのPDF運用

## 利用者向け

1. ホーム画面のアイコンは残し、オンラインで一度起動して閉じ、再度開く。「その他」→「同期・バックアップ」→「クラウドストレージ管理」で接続状態を確認する。
2. 両端末で同じ本人アカウントにログインし、先に「今すぐ同期」を実行する。問題と演習履歴の同期先は従来のFirebase。PDF本体はJSONバックアップに含まれない。
3. 「教材」で問題・解答・レジュメの原本を選ぶ。登録済みと同じバイト列ならSHA-256で再接続する。再書き出しで内容が変わったPDFは別ファイルとして扱う。問題の編集で解答PDFとページを設定できる。
4. 接続時は教材選択後の「R2に保存しました」「R2保存済み」を確認する。既に端末にある分は管理画面の「端末からR2へ保存」でも移行できる。R2未接続・未ログイン・オフラインの間は自動送信されない。再接続後に再選択または手動保存する。登録後は両端末で同期し、相手側で開けることを確認する。
5. 「演習」で問題または解答を開く。閉じると入力と計測はそのまま。Goodnotesには「共有」から渡す。端末キャッシュは50 MB（50,000,000バイト）までで、未使用7日経過後の起動・アクセス時と容量超過時に整理する。単体上限50 MiBのため50 MB超はキャッシュしない。ログアウト時にも新キャッシュを消去する。端末ロックを使用し、共有端末では利用しない。OSによる消去もあるのでファイルアプリの原本は残す。
6. 「登録を削除」は従来通り未演習の自動登録問題も対象。「キャッシュを消去」はこの端末の一時コピーのみ。「クラウド原本を削除」は全端末で共有するR2のファイルのみ。別端末の未同期問題は関連一覧に出ないため、両端末で先に同期する。旧バージョンの端末保存分は「詳細機能・教材の確認」で別途管理する。

## 管理者向けの初回設定

- [Cloudflare](https://dash.cloudflare.com/) の対象アカウントでWorkers Freeを確認する。R2利用開始の契約・支払い方法は本人確認後にのみ進める。Firebase Spark、Firestoreルール、Auth設定は変更しない。
- 既存の他バケット・操作・請求期間の実績を確認する。運用前提はR2利用がない専用アカウント、または全クライアントがこの単一Workerと同じ台帳を通る環境。外部利用があれば開始を保留し、別途集計に組み入れる。既存オブジェクトを空として初期化しない。
- Manage Account → Billing → Billable Usage → Budget alerts → Create budget alert で、設定可能な小さい金額（例 $1）と本人メールを登録して保存を確認する。アカウント単位の事後通知で、支払限度額ではない。
- 新規に空の非公開 Standard バケット `learning-private-pdf` を作成する。r2.dev、カスタムドメイン公開、S3配布鍵・署名URLを使わず、Workerのバインディングのみを許可する。他のアプリにもバケットを直接渡さない。
- Workers & Pages → Create application → GitHub から `42dkp7m842-ui/bookkeeping-lab` だけを許可する。Worker名は `bookkeeping-lab`、本番は `main`、ルートはリポジトリ直下、ビルドコマンドは空欄、デプロイは `npx wrangler@4.175.0 deploy`。他ブランチのビルドは無効化する。既存の同名Workerやレート制限namespaceの衝突時は中止する。GitHub Pagesの設定は変更しない。
- ルートの `wrangler.toml` がバケットとSQLite Durable Object、既存Firebase本人UIDの照合用ハッシュを指定する。署名検証は必須。APIトークン・パスワード・秘密鍵はGitHubやチャットに書かない。
- 自分のWorkerの本番URLを管理画面で確認し `r2-config.mjs` の `PDF_ORIGIN` に `https://bookkeeping-lab.<自分のサブドメイン>.workers.dev` を末尾スラッシュなしで指定。`sw.js` のCACHEも新しい固有名へ更新しPagesを再公開する。出所不明のURLへの変更禁止。
- 初回の本人認証済み /status で空確認と初期化用の0バイトの目印 `_ledger-v1` 作成を行う（Class A 2回を事前計上）。目印は削除しない。アプリでPDF 0件・0バイトを確認する。台帳の消失、空でないバケット、初期化失敗時は処理が停止する。手動で台帳や目印を消去しない。
- R2公開URL無効、別UIDの拒否、再認証、小さな本人作成PDFで保存・別端末取得・共有・削除、公式の使用量と通知設定を確認してから実教材を移行する。停止する場合はWorkerのルートを無効化し台帳とバケットは保持する。

## 集計と限界

単一SQLite Durable Objectが全PDFの容量と日別の操作を予約してからR2にアクセスする。バケット名、Worker、Durable Objectの識別子を変更して集計を分断しない。新規保存は5 GBで注意、7 GBで重大警告、8 GBを超えるものは拒否。UTC暦月のA/Bを表示し、安全判定は当日を含む33日分。Aは10万で警告・50万で停止、Bは100万で警告・500万で停止。削除は無料で、成功確認後に限り予約容量を戻す。署名の検証はFirebase IDトークンの有効期間内。失効済みセッションの即時検知は行わない。

R2書込・削除の結果が不明なら予約が残る。管理画面で予約中の識別子を確認し、Workerへの書き込みを停止してから台帳と実体を照合する。応答が不明な状態で予約を解放したり台帳をリセットしない。初期化・調査時の管理画面操作や別バケット、外部操作、料金変更、時間差は独自制限の対象外。表示額は本人専用台帳の使用量と現行無料枠に基づく参考値。GB-monthは日々の最大使用量から算出されるため、画面の瞬間容量とは異なる。Workers FreeとSQLite Durable Objectsの無料制限到達時はAPIが失敗する可能性がある。

[料金](https://developers.cloudflare.com/r2/pricing/) ・ [Workers上限](https://developers.cloudflare.com/workers/platform/limits/) ・ [Durable Objects料金](https://developers.cloudflare.com/durable-objects/platform/pricing/) ・ [予算通知](https://developers.cloudflare.com/billing/manage/budget-alerts/)

## テスト

Node.js 24で `npm install --no-save --package-lock=false miniflare@4.20260730.0` の後、リポジトリ直下で `node --test r2-policy.test.mjs worker/*.test.mjs` 。テスト用署名鍵とSQLite、R2・Firebaseのローカル模擬環境を使う。テストPDF原本や実アカウント情報は不要。PDF.jsは従来のpdfjs-dist 4.10.38を同梱。vendor内の文字マップと標準フォントは同パッケージの各ファイルを名前別にBase64化。ライセンスを併置した。
