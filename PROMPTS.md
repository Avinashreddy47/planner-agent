# Prompt history

Prompts used with an AI assistant while building this project, in order. Cut to the ones that drove decisions.

## 1. Scoping
```
Assignment: build an AI-powered app on Cloudflare with an LLM, coordination/workflow, chat input, and persistent state. Propose five small, demoable options and name the trade-offs. I want one I can finish and explain in two minutes.
```
Outcome: chose a task-planner agent. It is small, and it exercises tool calling, state, and scheduling.

## 2. Build
```
Build a Cloudflare Agents SDK app, planner-agent. Wrangler, TypeScript strict.

- One SQLite-backed Durable Object agent per user, routed at /agents/planner-agent/<userId>.
- LLM: Workers AI @cf/meta/llama-3.3-70b-instruct-fp8-fast with function calling. Tools: add_task, complete_task, set_reminder.
- Per message: system prompt with current ISO time and task list, last 12 messages, run tool calls, then a second call that confirms only the actions actually executed.
- State {tasks, history}: cap history at 40, setState on every mutation, broadcast to all connections.
- Reminders via this.schedule(); the handler appends to history and broadcasts.
- Frontend: single static HTML file, WebSocket client, user id in localStorage. No build step, no dependencies.

Keep it minimal. Typecheck clean before moving on.
```

## 3. Deploy and verify
```
Deploy with wrangler using an API token scoped to Workers only, 7-day expiry. Create the workers.dev subdomain if missing. Verify end to end over WebSocket: add a task, reload, confirm state persisted.
```

## 4. Fix after testing
```
Two defects from the live test: the model fabricated a due date, and it claimed a reminder was set when no tool call was made. Constrain the system prompt (no invented dates, one tool call per action) and make the confirmation step report only executed actions, stating plainly what was not done.
```

## 5. Next (not yet built)
```
Add voice input via SpeechRecognition feeding the chat box. Add a weekly Workflow that summarizes open and completed tasks with Llama 3.3 and broadcasts it to connected clients.
```
