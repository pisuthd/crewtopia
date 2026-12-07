import { loadEnv } from "@bnbagent/sdk";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
loadEnv(join(dirname(fileURLToPath(import.meta.url)), ".."));
const BASE = (process.env.API_BASE_URL ?? "").replace(/\/+$/, "");
const taskId = process.argv[2];
const r = await fetch(`${BASE}/a2a/message/send`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "message/send", params: { message: { messageId: crypto.randomUUID(), role: "user", parts: [{ kind: "data", data: { skill: "web3-task-status", task_id: taskId } }] } } }) });
console.log(JSON.stringify(await r.json(), null, 1).slice(0, 1500));
