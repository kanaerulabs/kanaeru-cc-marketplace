# Kana for Claude Code

[English](https://github.com/kanaerulabs/kanaeru-cc-marketplace#kana-for-claude-code) · **日本語**

Claude Code の隣に Kana を開き、質問への回答や計画の作成、設計図（Blueprint）の確認ができます。たとえば、手元のターミナルで Claude Code を開き、接続先のクラウドマシンで Antigravity を使って Kana を動かせます。

[はじめに](#はじめに) · [専用 MCP](#専用サーバー) · [動画](#動画) · [ヘルプ](#困ったとき)

## [はじめに](#はじめに)

Mod 対応の Claude Code を使います。接続先に合うコマンドを **どちらか一方だけ** ターミナルで実行し、[Kana を開きます](#kana-を開く)。インストール済みの場合は、[接続先を変更](#接続先の変更)するか、そのままワークスペースを開いてください。

### [標準の設定](#標準の設定)

[app.kanaeru.ai でサインイン](https://app.kanaeru.ai/login)する場合はこちらを使います。組織から専用の MCP URL を受け取った方は、[専用サーバー](#専用サーバー)に進んでください。

```sh
claude plugin install kana \
  --marketplace kanaerulabs/kanaeru-cc-marketplace \
  --config mcp_url=https://api.kanaeru.ai/mcp/client \
  --config server=auto \
  --config language=auto
```

### [専用サーバー](#専用サーバー)

**組織専用の環境（シングルテナント）** では、ブラウザーで開いた Kana の URL のホスト名より後ろを `/orc/mcp/client` に置き換えます。

| 設定例 | アドレス |
| --- | --- |
| ブラウザーで開いた Kana | `https://team.example.com/login` |
| **Kana MCP URL** | `https://team.example.com/orc/mcp/client` |

`team.example.com` は自分の組織のホスト名に置き換えてください。組織から MCP 専用の URL を受け取った場合は、その URL をそのまま使います。[インストール済みの場合は接続先を変更します](#接続先の変更)。

macOS または Linux のターミナルで次のコマンドをまとめて実行します。`Kana MCP URL` と表示されたら、接続先を確認してから URL を貼り付け、Enter を押します。URL は公開せず、認証情報、クエリ、フラグメントを含めないでください。[接続とプライバシー](#接続とプライバシー)をご確認ください。

```sh
printf "Kana MCP URL: " &&
IFS= read -r KANA_MCP_URL &&
claude plugin install kana \
  --marketplace kanaerulabs/kanaeru-cc-marketplace \
  --config mcp_url="${KANA_MCP_URL:?}" \
  --config server=auto \
  --config language=auto
```

### [接続先の変更](#接続先の変更)

インストール済みの場合は、Claude Code で `/plugin` を実行し、**Kana** の **Configure** を開きます。

1. **Kana MCP URL** にパスを含む URL を貼り付けます。
2. **Existing MCP server name** を `auto` にして保存し、Claude Code を再起動します。
3. `/mcp` で接続先を確認します。異なる場合はサインインせず、管理者に URL を確認してください。

管理者が `/mcp` に登録した接続を名前で指定する場合は、URL を標準のままにして、**Existing MCP server name** にその名前を入力します。

### [接続とプライバシー](#接続とプライバシー)

専用の MCP URL を設定すると、ペインはその接続だけを使い、ワークスペースと翻訳の共有キャッシュを使いません。標準の URL では、最後に選んだワークスペースと最近の会話の一部をローカルに保存します。ペインは定期的に更新を確認します。Claude Code はプラグインの読み込み前に接続する場合があります。信頼できるプラグインとワークスペースのみを使ってください。

<details>
<summary>ローカルでの処理と MCP ツールの一覧</summary>

#### [ローカルでの処理](#ローカルでの処理)

プラグインは `/kana` を登録し、`@kana` で始まるメッセージを処理します。本文とワークスペース、セッションの識別子を MCP で Kana に送ります。検索語や URL も Kana に送ります。Vision の開始、資料の追加、回答、承認手続きはユーザーが選びます。送信済みの文面を消すため、送信後にターミナルの入力欄を確認します。

ペイン内でモックアップを表示するときは、HTML を専用のパイプでローカルの Chromium に直接送り、サンドボックス内で表示します。HTML ファイルは作成しません。`/bin/sh` と `/usr/bin/mktemp` で専用の一時プロファイルを作成し、ブラウザーの終了時に `/bin/rm` で削除します。表示できない場合は概要を表示します。

macOS で **動く画面をブラウザーで開く** を選ぶと、プラグインのデータフォルダーに HTML を保存し、`/usr/bin/open` で開きます。このファイルと以前のバージョンで保存したファイルは、更新後も残ります。アイコンは同梱の PNG です。アカウント、外部サービスの認証、マシンの管理にはウェブアプリを使います。

#### [ツールを呼び出すタイミング](#ツールを呼び出すタイミング)

Claude Code が認証を管理します。ペインはフックの環境からデータフォルダーの場所を読み取ります。以下の操作には選択した MCP 接続を使います。

| 操作 | MCP ツール |
| --- | --- |
| 受信箱 | `kanaeru_read_human_inbox` |
| 初期設定、マシンの選択、資料検索 | `kanaeru_get_workspace_creation_context`、`kanaeru_list_context_sources` |
| ワークスペースの表示、更新、復元、定期確認 | `kanaeru_list_conversations`、`kanaeru_read_workspace_overview`、`kanaeru_list_sessions`、`kanaeru_list_session_messages`、`kanaeru_list_understanding_gaps`、`kanaeru_get_contextual_ui`、`kanaeru_read_app_capabilities` |
| タスク、質問、設計図の確認 | `kanaeru_read_task`、`kanaeru_read_outcome`、`kanaeru_list_outcome_tasks`、`kanaeru_prepare_question_round`、`kanaeru_open_artifact`、`kanaeru_render_blueprint_artifact` |
| ジャーニーの表示と判断 | `kanaeru_read_review`, `kanaeru_read_review_screen`, `kanaeru_prepare_review_decision`, `kanaeru_submit_review_decision` |
| ワークスペースの作成、資料の追加 | `kanaeru_create_workspace`、`kanaeru_attach_context_source` |
| 送信、回答、返信の確認 | `kanaeru_send_message`、`kanaeru_answer_question_round`、`kanaeru_answer_understanding_gap`、`kanaeru_wait_for_response` |
| 承認のリクエスト | `kanaeru_prepare_human_action`、`kanaeru_prepare_blueprint_approval`、`kanaeru_approve_blueprint`、`kanaeru_submit_human_action` |

最後の質問に答えると、対象の Outcome セッションに回答済みであることを通知する場合があります。対応サーバーでは、Blueprint、ロードマップ項目、タスクの内訳をペインで直接承認できます。

`tool.offer` と `tool.call` は人による承認用のツールをモデルから隠し、使用を拒否します。Kana の `mcp.call` フックは、有効な間は他のプラグインからの承認操作を拒否します。Claude Code のプラグインはサインイン済みの MCP 接続を共有できます。サーバーはアカウントとプラグイン経由の操作を識別できますが、どのプラグインが送信したか、本人がクリックしたかまでは確認できません。信頼できるプラグインだけを有効にしてください。送信や回答の後に `tool.call` が会話を更新します。`prompt.submit` は `@kana` で始まるメッセージを Kana に送り、それ以外は Claude に渡します。

</details>

## [Kana を開く](#kana-を開く)

1. Claude Code で新しいセッションを開始します。Claude Desktop では **Code** タブでローカルフォルダーを開きます。
2. `/mcp` で **Kanaeru** の接続先を確認し、必要に応じて招待されたアカウントでサインインします。
3. `/kana setup` でマシンとランタイムが使えることを確認します。使えるものがなければ **Wake or connect** でマシンを起動または接続し、ペインに戻って **Recheck machines** を押します。

**「Pick a workspace」が表示されたら**、次のどちらかを選びます。

- **初めて使う場合** — **New workspace** を押すか `/kana new` を実行します。**Vision title** に名前を、**Vision description** に実現したいことを入力します。マシン、ランタイム、モデルを指定するか、自動選択のまま **Create workspace and start Vision** を押します。**Vision** を開き、最初の質問に答えます。
- **作業を再開する場合** — `/kana` を実行し、**Name** に名前の一部を入力して、既存のワークスペースとセッションを選びます。

日本語への切り替えは[表示言語](#表示言語)をご覧ください。`/kana guide` でセッションの流れを確認できます。

## [セッションの流れ](#セッションの流れ)

ワークスペースを作ると、ペインにガイドが表示されます。サインイン前でも `/kana guide` で確認できます。会話はセッションごとに分かれているので、送信前に宛先を確認してください。

- **Vision** で目的を説明し、質問に答えながらロードマップを決めます。
- **Refinement** は必要なときに使います。優先順位を変えたり、大きな項目を複数の Outcome に分けたりできます。
- **Planning と Review** では、1つの Outcome に必要なタスク、利用手順、設計図（Blueprint）を確認します。未回答の質問に答えてから、実行を承認します。
- **Execution** でタスクの進捗を確認します。途中で判断を求められることもあります。
- **Delivery と Retro** で成果を確認し、次の改善点を決めます。

<details>
<summary>セッションガイドと作成画面を見る</summary>

![セッションガイドと新規ワークスペースの作成画面](media/guide.png)

</details>

## [ペインの使い方](#ペインの使い方)

### [メッセージの送信](#メッセージの送信)

Claude Desktop ではペインの **@kana** 欄を使います。ターミナルでは `/kana send <メッセージ>` でも送れます。どちらも Claude に推論を依頼せず、選択した Kana セッションに直接送ります。

<details>
<summary>「Prompt blocked by a hook」と表示される理由</summary>

Claude の入力欄で `@kana <メッセージ>` と入力する方法もあります。この場合、フックが Claude への送信を止めるため、届いていても Desktop に「Prompt blocked by a hook」と表示されることがあります。再送する前にペインを確認してください。ターミナルでは、送信後に文面を編集していなければ入力欄が空になります。

</details>

### [作業の再開](#作業の再開)

- `/kana inbox` で、読み込み済みのワークスペースにある未回答の質問や確認事項を表示します。カードから会話を開けます。**Read more** で読み込み、**Inbox** で一覧に戻ります。承認は該当セッションで行います。
- Desktop の **Answer Kana** を押すと、該当する質問と選択肢までスクロールします。送信したメッセージはすぐに表示され、下書きは Claude Code を閉じるまでセッションごとに残ります。**New reply** で最新の返信に移動します。

### [ジャーニーごとにレビューする](#ジャーニーごとにレビューする)

Planning または Review で **アウトカム** を開くと、目標と設計書を確認できます。**質問** には回答が必要な項目が、**タスク** にはタスクごとのジャーニーがカードで表示されます。

1. タスクを選びます。画面があるジャーニーでは、**拡大** を押すとプレビューを順に確認できます。
   - Orca や Antigravity の内蔵ターミナルでは、文字とボタンで画面を再現します。画像表示に対応したターミナルでは、**スクリーンショットを表示** を押すと元の画像を確認できます。
   - Claude Desktop でモックアップを試すには、UX モックアップのブループリントを開き、画像内のボタンか画像の下の操作ボタンを押します。再読み込み後に **プレビューを再開** が表示されたら、押すとモックアップが初期状態で開きます。
2. **詳しく見る** で要件、操作の流れ、シナリオを確認します。**設計の詳細** を開くと、関連する設計図をその場で確認できます。設計書名を押すと、その版の全体が表示されます。確認後は同じジャーニーに戻れます。
3. **ジャーニー一覧を確認** と表示されたら、必要なジャーニーがそろっているか確認します。この操作だけで個々のジャーニーが承認されることはありません。
4. カードの **承認** を押すと、そのジャーニーだけが承認されます。修正が必要な場合は、該当するシナリオにチェックを入れるか、コメントを書いて **差し戻す** を押します。

対応サーバーでは、サインイン中のアカウントでペインから判断を記録できます。実行には別途承認が必要です。レビュー中に内容が変わった場合は、更新して最新版を確認してください。

### [承認](#承認)

**Waiting on you**（あなたの対応待ち）のボタンを押すと、該当する質問や判断項目まで移動します。**↑ 先頭に戻る** でセッションの先頭に戻れます。

**Waiting on you** で **Review Architecture** などを押すと、対象の Blueprint が直接開きます。名前と版を確認してください。開いただけでは承認されません。**Back to the session** で元のセッションに戻れます。

- **Blueprint の承認** — 名前と版を確認し、**Approve** を一度押します。ペイン内での承認に対応したサーバーでは、サインイン中のアカウントでその版の承認が記録され、**Approved** と表示されます。実行は始まりません。
- **読み取り専用の概要** — Claude Code で Blueprint の一部しか読み込めなかった場合は、Kana で該当する版の全文を開いて確認し、承認してください。概要だけでは承認できません。
- **ロードマップ項目とタスクの内訳** — 対応サーバーでは、内容を確認してペイン内で承認できます。
- **タスク単位の一括承認** — **Approve Task journeys** はその版の全ジャーニーが対象です。専用リンクで一覧を確認し、同じアカウントで承認したらペインの **Refresh** を押します。
- **雑務の範囲を確認**（Confirm chore scope）— 雑務として進めると、計画とレビューの一部が省略されます。リンクをブラウザーで開き、同じアカウントで作業範囲を確定してから、ペインで **Refresh** を押してください。
- **実行の承認** — 画面の案内に従ってブラウザーで確定します。実行を承認すると作業が始まることがあるため、事前にランタイムを確認してください。
- **ローカルでの納品確認と振り返り** — Kana の Web アプリで同じアウトカムを開き、納品内容を確認して承認します。次に **振り返りを開始** を選びます。振り返りを省略する場合は **アウトカムを完了** を選びます。ペインからはローカルでの納品承認や振り返りの開始はできません。

**サーバー更新後に「Kanaがこの決定を準備しませんでした」と表示された場合** は、レビューを更新してください。同じメッセージが再び表示される場合や承認ツールが見つからない場合は、Claude Code で新しいセッションを開始し、`/kana` で元のワークスペースとセッションを開きます。サーバーの更新後も Claude Code に古いツール一覧が残ることがあります。承認状況を確認し、まだ承認待ちの場合だけ再度押してください。ワークスペースの作り直しは不要です。

**Confirm in your browser** が表示された場合は、まだ承認されていません。旧バージョンや専用サーバーでは Blueprint の承認でも表示されることがあります。リンクは共有しないでください。リンクの期限が切れた場合やサーバーが更新された場合は、**レビューを更新**（Refresh review）を押します。更新だけでは承認されません。最新の内容を確認してから承認してください。**Review in Kana** が表示された場合は、Web アプリで同じセッションを開きます。確定後、ペインで **Refresh** を押してください。

`/kana decide` で未決の項目を確認し、`/kana refresh` で画面を更新します。コマンドからは承認できません。

### [参考資料](#参考資料)

新しい Vision の **+ Sources**、またはセッションの **Sources** を開きます。接続したサービスと項目の種類を選び、名前で検索するか HTTPS URL を入力します。内容とアクセス方法を確認してください。標準ではその時点の内容を保存します。今後の変更も記録する場合に限り、対応する資料で自動更新を選びます。

**Add to Vision** はワークスペース作成時に資料を追加します。**Attach to this session** は選択中のセッションにすぐに追加します。新しいサービスは Kana のウェブ設定で接続します。追加中に通信が切れたら、再試行の前に **Sources** を確認してください。

- **Sources** の **Manage connections** で認証し、**Check sources** を押します。**Retry search** で再検索できます。取得できた場合は状態と同期時刻も表示されます。
- **Attach files in Kana** で対象のセッションをブラウザーで開き、ファイルを添付します。ペインは送信時にパソコン内のファイルを読みません。

### [Kana の実行環境](#kana-の実行環境)

Claude Code を開く場所と、Kana が作業する環境は個別に選べます。たとえば、Orca のターミナルで Claude Code を開き、接続したマシンで Antigravity を選びます。右側の **@kana** 欄から送ると、Antigravity で処理が進み、Claude の会話の横に Kana の返信が表示されます。

**次のメッセージからランタイムを切り替えるには**、**ソース** の横にある **ランタイム** を開き、利用可能なランタイムを選んで **@kana** にメッセージを送ります。同じセッションで会話を続けられます。送信前に **キャンセル** を押すと、元のランタイムのままです。

Planning、Review、Refinement、Task Planning、Task Execution、Retro、Koa では、同じマシン上で切り替えられます。Vision ではマシンも変更できます。Kana が返信中の場合は、返信が終わるまでお待ちください。一時停止中や完了済みのセッションでは、切り替えられない理由が表示されます。ランタイムを変更するには、進行中のセッションを開いてください。サーバーが切り替えに未対応の場合も、送信前にペインで確認できます。

<details>
<summary>メッセージと返信の位置を見る</summary>

![Orca 内の Claude Code で送ったメッセージと、Kana の返信、実行環境の位置](media/orca-annotated.png)

</details>

<details>
<summary>同じ Vision でマシンを変更する</summary>

進行中の Vision でマシンを変更するには、**ランタイム** を開き、移動先のマシン名の下からランタイムを選びます。前のマシンがオフラインの場合、最後のチェックポイント以降の作業は移動できないことがあります。復元内容を確認し、問題がなければ **利用可能な履歴で続行** を選んでください。次のメッセージを送信すると、同じセッションでマシンが切り替わります。送信前にキャンセルすると、元のマシンと下書きが残ります。マシンの一覧が表示されない場合は、Kana アプリで同じ Vision を開いてください。**Kana でこのセッションのマシンを変更** が表示されていれば、そこから開けます。新しいワークスペースを作成する必要はありません。

</details>

Mod 対応の新しい Claude Code をお使いください。macOS 版 2.1.358 で確認しました。全画面レイアウトでは右側に、通常のレイアウトでは会話の中にペインが表示されます。Orca ではサイドバーを閉じると広く使えます。

## [ペインの設定](#ペインの設定)

### [表示言語](#表示言語)

`/plugin` で Kana の設定を開き、**Pane language** を日本語なら `ja`、英語なら `en` にして Claude Code を再起動します。初期値の `auto` は英語です。日本語への翻訳ではペインの文章を Claude に送信し、Claude の利用枠を消費します。承認前には原文も確認してください。

### [テーマ](#テーマ)

`/kana theme` で現在の配色を確認できます。設定は次回も引き継がれます。

| コマンド | 配色 |
| --- | --- |
| `/kana theme default` | 明るい背景にも暗い背景にも合う標準色 |
| `/kana theme tide` | 暗い背景に水色と青 |
| `/kana theme iris` | 暗い背景に紫とピンク |
| `/kana theme matrix` | 暗い背景に緑。警告やエラーは別の色で表示 |

## [動画](#動画)

インストールから Planning 開始までを英語で紹介します。動画は縦長です。画面全体を見るには横長版を選んでください。Antigravity の動画では内蔵ターミナルを使っています。4 本とも同じステージング環境の「Pebble Timer」を使い、認証情報は省略しています。承認には Kana CLI を使いました。

### [ターミナル](#ターミナル)

[通知から該当するレビューに移動する（MP4、14 秒）](media/0.3.13/terminal-review.mp4)

Kana 0.3.13 で通知からレビューに移動する例です。[個別の承認](#ジャーニーごとにレビューする)はカードから行います。一括承認にはブラウザーでの確認が必要です。

![通知から該当するレビューに移動し、ペイン内で承認を記録](media/0.3.13/terminal-review.gif)

<details>
<summary>動画を再生 · 1:37</summary>

https://github.com/user-attachments/assets/180393e1-0f84-451a-a049-16df9e6cb063

[スマホ版 1:37](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-terminal.mp4) · [横長版 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-terminal.mp4)

</details>

### [Claude Desktop](#claude-desktop)

[デスクトップのペインで4件の設計書を承認する · 0:41](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@5481508/media/0.3.6/desktop-review.mp4)

<details>
<summary>動画を再生 · 1:34</summary>

https://github.com/user-attachments/assets/eb110b0a-0216-427e-ad16-07ef5e18a0a8

[スマホ版 1:34](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-desktop.mp4) · [横長版 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-desktop.mp4)

</details>

### [Orca](#orca)

[Orca で設計書6件の承認結果を確認する · 0:24](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@52f5705/media/0.3.6/orca-review.mp4)

<details>
<summary>動画を再生 · 1:28</summary>

https://github.com/user-attachments/assets/d15e1fc7-c15a-4aca-8ffd-9367d4141a1e

[スマホ版 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-orca.mp4) · [横長版 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-orca.mp4)

</details>

### [Antigravity のターミナル](#antigravity-のターミナル)

<details>
<summary>動画を再生 · 1:28</summary>

https://github.com/user-attachments/assets/1931240d-b4cb-4340-8766-ab71c1f32c3a

[スマホ版 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-antigravity.mp4) · [横長版 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-antigravity.mp4)

</details>

### [回答とメッセージ送信](#回答とメッセージ送信)

<details>
<summary>動画を再生 · 0:22</summary>

https://github.com/user-attachments/assets/470144cc-05af-4c45-b9d6-137bb495ba3c

[スマホ版 0:22](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-fix.mp4) · [横長版 0:18](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-fix.mp4)

</details>

<details>
<summary>3 つの画面を比較する</summary>

## [画面例](#画面例)

読書会の本棚に名前を付ける例です。接続したマシンの Antigravity で Vision が動き、Kana が **The Nightstand** と提案します。プラグインの起動には Claude Code へのアクセスが必要です。Kana への直接送信には選択したランタイムを使います。

### [ターミナルの Claude Code](#ターミナルの-claude-code)

![Tide テーマを使ったターミナル](media/terminal.png)

### [Claude Desktop の Code タブ](#claude-desktop-の-code-タブ)

Code タブでプラグインをインストールしたローカルフォルダーを開き、`/kana` を実行します。自分のワークスペースを選んで **Vision** を開きます。

![同じ会話を Claude Desktop で開いた例](media/desktop.png)

### [Orca の Claude Code](#orca-の-claude-code)

Orca のターミナルで Matrix テーマを使った例です。送信後に入力欄が空になり、右側に返信が届きます。この画面は 0.2.0 の開発版です。現在は専用の入力欄と Sources も使えます。

![送信後に入力欄が空になり、Kana が返信する様子](media/orca.gif)

</details>

## [困ったとき](#困ったとき)

- **一覧が空の場合**は `/kana setup` を実行します。マシンが使える場合は **New workspace** を選びます。既存のものが見つからなければ `/mcp` で接続先とアカウントを確認してください。
- **マシンが使えない場合**は **Wake or connect** でマシンを接続または起動し、**Recheck machines** を押します。
- **フックによるブロックが表示された場合**は再送前にペインを確認します。次回は[ペインの入力欄](#メッセージの送信)を使います。
- **Kana での確認を求められた場合**は同じアカウントで[承認画面](#承認)を開き、ペインを更新します。
- 作成中に接続が切れた場合は **Retry the same request** で同じリクエストを再送します。最初からやり直す場合は **Stop retrying and check workspaces** を選び、すでに作成されていないか確認してください。

## [更新と削除](#更新と削除)

Kana を使っているフォルダーで、ターミナルから次のコマンドを実行します。

```sh
claude plugin marketplace update kanaeru-cc-marketplace
claude plugin update kana@kanaeru-cc-marketplace
```

開いている Claude Code の各セッションで `/reload-plugins` を実行し、Kana の **更新** を押します。古い表示のままの場合は、そのセッションを再起動してください。フォルダーによってバージョンが違う場合は、各フォルダーで `/plugin` を開き、インストール先のスコープを確認してください。

削除するには `claude plugin uninstall kana@kanaeru-cc-marketplace` を実行します。

[ドキュメント](https://docs.kanaeru.ai) · [先頭へ](#kana-for-claude-code) · [サポート](https://www.kanaeru.ai/contact) · [プライバシー](https://app.kanaeru.ai/privacy) · [利用規約](https://app.kanaeru.ai/legal/terms) · [ライセンス](LICENSE)
