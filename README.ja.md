# Kana for Claude Code

[English](https://github.com/kanaerulabs/kanaeru-cc-marketplace#kana-for-claude-code) · **日本語**

**Claude Code を開いたまま、アイデアを実行計画に。** 右側の Kana ペインで質問に答え、目指すゴール（Vision）を決めます。ロードマップができたら、成果（Outcome）ごとに計画を立てます。

[はじめに](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#はじめに) · [動画](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#動画) · [ヘルプ](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#困ったとき)

**「Pick a workspace」で迷ったら**、まず Claude Code の入力欄で `/kana setup` を実行してください。マシンが使える状態になったら、**New workspace** を押すか、`/kana new` を実行します。**Name** は既存のワークスペースを検索する欄です。

## [はじめに](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#はじめに)

**組織専用のサーバーをお使いの場合**は、先に[接続とプライバシー](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#接続とプライバシー)をご覧ください。サインインとマシンの接続には、組織の Kana アプリを使います。

1. 招待を受けたアカウントで [Kana にサインイン](https://app.kanaeru.ai/login)し、初期設定を完了します。
2. ターミナルで次のコマンドを実行します。

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace
```

3. Claude Code の新しいセッションで `/kana setup` を実行します。サインインを求められたら `/mcp` で **Kanaeru** を選び、同じアカウントでサインインします。もう一度 `/kana setup` を実行します。
4. 使用できるランタイムがない場合は、[マシンを接続](https://app.kanaeru.ai/machine-connect)するか、管理対象のマシンを起動します。`/kana setup` で確認できます。
5. `/kana new` を実行するか、**New workspace** を押します。**Vision title** にワークスペース名を、**Vision description** に実現したいことを入力します。マシン、ランタイム、モデルを選ぶか、自動選択のまま **Create workspace and start Vision** を押します。
6. **Vision** を開き、Kana の最初の質問に答えます。選択肢を押すか、右側の **@kana** 欄に入力します。

すでにワークスペースがある場合は、`/kana` を実行して **Name** に名前の一部を入力し、ワークスペースとセッションを選びます。

標準の接続先は `https://api.kanaeru.ai/mcp/client` です。ブラウザーでサインインしてください。チャットにトークンを貼り付けないでください。[Kanaeru ドキュメント](https://docs.kanaeru.ai)

## [動画](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#動画)

サンプルのワークスペース「Pebble Timer」を使い、インストールから Planning 開始までを4つの環境で紹介します。ページ内で縦長の動画を再生できます。画面全体を見るには「横長版」を選んでください。動画は英語です。同じステージング環境を使い、認証情報は省いています。承認には Kana CLI を使いました。Antigravity の動画は内蔵ターミナルで Claude Code を使う例です。

### [ターミナル](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#ターミナル)

https://github.com/user-attachments/assets/180393e1-0f84-451a-a049-16df9e6cb063

[スマホ版 1:37](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-terminal.mp4) · [横長版 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-terminal.mp4)

### [Claude Desktop](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#claude-desktop)

https://github.com/user-attachments/assets/eb110b0a-0216-427e-ad16-07ef5e18a0a8

[スマホ版 1:34](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-desktop.mp4) · [横長版 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-desktop.mp4)

### [Orca](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#orca)

https://github.com/user-attachments/assets/d15e1fc7-c15a-4aca-8ffd-9367d4141a1e

[スマホ版 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-orca.mp4) · [横長版 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-orca.mp4)

### [Antigravity のターミナル](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#antigravity-のターミナル)

https://github.com/user-attachments/assets/1931240d-b4cb-4340-8766-ab71c1f32c3a

[スマホ版 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-antigravity.mp4) · [横長版 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-antigravity.mp4)

### [回答とメッセージ送信](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#回答とメッセージ送信)

https://github.com/user-attachments/assets/470144cc-05af-4c45-b9d6-137bb495ba3c

[スマホ版 0:22](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-fix.mp4) · [横長版 0:18](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-fix.mp4)

## [Kana の実行環境](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#kana-の実行環境)

Claude Code を開く場所と、Kana が作業する環境は個別に選べます。たとえば、Orca のターミナルで Claude Code を開き、接続したマシンで Antigravity を選びます。右側の **@kana** 欄から送ると、Antigravity で処理が進み、Claude の会話の横に Kana の返信が表示されます。

![Orca 内の Claude Code で送ったメッセージと、Kana の返信、実行環境の位置](media/orca-annotated.png)

進行中の Vision でマシンを変更するには、**ランタイム** を開き、移動先のマシン名の下からランタイムを選びます。前のマシンがオフラインの場合、最後のチェックポイント以降の作業は移動できないことがあります。復元内容を確認し、問題がなければ **利用可能な履歴で続行** を選んでください。次のメッセージを送信すると、同じセッションでマシンが切り替わります。送信前にキャンセルすると、元のマシンと下書きが残ります。マシンの一覧が表示されない場合は、Kana アプリで同じ Vision を開いてください。**Kana でこのセッションのマシンを変更** が表示されていれば、そこから開けます。新しいワークスペースを作成する必要はありません。

Mod 対応の新しい Claude Code をお使いください。macOS 版 2.1.358 で確認しました。全画面レイアウトでは右側に、通常のレイアウトでは会話の中にペインが表示されます。Orca ではサイドバーを閉じると広く使えます。

## [セッションの流れ](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#セッションの流れ)

ワークスペースを作ると、ペインにガイドが表示されます。サインイン前でも `/kana guide` で確認できます。会話はセッションごとに分かれているので、送信前に宛先を確認してください。

![セッションガイドと新規ワークスペースの作成画面](media/guide.png)

- **Vision** で目的を説明し、質問に答えながらロードマップを決めます。
- **Refinement** は必要なときに使います。優先順位を変えたり、大きな項目を複数の Outcome に分けたりできます。
- **Planning と Review** では、1つの Outcome に必要なタスク、利用手順、設計図（Blueprint）を確認します。未回答の質問に答えてから、実行を承認します。
- **Execution** でタスクの進捗を確認します。途中で判断を求められることもあります。
- **Delivery と Retro** で成果を確認し、次の改善点を決めます。

作成中に接続が切れた場合は **Retry the same request** で同じリクエストを再送します。最初からやり直す場合は **Stop retrying and check workspaces** を選び、すでに作成されていないか確認してください。

## [メッセージの送信](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#メッセージの送信)

Claude Desktop ではペインの **@kana** 欄を使います。ターミナルでは `/kana send <メッセージ>` でも送れます。どちらも Claude に推論を依頼せず、選択した Kana セッションに直接送ります。

Claude の入力欄で `@kana <メッセージ>` と入力する方法もあります。この場合、フックが Claude への送信を止めるため、届いていても Desktop に「Prompt blocked by a hook」と表示されることがあります。再送する前にペインを確認してください。ターミナルでは、送信後に文面を編集していなければ入力欄が空になります。

## [作業の再開](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#作業の再開)

- `/kana inbox` で、読み込み済みのワークスペースにある未回答の質問や確認事項を表示します。カードから会話を開けます。**Read more** で読み込み、**Inbox** で一覧に戻ります。承認は該当セッションで行います。
- Desktop の **Answer Kana** を押すと選択肢が上部に表示されます。送信したメッセージはすぐに表示され、下書きは Claude Code を閉じるまでセッションごとに残ります。**New reply** で最新の返信に移動します。
- マシンが見つからない場合は **Wake or connect** を選び、戻って **Recheck machines** を押します。説明と資料は保持されます。必要ならエージェントを選び直してください。
- **Sources** の **Manage connections** で認証し、**Check sources** を押します。**Retry search** で再検索できます。取得できた場合は状態と同期時刻も表示されます。
- **Attach files in Kana** で対象のセッションをブラウザーで開き、ファイルを添付します。ペインは送信時にパソコン内のファイルを読みません。

## [参考資料](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#参考資料)

新しい Vision の **+ Sources**、またはセッションの **Sources** を開きます。接続したサービスと項目の種類を選び、名前で検索するか HTTPS URL を入力します。内容とアクセス方法を確認してください。標準ではその時点の内容を保存します。今後の変更も記録する場合に限り、対応する資料で自動更新を選びます。

**Add to Vision** はワークスペース作成時に資料を追加します。**Attach to this session** は選択中のセッションにすぐに追加します。新しいサービスは Kana のウェブ設定で接続します。追加中に通信が切れたら、再試行の前に **Sources** を確認してください。

## [画面例](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#画面例)

読書会の本棚に名前を付ける例です。接続したマシンの Antigravity で Vision が動き、Kana が **The Nightstand** と提案します。プラグインの起動には Claude Code へのアクセスが必要です。Kana への直接送信には選択したランタイムを使います。

### [ターミナルの Claude Code](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#ターミナルの-claude-code)

![Tide テーマを使ったターミナル](media/terminal.png)

### [Claude Desktop](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#claude-desktop)

Code タブでプラグインをインストールしたローカルフォルダーを開き、`/kana` を実行します。自分のワークスペースを選んで **Vision** を開きます。

![同じ会話を Claude Desktop で開いた例](media/desktop.png)

### [Orca の Claude Code](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#orca-の-claude-code)

Orca のターミナルで Matrix テーマを使った例です。送信後に入力欄が空になり、右側に返信が届きます。この画面は 0.2.0 の開発版です。現在は専用の入力欄と Sources も使えます。

![送信後に入力欄が空になり、Kana が返信する様子](media/orca.gif)

## [表示言語](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#表示言語)

`/plugin` で Kana の設定を開き、**Pane language** を日本語なら `ja`、英語なら `en` にして Claude Code を再起動します。初期値の `auto` は英語です。日本語への翻訳ではペインの文章を Claude に送信し、Claude の利用枠を消費します。承認前には原文も確認してください。

## [テーマ](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#テーマ)

`/kana theme` で現在の配色を確認できます。設定は次回も引き継がれます。

| コマンド | 配色 |
| --- | --- |
| `/kana theme default` | 明るい背景にも暗い背景にも合う標準色 |
| `/kana theme tide` | 暗い背景に水色と青 |
| `/kana theme iris` | 暗い背景に紫とピンク |
| `/kana theme matrix` | 暗い背景に緑。警告やエラーは別の色で表示 |

## [承認](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#承認)

**Waiting on you**（あなたの対応待ち）で **Review Architecture** などを押すと、対象の Blueprint が直接開きます。名前と版を確認してください。開いただけでは承認されません。**Back to the session** で元のセッションに戻れます。

承認する前に、対象の版と表示されたランタイムを確認してください。Blueprint を承認しても実行は始まりません。実行を承認したり Retro を開始したりすると、表示されたランタイムで作業が始まることがあります。

- **ペイン内で承認できる場合**は、ボタンを一度押すと、サインイン中の Kana アカウントで承認が記録されます。完了の表示を確認してください。
- **Confirm in your browser** が表示された場合は、まだ承認されていません。専用リンクを開き、同じアカウントで10分以内に承認し、ペインで **Refresh** を押します。リンクは共有しないでください。
- **Review in Kana** が表示された場合は、組織の Kana サーバーで同じセッションを開き、最新の内容を確認してください。

`/kana decide` で未決の項目を確認し、`/kana refresh` で画面を更新します。コマンドからは承認できません。

## [困ったとき](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#困ったとき)

- **一覧が空の場合**は `/kana setup` を実行します。マシンが使える場合は **New workspace** を選びます。既存のものが見つからなければ `/mcp` で接続先とアカウントを確認してください。
- **マシンが使えない場合**は[マシンを接続または起動](https://app.kanaeru.ai/machine-connect)し、**Recheck machines** を押します。
- **フックによるブロックが表示された場合**は再送前にペインを確認します。次回は[ペインの入力欄](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#メッセージの送信)を使います。
- **Kana での確認を求められた場合**は同じアカウントで[承認画面](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#承認)を開き、ペインを更新します。

## [接続とプライバシー](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#接続とプライバシー)

標準の接続先は `https://api.kanaeru.ai/mcp/client` です。専用サーバーを使う場合は、パスを含む HTTPS の URL を管理者に確認し、公開しないでください。Claude Code はプラグインの読み込み前に接続することがあります。保存前に接続先を確認し、認証情報、クエリ、フラグメントは含めないでください。

**インストール済みの場合**は `/plugin` で Kana の設定を開き、**Kana MCP URL** に専用の URL を入力します。**Existing MCP server name** は `auto` のままにします。登録済みの接続を使う場合は URL を標準のままにして、接続名を指定します。

**初めてインストールする場合**は、環境変数 `KANA_MCP_URL` に接続先を設定してから次のコマンドを実行します。

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace --config mcp_url="${KANA_MCP_URL:?Set KANA_MCP_URL first}" --config server=auto
```

Claude Code を再起動し、`/mcp` で接続先を確認してサインインします。次に `/kana setup` を実行します。専用の URL を設定した場合、ペインはその接続だけを使い、ワークスペースと翻訳の共有キャッシュを使いません。

標準の URL を使う場合、Claude Code は最後のワークスペースと最近の会話の一部をローカルに保存します。ペインは定期的に更新を取得します。信頼できるプラグインとワークスペースのみを使ってください。

### [ローカルでの処理](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#ローカルでの処理)

プラグインは `/kana` を登録し、`@kana` で始まるメッセージを処理します。本文とワークスペース、セッションの識別子を MCP で Kana に送ります。検索語や URL も Kana に送ります。Vision の開始、資料の追加、回答、承認手続きはユーザーが選びます。送信済みの文面を消すため、送信後にターミナルの入力欄を確認します。

モックアップの HTML はプラグインのデータフォルダーに保存され、別プロファイルの Chromium のサンドボックス内で動作します。`/bin/sh` でブラウザーを起動し、デバッグ用パイプで表示と操作を中継します。macOS では `/usr/bin/open` で HTML を開き、終了時に `/bin/rm` で一時プロファイルを削除します。表示できない場合は概要を表示します。アイコンは同梱の PNG です。アカウント、外部サービスの認証、マシンの管理にはウェブアプリを使います。

### [ツールを呼び出すタイミング](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#ツールを呼び出すタイミング)

Claude Code が認証を管理します。ペインはフックの環境からデータフォルダーの場所を読み取ります。以下の操作には選択した MCP 接続を使います。

| 操作 | MCP ツール |
| --- | --- |
| 受信箱 | `kanaeru_read_human_inbox` |
| 初期設定、マシンの選択、資料検索 | `kanaeru_get_workspace_creation_context`、`kanaeru_list_context_sources` |
| ワークスペースの表示、更新、復元、定期確認 | `kanaeru_list_conversations`、`kanaeru_read_workspace_overview`、`kanaeru_list_sessions`、`kanaeru_list_session_messages`、`kanaeru_list_understanding_gaps`、`kanaeru_get_contextual_ui`、`kanaeru_read_app_capabilities` |
| タスク、質問、設計図の確認 | `kanaeru_read_task`、`kanaeru_read_outcome`、`kanaeru_list_outcome_tasks`、`kanaeru_prepare_question_round`、`kanaeru_open_artifact`、`kanaeru_render_blueprint_artifact` |
| ワークスペースの作成、資料の追加 | `kanaeru_create_workspace`、`kanaeru_attach_context_source` |
| 送信、回答、返信の確認 | `kanaeru_send_message`、`kanaeru_answer_question_round`、`kanaeru_answer_understanding_gap`、`kanaeru_wait_for_response` |
| 承認のリクエスト | `kanaeru_prepare_human_action`、`kanaeru_prepare_blueprint_approval`、`kanaeru_submit_human_action`、`kanaeru_approve_blueprint` |

最後の質問に答えると、対象の Outcome セッションに回答済みであることを通知する場合があります。直接承認のツールは専用チケットを発行するサーバーでのみ使えます。

`tool.offer` と `tool.call` は人による承認用のツールをモデルから隠し、使用を拒否します。`mcp.call` は他のプラグインからの承認操作を拒否します。送信や回答の後に `tool.call` が会話を更新します。`prompt.submit` は `@kana` で始まるメッセージを Kana に送り、それ以外は Claude に渡します。

## [更新と削除](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#更新と削除)

`claude plugin marketplace update kanaeru-cc-marketplace`、`claude plugin update kana@kanaeru-cc-marketplace` の順に実行し、Claude Code を再起動します。削除するには `claude plugin uninstall kana@kanaeru-cc-marketplace` を実行します。

[先頭へ](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md#kana-for-claude-code) · [サポート](https://www.kanaeru.ai/contact) · [プライバシー](https://app.kanaeru.ai/privacy) · [利用規約](https://app.kanaeru.ai/legal/terms) · [ライセンス](LICENSE)
