/**
 * A2A hire-image: negotiate → accept → fund → working → thread Reef for
 * 2 images → wait for delivery key + download URL → fetch the zip → end.
 * Proves the Image Crew solo loop over the real wire (no UI, no preview).
 * Burns ~0.005 U (30 min @ testnet flat). Leaves nothing running.
 *
 * Run: npx tsx a2a/7-hire-image.ts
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
const account = privateKeyToAccount((process.env.PRIVATE_KEY as `0x${string}`));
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
  // Reuse a WORKING rental when TASK_ID is set (lets a retry skip re-hire).
  let taskId = process.env.TASK_ID ?? "";
  let jobId = "";
  if (!taskId) {
  // 1. negotiate image-crew.
  const b0 = await bind("img-h");
  const r1 = await send({ skill: "negotiate-web3-task", teamId: "image-crew", brief: "Two-image test set: a coral-hexbot mascot sticker on white, then the same mascot waving. 30 minutes.", minutes: 30, buyerAddress: account.address, nonce: b0.nonce, buyerSig: b0.sig });
  const taskId = /task_id ([0-9a-f-]{36})/.exec(text(r1))?.[1];
  check("negotiate returns task_id", !!taskId, taskId ?? text(r1).slice(0, 120));
  if (!taskId) throw new Error("no task");
  const quote = (r1?.result?.artifacts ?? []).find((a: any) => a?.name === "quote")?.parts?.[0]?.data;
  if (!quote?.totalWei) throw new Error("negotiate failed: " + text(r1).slice(0, 200));

  // 2. accept + fund.
  const buyerClient = await ERC8183Client.create({ walletProvider: new EVMWalletProvider({ password: process.env.WALLET_PASSWORD!, privateKey: process.env.PRIVATE_KEY! }), network: "bsc-testnet" });
  const anchored = await anchorAndFund({ send, bind, buyerClient, buyerAddress: account.address, taskId, tag: "img-a" });
  jobId = anchored.jobId;
  console.log("job:", jobId);
  } else {
    console.log("reusing task:", taskId);
  }

  // 3. wait WORKING.
  let working = false;
  // Cold boots (fresh VM provision) can take 10+ min — budget 15 min here.
  for (let i = 0; i < 30 && !working; i++) {
    const r3 = await send({ skill: "web3-task-status", task_id: taskId });
    working = text(r3).includes("status=working");
    if (!working) await new Promise((r) => setTimeout(r, 30000));
  }
  check("funded flips to WORKING", working, `task ${taskId}`);
  if (!working) throw new Error("never flipped");

  // 4. thread: ask Reef for the set, poll for delivery key + URL.
  const bt = await bind("img-t");
  const rt = await send({ skill: "crew-thread", task_id: taskId, to: "lead", text: "Make the two-image mascot set now: coral hexbot sticker on white, then the same mascot waving. Deliver when done.", buyerAddress: account.address, nonce: bt.nonce, buyerSig: bt.sig });
  check("thread starts", !!(rt?.result as any)?.runId);
  const keyRe = /deliver(?:ies|y)\/([A-Za-z0-9._-]+\.zip)/;
  const urlRe = /(https:\/\/[^\s)"']+)/;
  let deliveryKey = "";
  let downloadUrl = "";
  for (let i = 0; i < 24 && (!deliveryKey || !downloadUrl); i++) {
    await new Promise((r) => setTimeout(r, 30000));
    const b = await bind(`img-p${i}`);
    const rp = await send({ skill: "crew-thread", task_id: taskId, to: "lead", text: "Status in one line: what is done, plus the delivery key and download link if delivered.", buyerAddress: account.address, nonce: b.nonce, buyerSig: b.sig });
    const blob = JSON.stringify((rp?.result as any)?.replies ?? rp);
    deliveryKey = keyRe.exec(blob)?.[1] ?? deliveryKey;
    // Prefer the short-link task id — bots wrap links in backticks, append
    // DONE, or split lines; reconstructing from the id is bulletproof.
    const idm = /\/rent\/d\/([0-9a-fA-F-]{36})/.exec(blob);
    if (idm) downloadUrl = `${BASE}/rent/d/${idm[1]}`;
    if (!downloadUrl) downloadUrl = urlRe.exec(blob)?.[1] ?? downloadUrl;
    console.log(`poll[${i}] key=${deliveryKey || "-"} url=${downloadUrl ? downloadUrl.slice(0, 60) + "..." : "-"}`);
  }
  // Ask for the raw URL in its own turn — no regex over chat prose.
  const bu = await bind("img-url");
  const ru = await send({ skill: "crew-thread", task_id: taskId, to: "lead", text: "Reply with ONLY the raw download URL, nothing else.", buyerAddress: account.address, nonce: bu.nonce, buyerSig: bu.sig });
  const raw = ((ru?.result as any)?.replies ?? []).map((m: any) => String(m?.text ?? "")).join(" ").trim();
  const clean = /https:\/\/\S+/.exec(raw)?.[0]?.replace(/[.,)\]"']+$/, "") ?? "";
  if (clean) downloadUrl = clean;
  check("delivery key reported", !!deliveryKey, deliveryKey);
  check("download URL shared", !!downloadUrl, (downloadUrl || "").slice(0, 80));

  // 5. fetch the zip. LLMs often normalize %2B to "+" when copying long
  // presigned URLs, which breaks the SigV4 token (S3 reads "+" as space).
  // Re-encode bare "+" in the query back to %2B before fetching.
  // Product fix (short redirect links) is a launch-review item.
  if (downloadUrl) {
    const fixed = downloadUrl.replace(/\+/g, "%2B");
    const dl = await fetch(fixed);
    const buf = Buffer.from(await dl.arrayBuffer());
    const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
    check("download URL fetches a zip", dl.ok && isZip, `http=${dl.status} bytes=${buf.length}`);
    if (!dl.ok || !isZip) throw new Error("bad deliverable");
    console.log(`DOWNLOAD: ${downloadUrl}`);
  }

  // 6. end.
  const b5 = await bind("img-end");
  const r7 = await send({ skill: "crew-end", task_id: taskId, buyerAddress: account.address, nonce: b5.nonce, buyerSig: b5.sig });
  check("crew-end ends rental", (r7?.result as any)?.state === "ended");
  console.log("hire-image GREEN");
}
void main().catch((e) => { console.error("FATAL", e); process.exit(1); });
