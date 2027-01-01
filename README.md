# Kana for Claude Code

**English** · [日本語](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md)

Plan work, answer Kana’s questions and review Blueprints beside your Claude Code conversation. For example, open Claude Code in your terminal and let Kana work on a cloud machine running Antigravity.

[Install](#get-started) · [Dedicated MCP](#dedicated-server) · [Videos](#videos) · [Help](#troubleshooting)

## [Get started](#get-started)

Use Claude Code with mod support. Choose **one** terminal command below, then [open Kana](#open-kana). Already installed? [Change your server](#change-your-server) or go straight to your workspace.

### [Standard setup](#standard-setup)

Use this if you [sign in at app.kanaeru.ai](https://app.kanaeru.ai/login). If your organization gave you a private MCP URL, skip to [Dedicated server](#dedicated-server).

```sh
claude plugin install kana \
  --marketplace kanaerulabs/kanaeru-cc-marketplace \
  --config mcp_url=https://api.kanaeru.ai/mcp/client \
  --config server=auto \
  --config language=auto
```

### [Dedicated server](#dedicated-server)

For a **single-tenant** workspace, take your Kana web address, remove everything after the hostname and add `/orc/mcp/client`.

| Example | Address |
| --- | --- |
| Kana in your browser | `https://team.example.com/login` |
| **Kana MCP URL** | `https://team.example.com/orc/mcp/client` |

Replace `team.example.com` with your own hostname. If your organization gave you a separate MCP endpoint, use that exact URL instead. [Already installed? Change your server](#change-your-server).

Run this block in a macOS or Linux terminal. At the `Kana MCP URL` prompt, paste the address and press Enter. Check the destination first. Keep it private and leave out credentials, query strings and fragments. See [Connections and privacy](#connections-and-privacy).

```sh
printf "Kana MCP URL: " &&
IFS= read -r KANA_MCP_URL &&
claude plugin install kana \
  --marketplace kanaerulabs/kanaeru-cc-marketplace \
  --config mcp_url="${KANA_MCP_URL:?}" \
  --config server=auto \
  --config language=auto
```

### [Change your server](#change-your-server)

Already installed? In Claude Code, run `/plugin`, select **Kana** and open **Configure**.

1. Paste the full endpoint into **Kana MCP URL**.
2. Set **Existing MCP server name** to `auto`. Save and restart Claude Code.
3. In `/mcp`, check the destination before signing in. If it’s wrong, stop and check the URL with your administrator.

If your administrator already set up a named connection in `/mcp`, you can use its name instead. Keep the default URL in that case.

### [Connections and privacy](#connections-and-privacy)

Claude Code can connect before the plugin loads. A dedicated URL keeps the pane on that connection and skips shared workspace and translation caches. With the default URL, Claude Code saves your last workspace and recent chat excerpts locally. The pane polls for updates. Only install trusted plugins and open interactive mockups from workspaces you trust.

<details>
<summary>Local processes, permissions and MCP calls</summary>

#### [What runs locally](#what-runs-locally)

The mod registers the Kana command and handles messages that start with `@kana`. It sends the message and the selected workspace and session identifiers through Claude Code’s configured Kana MCP connection. It reads sessions, questions, reviews, and sources from that connection. Source searches send your query or URL to Kana. You choose when to start Vision, attach a source, answer a question or prepare a decision. The mod filters decision tools to keep those actions under your control. It reads the terminal draft after a successful send so it can clear the delivered message.

For in-pane mockups, the plugin sends HTML directly to a sandboxed frame in local Chromium through a private pipe. It creates no HTML file. The launcher uses `/bin/sh` and `/usr/bin/mktemp` to create a private temporary profile and removes it with `/bin/rm` when the browser exits.

On macOS, choosing **Open the working screens in your browser** saves an HTML copy in the plugin data folder and opens it with `/usr/bin/open`. That copy stays on disk. Updating also leaves files saved by older versions in place. The pane reads its icon from the included PNG. Use the web app for account setup, provider authorization and machine administration.

#### [When the pane calls tools](#when-the-pane-calls-tools)

These tools use the selected Kana MCP connection. Claude Code handles authentication. The plugin reads the plugin data folder path from the hook environment. The local preview process creates its own temporary browser profile.

| Trigger | MCP calls |
| --- | --- |
| Inbox | `kanaeru_read_human_inbox` for the loaded workspaces |
| Setup, machine selection or source search | `kanaeru_get_workspace_creation_context`, `kanaeru_list_context_sources` |
| Open, refresh, restore or poll a workspace | `kanaeru_list_conversations`, `kanaeru_read_workspace_overview`, `kanaeru_list_sessions`, `kanaeru_list_session_messages`, `kanaeru_list_understanding_gaps`, `kanaeru_get_contextual_ui`, `kanaeru_read_app_capabilities` |
| Inspect work, questions or a Blueprint | `kanaeru_read_task`, `kanaeru_read_outcome`, `kanaeru_list_outcome_tasks`, `kanaeru_prepare_question_round`, `kanaeru_open_artifact`, `kanaeru_render_blueprint_artifact` |
| Review Journey cards | `kanaeru_read_review`, `kanaeru_read_review_screen`, `kanaeru_prepare_review_decision`, `kanaeru_submit_review_decision` |
| Start a workspace or attach a source | `kanaeru_create_workspace`, `kanaeru_attach_context_source` |
| Send, reply or follow a response | `kanaeru_send_message`, `kanaeru_answer_question_round`, `kanaeru_answer_understanding_gap`, `kanaeru_wait_for_response`. After the last open question, the pane can tell the selected Outcome session that you answered. |
| Request a decision | `kanaeru_prepare_human_action`, `kanaeru_prepare_blueprint_approval`. The pane uses `kanaeru_approve_blueprint` when supported. The plugin calls `kanaeru_submit_human_action` only if a server supplies a private submission ticket. |

The `tool.offer` and `tool.call` hooks hide and deny human decision tools for the model. Kana’s `mcp.call` hook rejects calls from other plugins while it is active. Claude Code plugins can share a signed-in MCP connection. The server can identify your account and a plugin request, but cannot verify which plugin sent it or whether you clicked. Only enable plugins you trust. After a Kana message or answer, the `tool.call` hook refreshes the chat. The `prompt.submit` hook routes messages that start with `@kana`. Normal prompts continue to Claude.

</details>

## [Open Kana](#open-kana)

1. Start a fresh Claude Code session. In Claude Desktop, open a local folder in the **Code** tab.
2. Run `/mcp`. Check **Kanaeru** and sign in with your invited account if prompted.
3. Run `/kana setup`. Look for a ready machine and runtime. If none appear, choose **Wake or connect**, then **Recheck machines** in the pane.

**At “Pick a workspace”?** Choose one of these paths.

- **New to Kana** — Click **New workspace** or run `/kana new`. Enter a **Vision title** and describe your goal in **Vision description**. Select a machine, runtime and model or keep automatic selection. Click **Create workspace and start Vision**. Open **Vision** and answer Kana’s first question.
- **Returning** — Run `/kana`. Use **Name** to search existing workspaces, then select a workspace and session.

To change the pane language, open [Pane language](#pane-language). For a tour of the sessions, run `/kana guide`.

## [What happens after you start](#what-happens-after-you-start)

The right pane shows a session guide as soon as you start a new workspace. Run `/kana guide` to read it again, even before sign-in. Each session has its own conversation. Choose the session in the pane before you send a message.

- **Vision** starts with your description. Answer Kana’s questions and agree on a roadmap.
- **Refinement** is optional. Return to it whenever priorities change. For example, ask Kana to move invitations ahead of search or split a large item into smaller Outcomes.
- **Planning and Review** focus on one Outcome. Inspect the tasks, user journeys and Blueprints. Answer open questions before you approve execution.
- **Execution** shows progress on the tasks. Kana may ask for a decision.
- **Delivery and Retro** let you inspect the result, review what happened and choose what to improve next.

<details>
<summary>See the session guide and workspace form</summary>

![The session guide and the new workspace form in Claude Code](media/guide.png)

</details>

## [Using the pane](#using-the-pane)

### [Send a message](#send-a-message)

In Claude Desktop, type directly in the **@kana** field in the pane. In a terminal, you can also run `/kana send <your message>`. Both send to the selected session without a Claude model turn.

<details>
<summary>Why Claude Desktop can show “Prompt blocked by a hook”</summary>

The main Claude prompt also accepts `@kana <your message>`. The mod stops that prompt from reaching Claude. Claude Desktop can show “Prompt blocked by a hook” even when Kana received it. Look for your message in the pane before retrying. The terminal clears a delivered message if you have not edited it.

</details>

### [Pick up where you left off](#pick-up-where-you-left-off)

- Run `/kana inbox` to see open questions and understanding gaps across the loaded workspaces. Open a card to read its session. Use **Read more** and **Inbox** to check more workspaces. Review decisions in their own session.
- Press **Answer Kana** in Desktop to scroll to the question and its choices. Your direct message appears as soon as you send it. The pane keeps unsent text separately for each session while Claude Code stays open. **New reply** takes you to the latest messages.

### [Review one Journey](#review-one-journey)

In Planning or Review, open **Outcome** to see the goal and its Blueprints. **Questions** shows what still needs an answer. **Tasks** groups Journey cards by Task. Background checks stay in the Review session so you can follow the work in one place.

1. Choose a Task. Select **Enlarge** on a Journey card to browse its screens.
   - In terminals such as Orca and Antigravity, the pane draws the layout with text and controls. **Show screenshot** displays the original image if the terminal supports inline images.
   - In Claude Desktop, open the UX mockup Blueprint to try the prototype. Click inside the image or use the controls below it. If you see **Restart preview** after a reload, select it to start the mockup from its first screen.
2. Select **Look inside** to check requirements, steps and scenarios. Expand **Under the hood** to browse related Blueprint diagrams inline. Select a name to open the full revision. **Back to the Journey** returns you to the same card.
3. If Kana asks you to **Confirm Journey list**, check that the Task includes the right Journeys. This records the list only.
4. Choose **Approve** on a card to approve just that Journey. To request a change, flag a scenario or write a note and choose **Send back**.

On supported servers, the pane saves each decision under your signed-in account. Starting execution requires a separate decision. If a card changes while you review it, refresh and check the new revision.

### [Review a decision](#review-a-decision)

Use the button in **Waiting on you** to jump to the exact question or decision. Select **↑ Back to top** to return to the start.

Press **Review Architecture** or another Blueprint in **Waiting on you**. The pane opens that Blueprint directly. Check the title and version. **Back to the session** returns you to Planning or Review. Opening a Blueprint leaves it pending.

- **Blueprints** — Check the title and version, then press **Approve** once. If your server supports in-pane Blueprint approvals, Kana records that revision under your signed-in account and shows **Approved**. Execution stays pending.
- **Read-only summary** — Claude Code could only load part of this Blueprint. Open the full revision in Kana to review and approve it. A summary cannot be approved.
- **Roadmap items and Task breakdown** — On supported servers, review the details and approve in the pane with your signed-in account.
- **Whole-Task approval** — If you see **Approve Task journeys**, that action covers every Journey in this revision. Follow the private link, check the full list, confirm with the same account and press **Refresh** in the pane.
- **Confirm chore scope** — The chore workflow skips some planning and review steps. Open the browser link, confirm the scope with the same account, then press **Refresh** in the pane.
- **Execution** — Confirm in the browser with the same account when prompted. Check the runtime before approving execution, which can start work.
- **Local delivery and Retro** — Open the same Outcome in the Kana web app. Review the delivery and sign off there. Choose **Start retrospective** to start Retro, or **Finish outcome** if the Outcome skips Retro. The pane cannot sign off local delivery or start Retro.

**Seeing “Kana did not prepare this decision” after a server update?** Refresh the review. If the same message returns or an approval tool is missing, start a new Claude Code session. Run `/kana` and reopen the same workspace and Kana session. Claude Code can keep an old tool list after a server update. Check the decision status and press **Approve** again only if it is still pending.

If you see **Confirm in your browser**, the decision is still pending. This can also happen for Blueprints on older or dedicated servers. Keep the link private. If the link expires or your server has been updated, select **Refresh review**. Check the latest revision before approving. Refreshing alone cannot approve it. If you see **Review in Kana**, open the same session in the web app. After confirming, press **Refresh** in the pane.

Use `/kana decide` to list pending decisions and `/kana refresh` to reload the view. Commands cannot approve decisions.

### [Context sources](#context-sources)

Use **+ Sources** in a new Vision or **Sources** in an open session. Choose a connected service and item type. Search by name or enter an HTTPS URL. Review the source and its access mode. A snapshot is the default. Choose live updates only if you want Kana to record future changes from a supported source.

**Add to Vision** includes the source when you create the workspace. **Attach to this session** adds it immediately to the selected session. Connect new services in Kana’s web settings. If a connection drops during attachment, open **Sources** before trying again.

- In **Sources**, use **Manage connections** for authentication. Then select **Check sources**. **Retry search** repeats the last search. Source status and sync times appear when available.
- **Attach files in Kana** opens the selected session in the web app. Add files there. The pane does not read files from your computer for a message.

### [Choose where Kana runs](#choose-where-kana-runs)

Open Claude Code in any supported terminal. For example, use an Orca terminal tab and select Antigravity on your connected machine. Send a message in the **@kana** field on the right. Antigravity runs the session and Kana’s reply appears beside your Claude conversation.

**Change the runtime for your next message.** Open **Runtime** next to **Sources**, choose a ready runtime and send a message to **@kana**. You keep the same session and history. **Cancel** keeps your current runtime.

You can switch on the current machine during Planning, Review, Refinement, Task Planning, Task Execution, Retro and Koa. Vision also lets you change machines. If Kana is replying, wait for the reply. For a paused or completed session, the pane explains why you can’t switch. Open the active session to change its runtime. If your server doesn’t support switching yet, the pane tells you before you send.

<details>
<summary>See where your message and Kana’s reply appear</summary>

![An annotated @kana message, reply and Antigravity runtime in Claude Code inside Orca](media/orca-annotated.png)

</details>

<details>
<summary>Switch machines without starting over</summary>

To switch machines in an active Vision, select **Runtime** and choose a runtime under the machine name. Review what Kana can restore. If the previous machine is offline, work after its last checkpoint may stay there. Select **Continue with available history** only if you accept that limit. Send your next message to switch. **Cancel** keeps the current machine and your draft. If your server doesn’t support switching in the pane, open the same Vision in Kana. Use **Change machines in this session in Kana** if the link appears. You can keep your workspace.

</details>

Use a recent Claude Code version with mod support. Tested with Claude Code 2.1.358 on macOS. Fullscreen terminal layout docks the pane beside the chat. The main screen layout shows the pane inline. Close an Orca sidebar for more room.

## [Customize the pane](#customize-the-pane)

### [Pane language](#pane-language)

In `/plugin`, configure Kana and set **Pane language** to `ja` for Japanese or `en` for English. Restart Claude Code. The default, `auto`, uses English. Japanese translation sends pane text to Claude and uses your Claude allowance. Check the original before approving a decision.

### [Terminal colors](#terminal-colors)

Run `/kana theme` to see your current palette. Changes apply to the Kana pane and persist across sessions.

| Command | Palette |
| --- | --- |
| `/kana theme default` | Balanced colors for light and dark terminals |
| `/kana theme tide` | Aqua and blue on dark backgrounds |
| `/kana theme iris` | Violet and rose on dark backgrounds |
| `/kana theme matrix` | Green on dark backgrounds with distinct warning and error colors |

<a id="watch-the-walkthroughs"></a>

## [Videos](#videos)

Watch installation through Planning in the player, or choose Wide for the full window. All four walkthroughs use the same staging example, Pebble Timer. The Antigravity video shows Claude Code in its terminal. Sign-in details are omitted. Approvals in these recordings used the Kana CLI.

### [Terminal](#terminal)

[Jump from a notification to the exact review · 0:14](media/0.3.13/terminal-review.mp4)

This recording shows the notification jump in 0.3.13. For individual approvals, use [Journey cards](#review-one-journey). Whole-Task approvals require browser confirmation.

![The notification opens the exact review and the pane confirms the saved decision](media/0.3.13/terminal-review.gif)

<details>
<summary>Watch here · 1:37</summary>

https://github.com/user-attachments/assets/180393e1-0f84-451a-a049-16df9e6cb063

[Portrait 1:37](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-terminal.mp4) · [Wide 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-terminal.mp4)

</details>

### [Desktop walkthrough](#desktop-walkthrough)

[Watch four Blueprint approvals in the Desktop pane · 0:41](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@5481508/media/0.3.6/desktop-review.mp4)

<details>
<summary>Watch here · 1:34</summary>

https://github.com/user-attachments/assets/eb110b0a-0216-427e-ad16-07ef5e18a0a8

[Portrait 1:34](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-desktop.mp4) · [Wide 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-desktop.mp4)

</details>

### [Orca](#orca)

[Check six saved Blueprint approvals in Orca · 0:24](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@52f5705/media/0.3.6/orca-review.mp4)

<details>
<summary>Watch here · 1:28</summary>

https://github.com/user-attachments/assets/d15e1fc7-c15a-4aca-8ffd-9367d4141a1e

[Portrait 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-orca.mp4) · [Wide 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-orca.mp4)

</details>

### [Antigravity terminal](#antigravity-terminal)

<details>
<summary>Watch here · 1:28</summary>

https://github.com/user-attachments/assets/1931240d-b4cb-4340-8766-ab71c1f32c3a

[Portrait 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-antigravity.mp4) · [Wide 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-antigravity.mp4)

</details>

### [Answer and send](#answer-and-send)

<details>
<summary>Watch here · 0:22</summary>

https://github.com/user-attachments/assets/470144cc-05af-4c45-b9d6-137bb495ba3c

[Portrait 0:22](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-fix.mp4) · [Wide 0:18](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-fix.mp4)

</details>

<details>
<summary>Compare screenshots of the same session</summary>

## [See the same session in three places](#see-the-same-session-in-three-places)

In this example a book club asks Kana to name its shared shelf. Claude Code hosts the pane. Antigravity runs the Vision session on a connected machine. Kana suggests **The Nightstand**. Direct Kana messages use the selected runtime. You still need Claude Code access to load the plugin.

### [Claude Code in a terminal](#claude-code-in-a-terminal)

![Moonlit Books in the Claude Code terminal with the Tide palette](media/terminal.png)

### [Claude Desktop](#claude-desktop)

In the Code tab, open a local folder with the plugin installed. Run `/kana`, select your workspace and open **Vision**.

![The same conversation open in the Code tab of Claude Desktop](media/desktop.png)

### [Claude Code in Orca](#claude-code-in-orca)

Use a terminal tab in Orca. The recording shows the Matrix theme. Watch the message move into the pane and the prompt clear. The captures show an earlier build of 0.2.0. The release also includes the direct message field and Sources.

![A delivered message clears from the prompt as Kana answers](media/orca.gif)

</details>

## [Troubleshooting](#troubleshooting)

- **The workspace list is empty.** Run `/kana setup`. If it lists an available machine and runtime, select **New workspace**. If you expected to see an existing workspace, check the server and account in `/mcp`.
- **No machine is ready.** Select **Wake or connect**, then **Recheck machines**. You can keep your Vision text and sources.
- **Claude Desktop says a hook blocked your prompt.** Check the Kana pane before sending again. For future messages, use the [@kana field](#send-a-message) in the pane.
- **The pane asks you to review in Kana.** [Open the decision](#review-a-decision) with the same account, then refresh the pane.
- If the connection drops during creation, choose **Retry the same request**. Kana reuses the original request ID. To start over, choose **Stop retrying and check workspaces** and look for the workspace first.

## [Update or remove](#update-or-remove)

Run these commands in your terminal from the folder where you use Kana.

```sh
claude plugin marketplace update kanaeru-cc-marketplace
claude plugin update kana@kanaeru-cc-marketplace
```

In each open Claude Code session, run `/reload-plugins` and select **Refresh** in Kana. If the old pane remains, restart that session. If different folders show different versions, check the installation scope in `/plugin` in each folder.

To remove Kana, run `claude plugin uninstall kana@kanaeru-cc-marketplace`.

[Documentation](https://docs.kanaeru.ai) · [Back to top](#kana-for-claude-code) · [Support](https://www.kanaeru.ai/contact) · [Privacy](https://app.kanaeru.ai/privacy) · [Terms](https://app.kanaeru.ai/legal/terms) · [License](LICENSE)
