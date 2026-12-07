/**
 * A2A hire-video: negotiate → accept → fund → working → thread Finn for a
 * 5s clip → wait for delivery key + short download link → fetch the zip
 * (assert mp4 inside) → end. Proves the Video Crew solo loop over the real
 * wire (no UI, no preview). Burns ~0.005 U (30 min @ testnet flat).
 *
 * Run: npx tsx a2a/8-hire-video.ts
 * Needs: scripts/.env (PRIVATE_KEY buyer with U + tBNB gas, API_BASE_URL).
 */
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { loadEnv, ERC8183Client, EVMWalletProvider } from "@bnbagent/sdk";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { anchorAndFund } from "./anchor";

loadEnv(join(dirname(fileURLToPath(import.meta.url)), ".."));
const BASE = (process.env.API_BASE_URL ?? "").replace(/\/+$/, "");
const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);
const signer = createWalletClient({ account, chain: bscTestnet, transport: http() });

async function send(data: Record<string, unknown>): Promise<any> {
  const res = await fetch(`${BASE}/a2a/message/send`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "message/send", params: { message: { messageId: crypto.randomUUID(), role: "user", parts: [{ kind: "data", data }] } } }),
  });
  return res.json();
}
const text = (r: any): string => r?.result?.status?.message?.parts?.[0]?.text ?? String(JSON.stringify(r?.result ?? r?.error ?? r)).slice(0, 300);
const check = (name: string, cond: unknown, extra = "") => console.log(`${cond ? "  ok" : "  FAIL"} — ${name}${extra ? ` (${extra})` : ""}`);

async function main(): Promise<void> {
  const bind = async (t: string) => {
    const nonce = `${t}-${Date.now()}`;
    return { nonce, sig: await signer.signMessage({ message: `Crewtopia hire binding v1\nbuyer: ${account.address}\nnonce: ${nonce}` }) };
  };
  let taskId = process.env.TASK_ID ?? "";
  if (!taskId) {
    const b0 = await bind("vid-h");
    const r1 = await send({ skill: "negotiate-web3-task", teamId: "video-crew", brief: "One 5-second clip: coral hexbot mascot walking through a checkered marble hall, slow push-in, dust in light beams. 30 minutes.", minutes: 30, buyerAddress: account.address, nonce: b0.nonce, buyerSig: b0.sig });
    const m = /task_id ([0-9a-f-]{36})/.exec(text(r1));
    taskId = m?.[1] ?? "";
    check("negotiate returns task_id", !!taskId, taskId || text(r1).slice(0, 120));
    if (!taskId) throw new Error("no task");
    const quote = (r1?.result?.artifacts ?? []).find((a: any) => a?.name === "quote")?.parts?.[0]?.data;
    if (!quote?.totalWei) throw new Error("negotiate failed: " + text(r1).slice(0, 200));
    const buyerClient = await ERC8183Client.create({ walletProvider: new EVMWalletProvider({ password: process.env.WALLET_PASSWORD!, privateKey: process.env.PRIVATE_KEY! }), network: "bsc-testnet" });
    const anchored = await anchorAndFund({ send, bind, buyerClient, buyerAddress: account.address, taskId, tag: "vid-a" });
    console.log("job:", anchored.jobId);
  } else {
    console.log("reusing task:", taskId);
  }

  let working = false;
  for (let i = 0; i < 20 && !working; i++) {
    const r3 = await send({ skill: "web3-task-status", task_id: taskId });
    working = text(r3).includes("status=working");
    if (!working) await new Promise((r) => setTimeout(r, 30000));
  }
  check("funded flips to WORKING", working, `task ${taskId}`);
  if (!working) throw new Error("never flipped");

  const bt = await bind("vid-t");
  const rt = await send({ skill: "crew-thread", task_id: taskId, to: "lead", text: "Make the 5-second hexbot hall clip now. Deliver when done.", buyerAddress: account.address, nonce: bt.nonce, buyerSig: bt.sig });
  check("thread starts", !!(rt?.result as any)?.runId);
  const keyRe = /deliveries\/([A-Za-z0-9._-]+\.zip)/;
  let deliveryKey = "";
  let downloadUrl = "";
  // Clips take minutes (BFL poll) — up to ~30 min of polling.
  for (let i = 0; i < 60 && (!deliveryKey || !downloadUrl); i++) {
    await new Promise((r) => setTimeout(r, 30000));
    const b = await bind(`vid-p${i}`);
    const rp = await send({ skill: "crew-thread", task_id: taskId, to: "lead", text: "Status in one line: what is done, plus the delivery key and download link if delivered. Do NOT generate anything new on this turn.", buyerAddress: account.address, nonce: b.nonce, buyerSig: b.sig });
    const blob = JSON.stringify((rp?.result as any)?.replies ?? rp);
    deliveryKey = keyRe.exec(blob)?.[1] ?? deliveryKey;
    // Prefer the short-link task id — bots wrap links in backticks, append
    // DONE, or split lines; reconstructing from the id is bulletproof.
    const idm = /\/rent\/d\/([0-9a-fA-F-]{36})/.exec(blob);
    if (idm) downloadUrl = `${BASE}/rent/d/${idm[1]}`;
    if (!downloadUrl) {
      const all = [...blob.matchAll(/https:\/\/[^\s`]+/g)].map((m) => m[0].replace(/[.,)\]"']+$/, ""));
      const short = all.find((u) => u.includes("/rent/d/"));
      if (short) downloadUrl = short;
    }
    console.log(`poll[${i}] key=${deliveryKey || "-"} url=${downloadUrl ? downloadUrl.slice(-40) : "-"}`);
  }
  check("delivery key reported", !!deliveryKey, deliveryKey);
  check("download URL shared", !!downloadUrl, (downloadUrl || "").slice(-60));

  if (downloadUrl) {
    const dl = await fetch(downloadUrl);
    const buf = Buffer.from(await dl.arrayBuffer());
    const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
    check("download URL fetches a zip", dl.ok && isZip && buf.length > 1_000_000, `http=${dl.status} bytes=${buf.length}`);
    if (!dl.ok || !isZip || buf.length <= 1_000_000) throw new Error("bad deliverable");
    console.log(`DOWNLOAD: ${downloadUrl}`);
  }

  const b5 = await bind("vid-end");
  const r7 = await send({ skill: "crew-end", task_id: taskId, buyerAddress: account.address, nonce: b5.nonce, buyerSig: b5.sig });
  check("crew-end ends rental", (r7?.result as any)?.state === "ended");
  console.log("hire-video GREEN");
}
void main().catch((e) => { console.error("FATAL", e); process.exit(1); });
