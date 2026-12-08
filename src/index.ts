import { Agent, routeAgentRequest, type Connection, type WSMessage } from "agents";

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

type Task = { id: string; title: string; done: boolean; due?: string };
type Msg = { role: "user" | "assistant"; content: string };
type State = { tasks: Task[]; history: Msg[] };

const TOOLS = [
  {
    name: "add_task",
    description: "Add a task to the user's to-do list.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short task title" },
        due: { type: "string", description: "Optional due date/time, ISO 8601" },
      },
      required: ["title"],
    },
  },
  {
    name: "complete_task",
    description: "Mark a task as done, by id.",
    parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "set_reminder",
    description: "Schedule a reminder message at a future time.",
    parameters: {
      type: "object",
      properties: {
        message: { type: "string" },
        when: { type: "string", description: "Future time in ISO 8601 with timezone" },
      },
      required: ["message", "when"],
    },
  },
];

export class PlannerAgent extends Agent<Env, State> {
  initialState: State = { tasks: [], history: [] };

  async onConnect(connection: Connection) {
    connection.send(JSON.stringify({ type: "state", state: this.state }));
  }

  async onMessage(connection: Connection, message: WSMessage) {
    if (typeof message !== "string") return;
    let text = "";
    try { text = JSON.parse(message).text ?? ""; } catch { text = message; }
    if (!text.trim()) return;

    const history = [...this.state.history, { role: "user", content: text } as Msg];
    const now = new Date().toISOString();
    const system = `You are a concise, friendly planning assistant. Current time: ${now}.
Current tasks: ${JSON.stringify(this.state.tasks)}.
Use tools to add tasks, complete tasks, or set reminders. Resolve relative dates ("Friday 3pm") into ISO 8601 using the current time. Rules: only set a due date if the user explicitly gave a time; never invent one. If the user asks for several things (e.g. a task and a reminder), call one tool per action. Otherwise answer briefly.`;

    const first: any = await this.env.AI.run(MODEL as any, {
      messages: [{ role: "system", content: system }, ...history.slice(-12)],
      tools: TOOLS,
    } as any);

    const results: string[] = [];
    for (const call of first.tool_calls ?? []) {
      results.push(await this.runTool(call.name, call.arguments ?? {}));
    }

    let reply: string = first.response ?? "";
    if (results.length) {
      const second: any = await this.env.AI.run(MODEL as any, {
        messages: [
          { role: "system", content: "Confirm to the user, in one or two short sentences, only the actions listed as taken. If part of the request is not in that list, say it was not done and ask them to repeat it." },
          { role: "user", content: `Request: ${text}\nActions taken: ${results.join("; ")}` },
        ],
      } as any);
      reply = second.response ?? results.join("; ");
    }
    reply = reply || "Done.";

    this.setState({ ...this.state, history: [...history, { role: "assistant" as const, content: reply }].slice(-40) });
    this.broadcast(JSON.stringify({ type: "state", state: this.state }));
    connection.send(JSON.stringify({ type: "reply", text: reply }));
  }

  async runTool(name: string, a: any): Promise<string> {
    if (name === "add_task") {
      const task: Task = { id: crypto.randomUUID().slice(0, 6), title: a.title, done: false, due: a.due };
      this.setState({ ...this.state, tasks: [...this.state.tasks, task] });
      if (a.due && new Date(a.due) > new Date()) {
        await this.schedule(new Date(a.due), "reminder", { message: `Due now: ${a.title}` });
      }
      return `Added task "${a.title}"${a.due ? ` due ${a.due}` : ""}`;
    }
    if (name === "complete_task") {
      this.setState({ ...this.state, tasks: this.state.tasks.map((t) => (t.id === a.id ? { ...t, done: true } : t)) });
      return `Completed task ${a.id}`;
    }
    if (name === "set_reminder") {
      const when = new Date(a.when);
      if (isNaN(+when) || when <= new Date()) return "Could not set reminder: time invalid or in the past";
      await this.schedule(when, "reminder", { message: a.message });
      return `Reminder set for ${when.toISOString()}: ${a.message}`;
    }
    return `Unknown tool ${name}`;
  }

  // Runs at the scheduled time (Durable Object alarm)
  async reminder(payload: { message: string }) {
    this.setState({
      ...this.state,
      history: [...this.state.history, { role: "assistant" as const, content: `Reminder: ${payload.message}` }].slice(-40),
    });
    this.broadcast(JSON.stringify({ type: "reminder", text: payload.message }));
    this.broadcast(JSON.stringify({ type: "state", state: this.state }));
  }
}

export default {
  async fetch(request: Request, env: Env) {
    return (await routeAgentRequest(request, env)) || new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
