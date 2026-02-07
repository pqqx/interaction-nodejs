# Discord Interaction Spammer - Node.js

Node.js環境で動作する、DiscordのSlash CommandとWebhook機能を使用し、プロキシを経由してメッセージを連投するツールです。

## 必要要件
* **[Node.js v18 以上](https://nodejs.org/)**
* 使用するモジュール: `discord.js`, `undici`, `dotenv`

## 📂 ディレクトリ構成
`bot.js` (本ツール) と同じ階層に、以下の設定ファイルを配置してください。

```text
.
├── bot.js             <-- ツール本体
├── package.json       <-- 依存関係ファイル
├── .env               <-- Botトークン設定
├── message.txt        <-- 送信する文章
├── proxies.txt           <-- プロキシリスト (任意)
├── server.json        <-- 任意設定
└── .data/log/         <-- 実行ログが自動保存されます
```

## ファイルの書き方

各ファイルはUTF-8で保存してください。

### 1. `.env`
Botのアカウントトークンを設定します。
```properties
DISCORD_TOKEN=MTE... (あなたのBotトークン)
```

### 2. `message.txt`
送信したいメッセージを入力してください。メンション（@everyone, @here, ユーザーメンション）もそのまま機能します。

```text
こんにちは！サーバーを盛り上げに来ました！
@everyone
是非参加してください！ https://discord.gg/example
```

### 3. `proxies.txt`
使用するプロキシサーバーのリストを1行に1つずつ記述します。
プロキシを設定すると、メッセージ送信のリクエストごとにIPをローテーションし、レート制限の回避を試みます。

対応フォーマット:
* `http://ip:port`
* `ip:port:user:pass`
* `ip:port` (http:// が自動補完されます)

```text
http://192.168.1.1:8080
10.0.0.1:3128:user:password
http://proxy.example.com:80
```
※ ファイルが空、または存在しない場合は、自身のIPから直接送信します。

### 4. `server.json` (任意)
Botのアプリケーション名などを設定できます（主にログ用）。存在しなくても動作します。
```json
{
  "name": "SpamBotv1",
  "application_name": "MY_APP"
}
```

---

## 起動・使用方法

### セットアップ
依存パッケージをインストールしていない場合は、以下のコマンドでインストールしてください。
```bash
npm install discord.js undici dotenv
```

### 起動
1. コマンドプロンプト (またはターミナル) を開き、ディレクトリに移動します。
2. 以下のコマンドを実行します。
   ```bash
   node bot.js
   ```
3. ログに `Logged in as [Bot名]` と表示されれば起動成功です。

### 実行 (Discord上での操作)
1. スパムを行いたいサーバーのチャンネルで、スラッシュコマンドを入力します。
   ```text
   /spam
   ```
2. Botが実行ボタン付きのメッセージ（自分にしか見えません）を返します。
3. **[実行]** ボタンを押すとスパムが開始されます。

> **注意:** コマンド実行者には `Use External Apps` (外部アプリの使用) 権限が必要です。

## 仕様と設定変更 (`bot.js` の編集)

デフォルトでは「1クリックにつき **5回**」送信するように設定されています。
回数や間隔を変更したい場合は、`bot.js` 内の以下の数値を直接書き換えてください。

```javascript
const t = 5;  // 送信回数 (Loops)
const d = 0;  // 遅延秒数 (Delay)
```

## ログの見方

コンソールおよび `.data/log` 内のファイルには以下のフォーマットでログが記録されます。

* <span style="color:blue">**[YYYY-MM-DD HH:MM:SS]**</span> : 通常の動作ログ
* **RESPONSE: [ms]MS - PROXY: [ProxyURL]** : 送信成功時の応答時間と使用したプロキシ
* **[ERROR]** : エラー発生 (プロキシ接続失敗、APIエラーなど)

---

## ⚠️ 免責事項

本ツールを使用したことによるアカウントの凍結・BAN・サーバーからの追放等のトラブルについて、開発者は一切の責任を負いません。検証用途または自身の管理するサーバーのみで、自己責任でご利用ください。
