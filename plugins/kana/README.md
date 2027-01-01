# Kana for Claude Code

**Turn an idea into a plan without leaving Claude Code.** Open Kana in the side pane, answer questions about your Vision and follow each Outcome into planning.

Choose where you work and where Kana runs independently. For example, open Claude Code in an Orca terminal and pick Antigravity on your connected machine. Send a message in the **@kana** field on the right. Antigravity runs the session and Kana’s reply appears beside your Claude conversation.

[Read the Kanaeru docs](https://docs.kanaeru.ai)

## Get started

**Using a dedicated server?** Follow [Dedicated server](#dedicated-server) first and use your organization’s Kana app for sign-in and machine setup.

1. Accept your Kana invitation and [sign in to Kana](https://app.kanaeru.ai/login). Finish onboarding with the account you plan to use in Claude Code.
2. [Connect a machine](https://app.kanaeru.ai/machine-connect). For a managed account, read the cloud machine status and wake it if necessary. For a personal machine, follow the setup instructions for your computer. Your Kana session runs on that machine.
3. In a terminal, install the plugin from the Kanaeru catalog.

```sh
claude plugin marketplace add kanaerulabs/kanaeru-cc-marketplace
claude plugin install kana@kanaeru-cc-marketplace
```

4. Start a new interactive Claude Code session. In Orca, use a terminal tab. Run `/mcp`, select the Kanaeru connection and sign in through your browser. The plugin includes the public MCP URL, `https://api.kanaeru.ai/mcp/client`. Keep tokens out of chat.
5. Run `/kana setup` to check your connection and available machines. Then run `/kana new` or click **New workspace**. Enter your workspace name in **Vision title** and what you want to achieve in **Vision description**. Choose a machine, runtime and model or use automatic selection. Press **Create workspace and start Vision**.
6. Open **Vision** to see Kana’s first question. Choose an answer or type in the **@kana** field on the right. To return later, run `/kana` and select your workspace.

To switch machines in an active Vision, select **Runtime** and choose a runtime under the machine name. Review what Kana can restore. If the previous machine is offline, work after its last checkpoint may stay there. Select **Continue with available history** only if you accept that limit. Send your next message to switch. **Cancel** keeps the current machine and your draft. If your server doesn’t support switching in the pane, open the same Vision in Kana. Use **Change machines in this session in Kana** if the link appears. You can keep your workspace.

Use a recent Claude Code version with mod support. Tested with Claude Code 2.1.358 on macOS. Fullscreen terminal layout docks the pane beside the chat. The main screen layout shows the pane inline. Close an Orca sidebar for more room.

## What happens after you start

The right pane shows a session guide as soon as you start a new workspace. Run `/kana guide` to read it again, even before sign-in. Each session has its own conversation. Choose the session in the pane before you send a message.

- **Vision** starts with your description. Answer Kana’s questions and agree on a roadmap.
- **Refinement** is optional. Return to it whenever priorities change. For example, ask Kana to move invitations ahead of search or split a large item into smaller Outcomes.
- **Planning and Review** focus on one Outcome. Inspect the tasks, user journeys and Blueprints. Answer open questions before you approve execution.
- **Execution** shows progress on the tasks. Kana may ask for a decision.
- **Delivery and Retro** let you inspect the result, review what happened and choose what to improve next.

If the connection drops during creation, choose **Retry the same request**. Kana reuses the original request ID. To start over, choose **Stop retrying and check workspaces** and look for the workspace first.

## Send a message

In Claude Desktop, type directly in the **@kana** field in the pane. In a terminal, you can also run `/kana send <your message>`. Both send to the selected session without a Claude model turn.

The main Claude prompt also accepts `@kana <your message>`. The mod stops that prompt from reaching Claude. Claude Desktop can show “Prompt blocked by a hook” even when Kana received it. Look for your message in the pane before retrying. The terminal clears a delivered message if you have not edited it.

## Pick up where you left off

- Run `/kana inbox` to see open questions and understanding gaps across the loaded workspaces. Open a card to read its session. Use **Read more** and **Inbox** to check more workspaces. Review decisions in their own session.
- The pane keeps unsent text separately for each session while Claude Code stays open. **New reply** takes you to the latest messages.
- If a machine is missing, select **Wake or connect**. Return and press **Recheck machines**. This keeps your Vision text and sources. If your choice becomes unavailable, select an agent again.
- In **Sources**, use **Manage connections** for authentication. Then select **Check sources**. **Retry search** repeats the last search. Source status and sync times appear when available.
- **Attach files in Kana** opens the selected session in the web app. Add files there. The pane does not read files from your computer for a message.

## Context sources

Use **+ Sources** in a new Vision or **Sources** in an open session. Choose a connected service and item type. Search by name or enter an HTTPS URL. Review the source and its access mode. A snapshot is the default. Choose live updates only if you want Kana to record future changes from a supported source.

**Add to Vision** includes the source when you create the workspace. **Attach to this session** adds it immediately to the selected session. Connect new services in Kana’s web settings. If a connection drops during attachment, open **Sources** before trying again.

## Terminal colors

Run `/kana theme` to see your current palette. Changes apply to the Kana pane and persist across sessions.

| Command | Palette |
| --- | --- |
| `/kana theme default` | Balanced colors for light and dark terminals |
| `/kana theme tide` | Aqua and blue on dark backgrounds |
| `/kana theme iris` | Violet and rose on dark backgrounds |
| `/kana theme matrix` | Green on dark backgrounds with distinct warning and error colors |

## Review one Journey

In Planning or Review, open **Outcome** to see the goal and its Blueprints. **Questions** shows what still needs an answer. **Tasks** groups Journey cards by Task.

1. Choose a Task. Select **Enlarge** on a Journey card to browse its screens.
   - In terminals such as Orca and Antigravity, the pane draws the layout with text and controls. **Show screenshot** displays the original image if the terminal supports inline images.
   - In Claude Desktop, open the UX mockup Blueprint to try the prototype. Click inside the image or use the controls below it. If you see **Restart preview** after a reload, select it to start the mockup from its first screen.
2. Select **Look inside** to check requirements, steps and scenarios. Expand **Under the hood** to see the related Blueprints. Select a name to open the full revision. **Back to the Journey** returns you to the same card.
3. If Kana asks you to **Confirm Journey list**, check that the Task includes the right Journeys. This records the list only.
4. Choose **Approve** on a card to approve just that Journey. To request a change, flag a scenario or write a note and choose **Send back**.

On supported servers, the pane saves each decision under your signed-in account. Starting execution requires a separate decision. If a card changes while you review it, refresh and check the new revision.

## Review a decision

Use the button in **Waiting on you** to jump to the exact question or decision. Select **↑ Back to top** to return to the start.

Review the details in the Kana pane, including the revision and any runtime shown. On connections that support pane approvals, **one press records your decision** through your signed-in Kana MCP connection. Approving a Blueprint leaves execution pending. Approving execution or starting Retro can start work on the displayed runtime.

If your server requires browser confirmation, the pane shows a private link after you press the button. The decision stays pending until you confirm in your browser with the same account. Never share the link. If the link expires or your server has been updated, select **Refresh review**. Check the latest revision before approving. Refreshing alone cannot approve it. If you see **Review in Kana**, open the session in your Kana deployment. After confirming, press **Refresh** in the pane.

Use `/kana decide` to list pending decisions and `/kana refresh` to reload the view. Commands cannot record decisions. If your screen has no pane, open the same review on your computer.

## Connections and privacy

### Dedicated server

Already using a named connection? Keep the default URL and select its name in **Existing MCP server name**. You do not need to register the same URL twice.

For a single-tenant connection, replace the path in your Kana web address with `/orc/mcp/client`. For example, `https://team.example.com/login` becomes `https://team.example.com/orc/mcp/client`. Use your own hostname. If your organization supplied a separate MCP endpoint, use that exact URL. Keep it private. Never include a password, token, query or fragment. Claude Code can connect before plugins load, so check the URL before saving it. Install the marketplace as above. If your shell already has the address in `KANA_MCP_URL`, install with this command.

```sh
claude plugin install kana@kanaeru-cc-marketplace --config mcp_url="${KANA_MCP_URL:?Set KANA_MCP_URL first}" --config server=auto
```

For an existing installation, run `/plugin`, configure Kana, paste the address in **Kana MCP URL** and leave **Existing MCP server name** on `auto`. Restart Claude Code, check the destination in `/mcp` and sign in. Run `/kana setup` and select a workspace. For web actions, use your organization’s Kana app.

A dedicated URL restricts the pane to the plugin connection. The pane skips its shared workspace and translation cache.

With the default URL, Claude Code keeps the last workspace selection and recent chat excerpts locally. The pane polls the connected server for updates. Optional Japanese translation sends the text in the pane to Claude and uses your Claude allowance. Set **Pane language** to `ja` for Japanese or `en` for English. Review the original before you approve a decision.

Mockup Blueprints can run generated HTML in a sandboxed frame in a separate local Chromium profile. Large or unsupported mockups can fall back to an outline. Only open working screens from workspaces you trust. Only install trusted plugins.

### What runs locally

The mod registers the Kana command and handles messages that start with `@kana`. It sends the message and the selected workspace and session identifiers through Claude Code’s configured Kana MCP connection. It reads sessions, questions, reviews, and sources from that connection. Source searches send your query or URL to Kana. You choose when to start Vision, attach a source, answer a question or approve a decision. The mod filters decision tools to keep those actions under your control. It reads the terminal draft after a successful send so it can clear the delivered message.

For in-pane mockups, the plugin sends HTML directly to a sandboxed frame in local Chromium through a private pipe. It creates no HTML file. The launcher uses `/bin/sh` and `/usr/bin/mktemp` to create a private temporary profile and removes it with `/bin/rm` when the browser exits.

On macOS, choosing **Open the working screens in your browser** saves an HTML copy in the plugin data folder and opens it with `/usr/bin/open`. That copy stays on disk. Updating also leaves files saved by older versions in place. The pane reads its icon from the included PNG. Use the web app for account setup, provider authorization and machine administration.

### When the pane calls tools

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
| Press an approval button | `kanaeru_prepare_human_action`, `kanaeru_prepare_blueprint_approval`. On servers that return a private ticket, the pane can call `kanaeru_submit_human_action` or `kanaeru_approve_blueprint` for that decision. |

The `tool.offer` and `tool.call` hooks hide and deny human decision tools for the model. Kana’s `mcp.call` hook rejects calls from other plugins while it is active. Claude Code plugins can share a signed-in MCP connection. The server can identify your account and a plugin request, but cannot verify which plugin sent it or whether you clicked. Only enable plugins you trust. After a Kana message or answer, the `tool.call` hook refreshes the chat. The `prompt.submit` hook routes messages that start with `@kana`. Normal prompts continue to Claude.

## Update or remove

Run `claude plugin marketplace update kanaeru-cc-marketplace` and `claude plugin update kana@kanaeru-cc-marketplace`. Run `/reload-plugins` in each open Claude Code session and choose **Refresh** in Kana. If the old pane remains, restart that session. To remove the plugin, run `claude plugin uninstall kana@kanaeru-cc-marketplace`.

[Support](https://www.kanaeru.ai/contact) · [Privacy](https://app.kanaeru.ai/privacy) · [Terms](https://app.kanaeru.ai/legal/terms) · [License](LICENSE)
