# POS キャッシャー検証環境

Node.js 22、Java 21、Firebase CLI を使います。POS の dev チェックアウト直下から実行します。

## 公開dev

[公開dev](https://club-genesis-pos-git-dev-lavorofuk-wqs-projects.vercel.app/) は Vercel の dev ブランチ用 Preview です。既存の Vercel 認証を通り、「開発環境」と表示されたことを確認してから dev 専用アカウントでログインします。切り替え前の画面は全端末で閉じてください。レシートと概算は画面内プレビューです。検証用 JSON は本番の GMS に取り込まないでください。

- Firebase は `club-genesis-pos-dev` 専用です。Web 設定の `hosted-config.json` は公開クライアント用で、認証用秘密鍵やテストアカウントの情報を含みません。認証と権限は Firebase Authentication と専用 DB の `access` で管理します。
- ビルドは `npm ci` と `npm run build` です。Vercel Preview の dev ブランチであることと URL を検査し、許可したファイルだけを `dist` に出力します。main の本番用ビルドと Firebase の切り替え手順は [本番リリース](../server/README.md) を参照してください。
- 専用 DB には `dev-server/rules.cjs` の `devRules()` の出力を使います。ルートの `database.rules.json` は生成元です。ルートでの一括 deploy は行わず、専用プロジェクトとインスタンスを明示して生成結果だけを反映してください。
- キャッシャーの支払修正・営業終了・JSON 出力は同一オリジンの `/api/cashier` が処理します。認証トークンの署名・失効と DB の役割を確認し、権限・営業状態・バックアップ・提出履歴を含めた更新前の ETag が一致する場合だけ保存します。他端末の更新を検出したら最新状態を確認してください。
- API は Vercel OIDC から Google Cloud の Workload Identity 連携を通じて、dev 専用サービスアカウントの短期トークンを取得します。鍵ファイルや共通の環境変数は使いません。認証先は `dev-server/hosted-auth.cjs` で固定しています。
- Firebase Admin が依存する `jwks-rsa` は ES モジュールの `jose` を `require()` するため、dev の `vercel.json` で関数の `NODE_OPTIONS` に `--experimental-require-module` を指定しています。ビルド後は未認証の API が 401 を返すことも確認します。

### dev への push 後

1. GitHub Actions の「Authorize POS dev preview」が、dev の最新コミットに対する Vercel 公式ボットの成功記録と Preview デプロイの成功を待ちます。連続した push は直列で処理し、既に最新でなくなったコミットは切り替えません。
2. 固定 URL と個別 URL で Vercel 認証が有効なことを確認します。専用の GitHub OIDC プロバイダ `pos-github-dev/actions-dev` は、リポジトリ・所有者の ID、dev への push、対象ワークフローと GitHub ホストランナーを照合します。長期の認証情報や POS のログイン情報を GitHub に保存する必要はありません。
3. `dev-server/preview-trust.cjs` が dev 専用プールの `pos-vercel/preview-dev` の設定を検査して、許可するデプロイ ID だけを更新します。更新後は ID とコミット、URL の保護を再確認します。自動処理はログイン後の営業データを操作しません。

ワークフローの成功を確認してから公開devを開いてください。Vercel の更新直後は認証条件が反映されるまで、支払修正・営業終了・JSON 出力が一時的に使えない場合があります。旧デプロイに発行済みの短期トークンは最長15分残ります。

デプロイ失敗や設定不一致があると処理は停止します。GitHub Actions の実行ログを確認し、一時的な失敗なら対象が dev の最新コミットであることを確認して同じジョブを再実行してください。Vercel 上での手動再デプロイだけではワークフローは起動しません。新たな dev への push が通常の更新経路です。公開用の URL、プロジェクト名、チーム、GitHub の所有者やワークフロー名を変えるときは照合条件の見直しも必要です。

自動化の権限は dev 用 Vercel 認証プールのプロバイダの参照・更新に限定しています。dev への書き込み権限を持つ人は、このワークフローや認証条件を変更できるため、信頼できる開発者に限定してください。

## ローカルデモの起動

```powershell
firebase emulators:start --only auth,database --project demo-genesis-pos --config dev-server/emulators.json
```

別のターミナルで次のコマンドを実行します。

```powershell
node dev-server/build.cjs
node dev-server/preview.cjs
```

[ローカル検証画面](http://127.0.0.1:4189/) でキャッシャー・OP・リストを選びます。キャッシャーの初期データは現金1万円、カード2万円です。前日の営業は終了済みです。ホームの「JSON出力」、データタブ、ヘッダーの「営業終了」を確認できます。別のブラウザプロファイルやシークレットウィンドウでも同じ営業を開けます。

プレビューの再起動と統合テストは専用のデモデータを初期化します。実データ、実アカウントは使用しないでください。エミュレータの認証は署名を検証しないため、外部公開は禁止です。ブラウザSDKをオフラインで使用する場合は firebase-app-compat.js、firebase-auth-compat.js、firebase-database-compat.js（9.23.0）のあるフォルダーを preview.cjs の引数に指定します。

## 検証

プレビューを停止し、エミュレータを起動したまま実行します。統合テストはローカル専用の Auth 9099、Database 9017、HTTP 4189 を使用します。

```powershell
$env:POS_RULES_EMULATOR='1'
node --test --test-concurrency=3 (Get-ChildItem tests\*.test.js | Select-Object -ExpandProperty FullName)
node scripts/check-cashier-demo.cjs <Playwrightモジュールのパス> <SDKのフォルダー>
node scripts/check-cashier-gms-compat.cjs <GMSリポジトリのパス>
```

## 環境の分離

- ローカルデモはエミュレータにだけ接続します。起動時に dev-server/rules.cjs が既存ルールを複製し、開発用パスだけを使うルールをエミュレータに設定します。共有の database.rules.json は変更しません。デモ用アカウント選択画面やエミュレータ専用の認証処理は公開用に転用できません。
- ローカルデモでは、権限・営業データ・提出情報・バックアップの整合性を保つため、デモDB全体の変更をETagで照合します。競合時は保存を中断します。終了・支払修正・出力の再実行前に最新の状態を確認してください。
- 過去日の再編集は通常営業の最終終了記録を更新しません。通常終了した最新の営業日に会計がない場合や、既存データから対象を特定できない場合は、過去分を代わりに出力せず処理を止めます。同日上書き開始で既に別の終了済みバックアップがある場合、キャッシャーの終了を止め、OPに確認を求めます。
- GMS v3 ファイルには明細、出退勤、在籍情報等が含まれます。ダウンロード後のファイルは端末に残ります。
