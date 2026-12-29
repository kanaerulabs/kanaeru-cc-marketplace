# Kana for Claude Code

**Turn an idea into a plan without leaving Claude Code.** Open Kana in the side pane, answer questions about your Vision and follow each Outcome into planning.

Choose where you work and where Kana runs independently. For example, open Claude Code in an Orca terminal and pick Antigravity on your connected machine. Send a message in the **@kana** field on the right. Antigravity runs the session and Kana’s reply appears beside your Claude conversation.

[Read the Kanaeru docs](https://docs.kanaeru.ai)

![An annotated @kana message, reply and Antigravity runtime in Claude Code inside Orca](media/orca-annotated.png)

## Get started

1. Accept your Kana invitation and [sign in to Kana](https://app.kanaeru.ai/login). Finish onboarding with the account you plan to use in Claude Code.
2. [Connect a machine](https://app.kanaeru.ai/machine-connect). For a managed account, read the cloud machine status and wake it if necessary. For a personal machine, follow the setup instructions for your computer. Your Kana session runs on that machine.
3. In a terminal, install the plugin from the Kanaeru catalog.

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace
```

4. Start a new interactive Claude Code session. In Orca, use a terminal tab. Run `/mcp`, select the Kanaeru connection and sign in through your browser. The plugin includes the public MCP URL, `https://api.kanaeru.ai/mcp/client`. Keep tokens out of chat.
5. Run `/kana setup` to see the connected server and available machines. Open `/kana` and choose a workspace. Run `/kana new Reading Club` to start a workspace. Enter your Vision title and description. Kana uses the description to start the conversation. Use automatic selection or choose a machine, runtime and model. Press **Create workspace and start Vision**.
6. Run `/kana Reading Club` with your workspace name. Select **Vision** to see Kana’s first question. Use the choices in the pane or type in the **@kana** field in the pane. The pane shows your message and Kana’s reply on the right.

**Runtime** shows the available runtimes on the current machine for an active Vision session. Select one and send your next `@kana` message to switch. The new runtime uses its default model. **Cancel** clears a pending switch. Choose a different machine when starting a new workspace.

Use a recent Claude Code version with mod support. Tested with Claude Code 2.1.358 on macOS. Fullscreen terminal layout docks the pane beside the chat. The main screen layout shows the pane inline. Close an Orca sidebar for more room.

## What happens after you start

The right pane shows a session guide as soon as you start a new workspace. Run `/kana guide` to read it again, even before sign-in. Each session has its own conversation. Choose the session in the pane before you send a message.

![The session guide and the new workspace form in Claude Code](media/guide.png)

- **Vision** starts with your description. Answer Kana’s questions and agree on a roadmap.
- **Refinement** is optional. Return to it whenever priorities change. For example, ask Kana to move invitations ahead of search or split a large item into smaller Outcomes.
- **Planning and Review** focus on one Outcome. Inspect the tasks, user journeys and Blueprints. Answer open questions before you approve execution.
- **Execution** shows progress on the tasks. Kana may ask for a decision.
- **Delivery and Retro** let you inspect the result, review what happened and choose what to improve next.

If the connection drops during creation, choose **Retry the same request**. Kana reuses the original request ID. To start over, choose **Stop retrying and check workspaces** and look for the workspace first.

## Send a message

In Claude Desktop, type directly in the **@kana** field in the pane. In a terminal, you can also run `/kana send Suggest a short name for our shelf`. Both send to the selected session without a Claude model turn.

The main Claude prompt also accepts `@kana Suggest a short name for our shelf`. The mod stops that prompt from reaching Claude. Claude Desktop can show “Prompt blocked by a hook” even when Kana received it. Look for your message in the pane before retrying. The terminal clears a delivered message if you have not edited it.

## Pick up where you left off

- Run `/kana inbox` to see open questions and understanding gaps across the loaded workspaces. Open a card to read its session. Use **Read more** and **Inbox** to check more workspaces. Review decisions in their own session.
- Press **Answer Kana** in Desktop to bring the choices to the top of the pane. Your direct message appears as soon as you send it. The pane keeps unsent text separately for each session while Claude Code stays open. **New reply** takes you to the latest messages.
- If a machine is missing, select **Wake or connect**. Return and press **Recheck machines**. This keeps your Vision text and sources. If your choice becomes unavailable, select an agent again.
- In **Sources**, use **Manage connections** for authentication. Then select **Check sources**. **Retry search** repeats the last search. Source status and sync times appear when available.
- **Attach files in Kana** opens the selected session in the web app. Add files there. The pane does not read files from your computer for a message.

## Context sources

Use **+ Sources** in a new Vision or **Sources** in an open session. Choose a connected service and item type. Search by name or enter an HTTPS URL. Review the source and its access mode. A snapshot is the default. Choose live updates only if you want Kana to record future changes from a supported source.

**Add to Vision** includes the source when you create the workspace. **Attach to this session** adds it immediately to the selected session. Connect new services in Kana’s web settings. If a connection drops during attachment, open **Sources** before trying again.

## See the same session in three places

In this example a book club asks Kana to name its shared shelf. Claude Code hosts the pane. Antigravity runs the Vision session on a connected machine. Kana suggests **The Nightstand**. Direct Kana messages use the selected runtime. You still need Claude Code access to load the plugin.

### Claude Code in a terminal

![Moonlit Books in the Claude Code terminal with the Tide palette](media/terminal.png)

### Claude Desktop

In the Code tab, open a local folder with the plugin installed. Run `/kana Moonlit Books` with your own workspace name and choose Vision.

![The same conversation open in the Code tab of Claude Desktop](media/desktop.png)

### Claude Code in Orca

Use a terminal tab in Orca. The recording shows the Matrix theme. Watch the message move into the pane and the prompt clear. The captures show an earlier build of 0.2.0. The release also includes the direct message field and Sources.

![A delivered message clears from the prompt as Kana answers](media/orca.gif)

## Terminal colors

Run `/kana theme` to see your current palette. Changes apply to the Kana pane and persist across sessions.

| Command | Palette |
| --- | --- |
| `/kana theme default` | Balanced colors for light and dark terminals |
| `/kana theme tide` | Aqua and blue on dark backgrounds |
| `/kana theme iris` | Violet and rose on dark backgrounds |
| `/kana theme matrix` | Green on dark backgrounds with distinct warning and error colors |

## Review a decision

Open the session and review the question, task or Blueprint. If the card shows **Review in Kana**, open the session with the same account, review the current details there and refresh the pane. For a custom server, open the workspace in your own Kana deployment. A link alone never records an approval.

If the card has an approval button, press it to prepare the revision shown. Follow the private confirmation link in the pane. Sign in as the same person and complete the approval in your browser within ten minutes. Return to the pane and press **Refresh**. If the link expires, prepare a new one. Never share a confirmation link.

Use `/kana decide` to list pending decisions and `/kana refresh` to reload the current view. A surface without a pane cannot show the private link. Open the same review on your computer. Legacy servers that issue a private receipt can still record a decision directly on a press.

## Connections and privacy

The plugin uses Claude Code’s MCP connection for workspace access. If you use a separate trusted Kana deployment, add its full client endpoint with `claude mcp add --scope user --transport http my-kana <client-endpoint>` and sign in with `/mcp`. Set **Kana MCP server** to the server name in the plugin options. Check the selected server with `/kana setup` before sending a message.

Claude Code keeps the last workspace selection and recent chat excerpts locally. The pane polls the connected server for updates. Optional Japanese translation sends the text in the pane to Claude and uses your Claude allowance. Set **Pane language** to `ja` for Japanese or `en` for English. Review the original before you approve a decision.

Mockup Blueprints can run generated HTML in a sandboxed frame in a separate local Chromium profile. Large or unsupported mockups can fall back to an outline. Only open working screens from workspaces you trust. Only install trusted plugins.

### What runs locally

The mod registers the Kana command and handles messages that start with `@kana`. It sends the message and the selected workspace and session identifiers through Claude Code’s configured Kana MCP connection. It reads sessions, questions, reviews, and sources from that connection. Source searches send your query or URL to Kana. You choose when to start Vision, attach a source, answer a question or prepare a decision. The mod filters decision tools to keep those actions under your control. It reads the terminal draft after a successful send so it can clear the delivered message.

For interactive mockups, the mod looks for a local Chromium browser. It writes HTML previews in the plugin data folder and starts a local browser process through `/bin/sh`. It uses the browser’s debugging pipe to show the preview and relay interactions. On macOS, `/usr/bin/open` opens an HTML preview. When the browser exits, `/bin/rm` removes its temporary profile. The pane reads its icon from the PNG included in the plugin. Use the web app for account setup, provider authorization and machine administration.

### When the pane calls tools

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

## Update or remove

Run `claude plugin marketplace update kanaeru-cc-marketplace` and `claude plugin update kana@kanaeru-cc-marketplace`. Restart Claude Code. To remove the plugin, run `claude plugin uninstall kana@kanaeru-cc-marketplace`.

[Support](https://www.kanaeru.ai/contact) · [Privacy](https://app.kanaeru.ai/privacy) · [Terms](https://app.kanaeru.ai/legal/terms) · [License](LICENSE)
