# Planner Agent: an AI task planner on Cloudflare

Chat with an agent that manages your to-do list and schedules reminders. Each user gets their own agent instance with persistent state.

Live demo: https://planner-agent.asallagonda-agents.workers.dev

## Requirement mapping

| Requirement | Implementation |
|---|---|
| LLM | Llama 3.3 70B (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) on Workers AI, with function calling |
| Workflow / coordination | Cloudflare Agents SDK (`Agent` class on a Durable Object). The LLM picks tools (`add_task`, `complete_task`, `set_reminder`), the agent runs them, then a second LLM call confirms. `this.schedule()` uses Durable Object alarms to fire reminders at the right time |
| User input | Chat UI served from Workers static assets, talking to the agent over WebSocket |
| Memory / state | Agent state (`setState`) persisted in the Durable Object's SQLite storage: task list plus the last 40 messages. Reloading the page restores everything. Each browser gets its own agent via a stored ID |

## Architecture

```
Browser (chat UI) -- WebSocket --> Worker (routeAgentRequest) --> PlannerAgent (Durable Object)
                                                                   |- Workers AI (Llama 3.3, tool calling)
                                                                   |- state: tasks + history (SQLite)
                                                                   '- schedule(): alarm -> reminder() -> broadcast
```

## Run it

```bash
npm install
npx wrangler login      # or set CLOUDFLARE_API_TOKEN
npx wrangler deploy
```

## Try it
- "Add task: send the weekly report by Friday 3pm"
- "Remind me in 2 minutes to stretch"
- "Mark send report as done"

## Design notes and next steps
- Tool calling keeps the LLM from editing state directly. It only proposes actions, and typed code applies them.
- Reminders are server-side alarms, so they fire even if the tab is closed. The user sees them on reconnect.
- Next: voice input with Realtime, email delivery of reminders, and a Workflow for recurring weekly summaries.
