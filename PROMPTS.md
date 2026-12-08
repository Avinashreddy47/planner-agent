# Prompt history

Prompts used with an AI assistant (Perplexity Computer) while building this project, in order.

1. "We plan to fast track candidates who complete an assignment to build an AI-powered application on Cloudflare (LLM, workflow/coordination, chat or voice input, memory/state). What can I create?"
   - Result: five project ideas; chose the task-planner agent for simplicity and a clear demo.
2. "Pick a simple project. I'll give you a token and access to my Chrome. They require prompts, so keep prompts good."
   - Result: scaffolded the project, created a scoped, 7-day API token, deployed.
3. Build prompt (intent): "Build a Cloudflare Agents SDK app. One Agent (Durable Object) per user. Chat over WebSocket. Use Llama 3.3 on Workers AI with function calling for add_task, complete_task, set_reminder. Persist tasks and the last 40 messages with setState. Use this.schedule() for reminders and broadcast them to connected clients. Serve a minimal static chat UI with a task sidebar."
4. Runtime system prompt used by the agent (in src/index.ts): "You are a concise, friendly planning assistant. Current time: <ISO>. Current tasks: <JSON>. Use tools to add tasks, complete tasks, or set reminders. Resolve relative dates into ISO 8601 using the current time. Otherwise answer briefly."
5. Confirmation prompt: "Confirm to the user, in one or two short sentences, what was just done."

6. Refinement after live testing: "Only set a due date if the user explicitly gave a time; never invent one. If the user asks for several things, call one tool per action." (Added to the runtime system prompt after the model invented a due date and skipped a reminder.)

---

# Prompts to recreate this project

Paste these into an AI coding assistant, in order.

## Prompt A: scaffold and build
```
Build a Cloudflare AI agent app called planner-agent using the Cloudflare Agents SDK (npm package "agents") and Wrangler.

Requirements:
- One Agent class (PlannerAgent, a SQLite-backed Durable Object), one instance per user, routed with routeAgentRequest at /agents/planner-agent/<userId>.
- LLM: Workers AI binding "AI", model @cf/meta/llama-3.3-70b-instruct-fp8-fast, with function calling. Tools: add_task(title, due?), complete_task(id), set_reminder(message, when ISO 8601).
- Flow on each WebSocket message {text}: build a system prompt containing the current ISO time and the current tasks JSON, call the LLM with the last 12 messages and the tools, run each returned tool call, then make a second LLM call (no tools) that confirms only the actions actually taken. If part of the request was not done, say so.
- Memory: agent state {tasks, history}; keep the last 40 messages; call setState on every change and broadcast the state to all connections. Send state to a client on connect.
- Reminders: use this.schedule(date, "reminder", payload). The reminder() method appends an assistant message to history and broadcasts a {type:"reminder"} event.
- Frontend: a static, dependency-free public/index.html chat UI with a task sidebar, a WebSocket client, and a per-browser user ID stored in localStorage.
- Config: wrangler.jsonc with ai binding, assets directory ./public, durable object binding, and a new_sqlite_classes migration. TypeScript strict; run wrangler types and tsc until clean.
Do not invent due dates; only set one when the user gave a time.
```

## Prompt B: deploy
```
Deploy with `npx wrangler deploy` using CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. If the account has no workers.dev subdomain, create one first. Then open the URL, send "Add task: send the weekly report" and confirm the task appears in the sidebar and survives a reload.
```

## Prompt C: improvements
```
Add voice input using the browser SpeechRecognition API that fills the chat box. Then add a Cloudflare Workflow that runs weekly, summarizes open and completed tasks with Llama 3.3, and broadcasts the summary to the agent's connected clients.
```
