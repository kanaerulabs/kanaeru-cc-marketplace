# Kana for Claude Code

**English** · [日本語](https://github.com/kanaerulabs/kanaeru-cc-marketplace/blob/main/README.ja.md)

**Turn an idea into a plan without leaving Claude Code.** Open Kana in the side pane, answer questions about your Vision and follow each Outcome into planning.

[Install](https://github.com/kanaerulabs/kanaeru-cc-marketplace#get-started) · [Videos](https://github.com/kanaerulabs/kanaeru-cc-marketplace#videos) · [Help](https://github.com/kanaerulabs/kanaeru-cc-marketplace#troubleshooting)

**Seeing “Pick a workspace” for the first time?** Run `/kana setup` in the Claude Code prompt. Once a machine is ready, click **New workspace** or run `/kana new`. The **Name** field searches existing workspaces.

## [Get started](https://github.com/kanaerulabs/kanaeru-cc-marketplace#get-started)

**Have a dedicated Kana server?** Start with [Connections and privacy](https://github.com/kanaerulabs/kanaeru-cc-marketplace#connections-and-privacy). Use your organization’s app to sign in and connect your machine.

1. [Sign in to Kana](https://app.kanaeru.ai/login) with your invited account and finish onboarding.
2. In a terminal, run these commands.

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace
```

3. Start a new Claude Code session and run `/kana setup`. If prompted, run `/mcp`, choose **Kanaeru** and sign in with the same account. Run `/kana setup` again.
4. If no runtime is ready, [connect a machine](https://app.kanaeru.ai/machine-connect) or wake your managed machine. Run `/kana setup` to check which runtimes are available.
5. Run `/kana new` or click **New workspace**. Enter your workspace name in **Vision title** and what you want to achieve in **Vision description**. Choose a machine, runtime and model or use automatic selection. Press **Create workspace and start Vision**.
6. Open **Vision** to see Kana’s first question. Choose an answer or type in the **@kana** field on the right.

**Already have a workspace?** Run `/kana` and type part of its name into **Name**. Select the matching workspace and the session you want.

The default connection uses `https://api.kanaeru.ai/mcp/client`. Sign in through your browser and keep tokens out of chat. [Read the Kanaeru docs](https://docs.kanaeru.ai).

<a id="watch-the-walkthroughs"></a>

## [Videos](https://github.com/kanaerulabs/kanaeru-cc-marketplace#videos)

The videos use a sample workspace called **Pebble Timer** and show each step from installation to Planning. Choose a player below or open the wide version for the full window. The four walkthroughs share a staging workspace. We omitted sign-in details and completed the approvals with the Kana CLI. The Antigravity walkthrough shows Claude Code in its terminal.

### [Terminal](https://github.com/kanaerulabs/kanaeru-cc-marketplace#terminal)

https://github.com/user-attachments/assets/180393e1-0f84-451a-a049-16df9e6cb063

[Portrait 1:37](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-terminal.mp4) · [Wide 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-terminal.mp4)

### [Desktop walkthrough](https://github.com/kanaerulabs/kanaeru-cc-marketplace#desktop-walkthrough)

https://github.com/user-attachments/assets/eb110b0a-0216-427e-ad16-07ef5e18a0a8

[Portrait 1:34](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-desktop.mp4) · [Wide 1:25](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-desktop.mp4)

### [Orca](https://github.com/kanaerulabs/kanaeru-cc-marketplace#orca)

https://github.com/user-attachments/assets/d15e1fc7-c15a-4aca-8ffd-9367d4141a1e

[Portrait 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-orca.mp4) · [Wide 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-orca.mp4)

### [Antigravity terminal](https://github.com/kanaerulabs/kanaeru-cc-marketplace#antigravity-terminal)

https://github.com/user-attachments/assets/1931240d-b4cb-4340-8766-ab71c1f32c3a

[Portrait 1:28](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-antigravity.mp4) · [Wide 1:19](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-antigravity.mp4)

### [Answer and send](https://github.com/kanaerulabs/kanaeru-cc-marketplace#answer-and-send)

https://github.com/user-attachments/assets/470144cc-05af-4c45-b9d6-137bb495ba3c

[Portrait 0:22](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/phone/kana-fix.mp4) · [Wide 0:18](https://cdn.jsdelivr.net/gh/kanaerulabs/kanaeru-cc-marketplace@c993ed1/media/0.3.1/wide/kana-fix.mp4)

## [Choose where Kana runs](https://github.com/kanaerulabs/kanaeru-cc-marketplace#choose-where-kana-runs)

Open Claude Code in any supported terminal. For example, use an Orca terminal tab and select Antigravity on your connected machine. Send a message in the **@kana** field on the right. Antigravity runs the session and Kana’s reply appears beside your Claude conversation.

![An annotated @kana message, reply and Antigravity runtime in Claude Code inside Orca](media/orca-annotated.png)

To switch machines in an active Vision, select **Runtime** and choose a runtime under the machine name. Review what Kana can restore. If the previous machine is offline, work after its last checkpoint may stay there. Select **Continue with available history** only if you accept that limit. Send your next message to switch. **Cancel** keeps the current machine and your draft. If your server doesn’t support switching in the pane, open the same Vision in Kana. Use **Change machines in this session in Kana** if the link appears. You can keep your workspace.

Use a recent Claude Code version with mod support. Tested with Claude Code 2.1.358 on macOS. Fullscreen terminal layout docks the pane beside the chat. The main screen layout shows the pane inline. Close an Orca sidebar for more room.

## [What happens after you start](https://github.com/kanaerulabs/kanaeru-cc-marketplace#what-happens-after-you-start)

The right pane shows a session guide as soon as you start a new workspace. Run `/kana guide` to read it again, even before sign-in. Each session has its own conversation. Choose the session in the pane before you send a message.

![The session guide and the new workspace form in Claude Code](media/guide.png)

- **Vision** starts with your description. Answer Kana’s questions and agree on a roadmap.
- **Refinement** is optional. Return to it whenever priorities change. For example, ask Kana to move invitations ahead of search or split a large item into smaller Outcomes.
- **Planning and Review** focus on one Outcome. Inspect the tasks, user journeys and Blueprints. Answer open questions before you approve execution.
- **Execution** shows progress on the tasks. Kana may ask for a decision.
- **Delivery and Retro** let you inspect the result, review what happened and choose what to improve next.

If the connection drops during creation, choose **Retry the same request**. Kana reuses the original request ID. To start over, choose **Stop retrying and check workspaces** and look for the workspace first.

## [Send a message](https://github.com/kanaerulabs/kanaeru-cc-marketplace#send-a-message)

In Claude Desktop, type directly in the **@kana** field in the pane. In a terminal, you can also run `/kana send <your message>`. Both send to the selected session without a Claude model turn.

The main Claude prompt also accepts `@kana <your message>`. The mod stops that prompt from reaching Claude. Claude Desktop can show “Prompt blocked by a hook” even when Kana received it. Look for your message in the pane before retrying. The terminal clears a delivered message if you have not edited it.

## [Pick up where you left off](https://github.com/kanaerulabs/kanaeru-cc-marketplace#pick-up-where-you-left-off)

- Run `/kana inbox` to see open questions and understanding gaps across the loaded workspaces. Open a card to read its session. Use **Read more** and **Inbox** to check more workspaces. Review decisions in their own session.
- Press **Answer Kana** in Desktop to bring the choices to the top of the pane. Your direct message appears as soon as you send it. The pane keeps unsent text separately for each session while Claude Code stays open. **New reply** takes you to the latest messages.
- If a machine is missing, select **Wake or connect**. Return and press **Recheck machines**. This keeps your Vision text and sources. If your choice becomes unavailable, select an agent again.
- In **Sources**, use **Manage connections** for authentication. Then select **Check sources**. **Retry search** repeats the last search. Source status and sync times appear when available.
- **Attach files in Kana** opens the selected session in the web app. Add files there. The pane does not read files from your computer for a message.

## [Context sources](https://github.com/kanaerulabs/kanaeru-cc-marketplace#context-sources)

Use **+ Sources** in a new Vision or **Sources** in an open session. Choose a connected service and item type. Search by name or enter an HTTPS URL. Review the source and its access mode. A snapshot is the default. Choose live updates only if you want Kana to record future changes from a supported source.

**Add to Vision** includes the source when you create the workspace. **Attach to this session** adds it immediately to the selected session. Connect new services in Kana’s web settings. If a connection drops during attachment, open **Sources** before trying again.

## [See the same session in three places](https://github.com/kanaerulabs/kanaeru-cc-marketplace#see-the-same-session-in-three-places)

In this example a book club asks Kana to name its shared shelf. Claude Code hosts the pane. Antigravity runs the Vision session on a connected machine. Kana suggests **The Nightstand**. Direct Kana messages use the selected runtime. You still need Claude Code access to load the plugin.

### [Claude Code in a terminal](https://github.com/kanaerulabs/kanaeru-cc-marketplace#claude-code-in-a-terminal)

![Moonlit Books in the Claude Code terminal with the Tide palette](media/terminal.png)

### [Claude Desktop](https://github.com/kanaerulabs/kanaeru-cc-marketplace#claude-desktop)

In the Code tab, open a local folder with the plugin installed. Run `/kana`, select your workspace and open **Vision**.

![The same conversation open in the Code tab of Claude Desktop](media/desktop.png)

### [Claude Code in Orca](https://github.com/kanaerulabs/kanaeru-cc-marketplace#claude-code-in-orca)

Use a terminal tab in Orca. The recording shows the Matrix theme. Watch the message move into the pane and the prompt clear. The captures show an earlier build of 0.2.0. The release also includes the direct message field and Sources.

![A delivered message clears from the prompt as Kana answers](media/orca.gif)

## [Pane language](https://github.com/kanaerulabs/kanaeru-cc-marketplace#pane-language)

In `/plugin`, configure Kana and set **Pane language** to `ja` for Japanese or `en` for English. Restart Claude Code. The default, `auto`, uses English. Japanese translation sends pane text to Claude and uses your Claude allowance. Check the original before approving a decision.

## [Terminal colors](https://github.com/kanaerulabs/kanaeru-cc-marketplace#terminal-colors)

Run `/kana theme` to see your current palette. Changes apply to the Kana pane and persist across sessions.

| Command | Palette |
| --- | --- |
| `/kana theme default` | Balanced colors for light and dark terminals |
| `/kana theme tide` | Aqua and blue on dark backgrounds |
| `/kana theme iris` | Violet and rose on dark backgrounds |
| `/kana theme matrix` | Green on dark backgrounds with distinct warning and error colors |

## [Review a decision](https://github.com/kanaerulabs/kanaeru-cc-marketplace#review-a-decision)

Press **Review Architecture** or another Blueprint in **Waiting on you**. The pane opens that Blueprint directly. Check the title and version. **Back to the session** returns you to Planning or Review. Opening a Blueprint leaves it pending.

Check the revision and any runtime shown before you press **Approve**. Approving a Blueprint leaves execution pending. Approving execution or starting Retro can start work on the displayed runtime.

- **Pane approval enabled** — One click records your decision through the signed-in Kana connection. Wait for the receipt before moving on.
- **Confirm in your browser** — The decision is still pending. Open the private link, confirm with the same account within ten minutes and press **Refresh** in the pane. Keep the link private.
- **Review in Kana** — Open the same session on your organization’s Kana server and review the current details there.

Use `/kana decide` to list pending decisions and `/kana refresh` to reload the view. Commands cannot approve decisions.

## [Troubleshooting](https://github.com/kanaerulabs/kanaeru-cc-marketplace#troubleshooting)

- **The workspace list is empty.** Run `/kana setup`. If it lists an available machine and runtime, select **New workspace**. If you expected to see an existing workspace, check the server and account in `/mcp`.
- **No machine is ready.** [Connect or wake a machine](https://app.kanaeru.ai/machine-connect), then select **Recheck machines** in the new workspace form.
- **Claude Desktop says a hook blocked your prompt.** Check the Kana pane before sending again. For future messages, use the [@kana field](https://github.com/kanaerulabs/kanaeru-cc-marketplace#send-a-message) in the pane.
- **The pane asks you to review in Kana.** [Open the decision](https://github.com/kanaerulabs/kanaeru-cc-marketplace#review-a-decision) with the same account, then refresh the pane.

## [Connections and privacy](https://github.com/kanaerulabs/kanaeru-cc-marketplace#connections-and-privacy)

The default Kana MCP URL is `https://api.kanaeru.ai/mcp/client`. For a dedicated server, get the full HTTPS URL including the path from your administrator. Keep it private. Check the destination before saving it. Claude Code can connect before the plugin loads. Never include credentials, a query or a fragment.

**Already installed?** Open `/plugin` and configure Kana. Paste the URL into **Kana MCP URL** and leave **Existing MCP server name** on `auto`. If you already have a named connection, keep the default URL and enter that name instead.

**Installing for the first time?** If your shell has the address in `KANA_MCP_URL`, use these commands.

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace --config mcp_url="${KANA_MCP_URL:?Set KANA_MCP_URL first}" --config server=auto
```

Restart Claude Code. Verify the destination and sign in with `/mcp`, then run `/kana setup`. A dedicated URL keeps the pane on that connection and skips the shared workspace and translation caches.

With the default URL, Claude Code keeps the last workspace selection and recent chat excerpts locally. The pane polls the connected server for updates.

Mockup Blueprints can run generated HTML in a sandboxed frame in a separate local Chromium profile. Large or unsupported mockups can fall back to an outline. Only open working screens from workspaces you trust. Only install trusted plugins.

### [What runs locally](https://github.com/kanaerulabs/kanaeru-cc-marketplace#what-runs-locally)

The mod registers the Kana command and handles messages that start with `@kana`. It sends the message and the selected workspace and session identifiers through Claude Code’s configured Kana MCP connection. It reads sessions, questions, reviews, and sources from that connection. Source searches send your query or URL to Kana. You choose when to start Vision, attach a source, answer a question or prepare a decision. The mod filters decision tools to keep those actions under your control. It reads the terminal draft after a successful send so it can clear the delivered message.

For interactive mockups, the mod looks for a local Chromium browser. It writes HTML previews in the plugin data folder and starts a local browser process through `/bin/sh`. It uses the browser’s debugging pipe to show the preview and relay interactions. On macOS, `/usr/bin/open` opens an HTML preview. When the browser exits, `/bin/rm` removes its temporary profile. The pane reads its icon from the PNG included in the plugin. Use the web app for account setup, provider authorization and machine administration.

### [When the pane calls tools](https://github.com/kanaerulabs/kanaeru-cc-marketplace#when-the-pane-calls-tools)

These tools use the selected Kana MCP connection. Claude Code handles authentication. The plugin reads the plugin data folder path from the hook environment. The local preview process receives a temporary browser profile path.

| Trigger | MCP calls |
| --- | --- |
| Inbox | `kanaeru_read_human_inbox` for the loaded workspaces |
| Setup, machine selection or source search | `kanaeru_get_workspace_creation_context`, `kanaeru_list_context_sources` |
| Open, refresh, restore or poll a workspace | `kanaeru_list_conversations`, `kanaeru_read_workspace_overview`, `kanaeru_list_sessions`, `kanaeru_list_session_messages`, `kanaeru_list_understanding_gaps`, `kanaeru_get_contextual_ui`, `kanaeru_read_app_capabilities` |
| Inspect work, questions or a Blueprint | `kanaeru_read_task`, `kanaeru_read_outcome`, `kanaeru_list_outcome_tasks`, `kanaeru_prepare_question_round`, `kanaeru_open_artifact`, `kanaeru_render_blueprint_artifact` |
| Start a workspace or attach a source | `kanaeru_create_workspace`, `kanaeru_attach_context_source` |
| Send, reply or follow a response | `kanaeru_send_message`, `kanaeru_answer_question_round`, `kanaeru_answer_understanding_gap`, `kanaeru_wait_for_response`. After the last open question, the pane can tell the selected Outcome session that you answered. |
| Request a decision | `kanaeru_prepare_human_action`, `kanaeru_prepare_blueprint_approval`. On servers that return a private ticket, the pane can call `kanaeru_submit_human_action` or `kanaeru_approve_blueprint` for that decision. |

The `tool.offer` and `tool.call` hooks hide and deny human decision tools for the model. The `mcp.call` hook denies calls to those tools from other plugins. After a Kana message or answer, the `tool.call` hook refreshes the chat. The `prompt.submit` hook routes messages that start with `@kana`. Normal prompts continue to Claude.

## [Update or remove](https://github.com/kanaerulabs/kanaeru-cc-marketplace#update-or-remove)

Run `claude plugin marketplace update kanaeru-cc-marketplace` and `claude plugin update kana@kanaeru-cc-marketplace`. Restart Claude Code. To remove the plugin, run `claude plugin uninstall kana@kanaeru-cc-marketplace`.

[Back to top](https://github.com/kanaerulabs/kanaeru-cc-marketplace#kana-for-claude-code) · [Support](https://www.kanaeru.ai/contact) · [Privacy](https://app.kanaeru.ai/privacy) · [Terms](https://app.kanaeru.ai/legal/terms) · [License](LICENSE)
