# Set up the Agent Mail inbox watch

The RedHarbor session owner uses the Factory’s mail-check loop. Check the inbox at session startup, before choosing work, before editing a shared contract, after each task closes, and before handing off. During work, a detached watcher waits 75 seconds between polls, checks up to 20 recent inbox entries, and exits on the first poll with a message ID the conductor has yet to triage. The conductor handles the result and starts the next watch. [Factory inbox watch setup](/Users/d/infra/factories/AppOS-plugins/docs/AGENT-MAIL-WATCH-SETUP.md)

## Verify the checkout and pilot identity

Read the repository and shared coordination instructions. This repo is already enrolled as `dev-plugin` in `/Users/d/infra/agent-mail/inventory.json`. Its pilot identity is `RedHarbor`, and its project key is the canonical checkout path even when work happens in a linked worktree. Keep one active session under the pilot identity. Give concurrent workers distinct identities and hand off their tasks explicitly. [Repository coordination](../AGENT_COORDINATION.md) · [Shared policy](/Users/d/infra/agent-mail/templates/AGENTS.coordination.md)

Run the following from the canonical checkout or your task worktree. The two Git commands must return the same common directory. Confirm that the helper returns the project below and `agent_name` of `RedHarbor`.

```sh
canonical_repo=/Users/d/Documents/GitHub/AppOS/appos-dev-plugin
mail_python=/opt/homebrew/bin/python3
pilot_startup=/Users/d/infra/agent-mail/scripts/start-pilot-session.py

git -C "$canonical_repo" rev-parse --path-format=absolute --git-common-dir
git rev-parse --path-format=absolute --git-common-dir
"$mail_python" -B "$pilot_startup" --limit 20
```

Use the installed `appos_agent_mail` server at `http://127.0.0.1:8765/mcp/`. In the coding client, run `health_check` with no arguments. Run `whois` with `project_key` set to the canonical path, `agent_name` set to `RedHarbor`, and `include_recent_commits: false`. If the terminal sandbox blocks loopback, use the client's MCP for manual checks. The installed launchd job hosts the mail service.

On first use, the assigned sole owner can activate the bootstrap profile using the actual client program and verified active model. Ordinary startup resumes the profile for later sessions. If activation is interrupted, use ordinary startup and have the operator reconcile the pending record before another activation attempt. The installed helpers keep bearer and registration credentials in private state. [Agent Mail operations](/Users/d/infra/agent-mail/CONFIGURATION.md)

```sh
"$mail_python" -B "$pilot_startup" --activate \
  --program "<actual-client>" --model "<verified-model>"
```

For manual checks, repeat ordinary startup or call `fetch_inbox` with the same project and identity, `limit: 20`, `include_bodies: false`, and `mark_read: false`. Both preserve unread status. Read relevant bodies on demand, handle requested acknowledgments deliberately, and reconcile handoffs in the owning task. Check older mail separately when needed because the recent 20-entry window can miss backlog.

## Prepare the private baseline

Read the `agent-hold` runbook before using `holdctl`. Use the ignored `.dev/agent-mail-watch/` directory in the canonical checkout so all linked worktrees share the same state. Its mode is `0700` and the baseline has mode `0600`. [agent-hold runbook](/Users/d/Documents/GitHub/_system/agent-hold/README.md)

```sh
watch_state="$canonical_repo/.dev/agent-mail-watch"
watch_name=appos-dev-plugin-agent-mail-watch
seen="$watch_state/seen.json"

git -C "$canonical_repo" check-ignore -- "$watch_state/" &&
  mkdir -p -m 700 "$watch_state" &&
  chmod 700 "$watch_state" &&
  (test -e "$seen" || (umask 077 && set -C && printf '%s\n' '[]' > "$seen"))
```

Fetch and triage mail before starting. Edit `seen.json` to add the IDs you actually triaged, keeping any existing IDs. Use a JSON array of positive integers, for example `[101, 102]`. Leave `[]` when there are no triaged IDs. An invalid baseline stops the watcher with an error. Keep the baseline and run logs in this private directory.

## Start, check, and re-arm the watch

Use a local terminal or an authorized execution context with loopback, tmux, and process inspection access for all `holdctl` commands. If `status` reports `unknown` in a restricted shell, verify the hold from that authorized context before starting another instance. Start the hold with the canonical checkout as its working directory so a task worktree can close while the watch runs. Run the command again after each completed watch, using the same project, hold name and state directory.

```sh
holdctl start --name "$watch_name" --state-dir "$watch_state" --cwd "$canonical_repo" \
  --stdin null -- "$mail_python" -B "$canonical_repo/scripts/agent-mail-watch.py" \
  "$pilot_startup" "$seen"
holdctl status --name "$watch_name" --state-dir "$watch_state"
```

Check `holdctl status` between work steps and at the manual checkpoints. The tool shows the path to its private run log. The conductor uses that status to pick up the signal. When the watch exits successfully, read the `MAIL new IDs:` line, fetch and triage the inbox, add the triaged IDs to `seen.json`, and restart. Preserve prior IDs so older messages stay quiet. The hold can survive a reclaimed coding tool session. A returning conductor checks mail and checks the hold status before starting another instance. If a reboot stops the hold and status reports `lost`, triage current mail and re-arm.

Failed, malformed, and timed-out fetches retry after the next 75-second wait with the same baseline. The watcher emits a generic warning on the first failure in a run. If polls are failing, run ordinary startup from a shell with access to the local service. The watcher stops if the helper resolves a different project or pilot.

At handoff, check mail and tell the next conductor where to find the state and which IDs still need triage. If the session ends without a successor, stop the hold and retain its baseline for the next session.

```sh
holdctl terminate --name "$watch_name" --state-dir "$watch_state" --yes
```

### Verify a live delivery

Arrange one test message from an authorized peer with an approved contact route to `RedHarbor@/Users/d/Documents/GitHub/AppOS/appos-dev-plugin`. Verify that the hold exits with the new ID and that a manual inbox check still shows it as unread. Triage it, add its ID to the baseline, and re-arm. After the next poll, the hold should still be running if no other new mail arrived.

The Factory can also watch a selected Flow spec and workflow journals in the same loop. Those optional signals are configured for the Factory’s active work. Its source guide describes how to adapt them for an active local spec and run list. [Factory Flow and journal signals](/Users/d/infra/factories/AppOS-plugins/docs/AGENT-MAIL-WATCH-SETUP.md#retain-the-optional-flow-and-journal-signals)
