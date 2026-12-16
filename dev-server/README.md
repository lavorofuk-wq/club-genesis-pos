# POS キャッシャー検証環境

Node.js 22、Java 21、Firebase CLI を使います。POS の dev チェックアウト直下から実行します。

## 起動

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

- サーバーはローカルのデモプロジェクトだけに接続します。起動時に dev-server/rules.cjs が既存ルールを複製し、開発用パスだけを使うルールをエミュレータに設定します。共有の database.rules.json は変更しません。
- 現在の公開devは本番とFirebaseプロジェクトを共有するため、新機能は無効です。公開検証には独立した開発用Firebaseと認証済みのサーバーが必要です。デモ用アカウント選択画面やエミュレータ専用の認証処理は公開用に転用できません。
- ローカルデモでは、権限・営業データ・提出情報・バックアップの整合性を保つため、デモDB全体の変更をETagで照合します。競合時は保存を中断します。終了・支払修正・出力の再実行前に最新の状態を確認してください。
- 過去日の再編集は通常営業の最終終了記録を更新しません。通常終了した最新の営業日に会計がない場合や、既存データから対象を特定できない場合は、過去分を代わりに出力せず処理を止めます。同日上書き開始で既に別の終了済みバックアップがある場合、キャッシャーの終了を止め、OPに確認を求めます。
- GMS v3 ファイルには明細、出退勤、在籍情報等が含まれます。ダウンロード後のファイルは端末に残ります。
