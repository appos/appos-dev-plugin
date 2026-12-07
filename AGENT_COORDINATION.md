<!-- BEGIN APPOS AGENT COORDINATION -->
## AppOS development coordination

- Role: dev-plugin
- Canonical project key: /Users/d/Documents/GitHub/AppOS/appos-dev-plugin
- Initial pilot identity: RedHarbor
- MCP server: appos_agent_mail
- Shared inventory: /Users/d/infra/agent-mail/inventory.json
- Shared policy: /Users/d/infra/agent-mail/templates/AGENTS.coordination.md
- Configuration and operations: /Users/d/infra/agent-mail/CONFIGURATION.md

Read the shared policy before starting a coordination task. Retain this repository
as the project key while editing its worktrees. Use the existing owning Flow task.
One active session may use the named pilot identity; concurrent workers require distinct identities.
<!-- END APPOS AGENT COORDINATION -->

## Ongoing inbox checks

The RedHarbor session owner checks mail at startup, before selecting work or editing shared contracts, after each task closes, and before handoff. Keep the Factory-style 75-second watch armed during work. When it signals new mail, triage it and re-arm the watch with the updated baseline. [Agent Mail inbox watch setup](docs/AGENT-MAIL-WATCH-SETUP.md)
