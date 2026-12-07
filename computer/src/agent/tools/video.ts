// Video generation via Black Forest Labs FLUX (text-to-video, 5s draft).
// BFL-direct with the shared BFL key (same hook-injected pattern as the
// Meta key) — video models live on api.bfl.ai only. Async by nature:
// submit once, poll to Ready, download the mp4 before its URL expires
// (~1-2h), save under workspace/generated/ and return chat-ready markdown
// pointing at GET /files/view (inline).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tool } from '@openai/agents';
import { z } from 'zod';
import { PORT, WORKSPACE_DIR } from '../../core/config.js';
import { approvalPolicy, guarded, type GuardOpts } from '../../core/guard.js';
import { bflApiKey } from '../../providers/providers.js';
import { inside } from './paths.js';

const BFL_VIDEO_URL = 'https://api.bfl.ai/v1/flux-3-video';
const BFL_RESULT_URL = 'https://api.bfl.ai/v1/get_result';
const POLL_MS = 6000;
const TIMEOUT_MS = 60_000;
const TERMINAL = new Set(['Ready', 'Request Moderated', 'Content Moderated', 'Error', 'Task not found']);

/** Public base the browser uses to reach this server (dev: localhost). */
function publicBase(): string {
  return process.env.AGENT_PUBLIC_URL ?? `http://127.0.0.1:${PORT}`;
}

function viewMarkdown(relPath: string, alt: string): string {
  const url = `${publicBase()}/files/view?path=${encodeURIComponent(relPath)}`;
  return `![${alt}](${url})`;
}

/** Hard cap: max clips per rental (default 2 = one take + one re-shoot).
 * Counts mp4s already in workspace/generated/ — survives restarts, and the
 * buyer can't talk the bot past it. Protects the BFL wallet from runaway
 * "options" and poll-loop re-shoots. */
function clipBudgetLeft(): { left: number; max: number } {
  const max = Math.max(1, parseInt(process.env.MAX_CLIPS_PER_RENTAL ?? '2', 10) || 2);
  let have = 0;
  try {
    have = readdirSync(`${WORKSPACE_DIR}/generated`).filter((f) => f.toLowerCase().endsWith('.mp4')).length;
  } catch {
    have = 0;
  }
  return { left: Math.max(0, max - have), max };
}

function stemOf(ext: string): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `clip-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
}

async function bflPost(path: string, key: string, body: Record<string, unknown>): Promise<any> {
  const res = await fetch(`${path}`, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json', 'x-key': key },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`BFL submit HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function bflPoll(pollingUrl: string, key: string): Promise<any> {
  const deadline = Date.now() + 40 * 60_000; // BFL renders take minutes; never hang a rental forever
  for (;;) {
    if (Date.now() > deadline) throw new Error('BFL clip polling timed out after 40 min — check the task status or retry.');
    await new Promise((r) => setTimeout(r, POLL_MS));
    let r: Response;
    try {
      const url = pollingUrl.startsWith('http') ? pollingUrl : `${BFL_RESULT_URL}?id=${encodeURIComponent(pollingUrl)}`;
      r = await fetch(url, { headers: { 'x-key': key, accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    } catch {
      continue; // network blip — task keeps running server-side, keep polling
    }
    if (r.status === 429) {
      await new Promise((rr) => setTimeout(rr, 10000));
      continue;
    }
    const result: any = await r.json().catch(() => ({}));
    if (!TERMINAL.has(result.status)) continue;
    if (result.status !== 'Ready') throw new Error(`BFL clip ended as ${result.status}: ${JSON.stringify(result).slice(0, 300)}`);
    return result;
  }
}

export function createVideoTools(opts: GuardOpts): Array<ReturnType<typeof tool>> {
  const generate = tool({
    strict: true,
    name: 'generate_video_clip',
    description:
      'Generate a short 5-second video clip from a text description with FLUX (Black Forest Labs). ' +
      'Use whenever the user asks for a video, clip, or product ad. ' +
      'The mp4 is saved to the workspace and shown in chat automatically — just briefly say what you made.',
    parameters: z.object({
      prompt: z.string().describe('Shot description (subject, action, camera, mood, no on-screen text unless asked)'),
      aspect_ratio: z.string().optional().describe('One of 16:9 (default), 9:16, 1:1, 4:3'),
    }),
    execute: guarded(
      'generate_video_clip',
      (a: { prompt: string }) => a.prompt.slice(0, 120),
      async (a: { prompt: string; aspect_ratio?: string }) => {
        const { left, max } = clipBudgetLeft();
        if (left <= 0) {
          throw new Error(`Clip budget reached (${max} per rental) — deliver what exists or ask the buyer to extend. No more generations this rental.`);
        }
        const key = bflApiKey();
        if (!key) throw new Error('Video generation is not configured (no BFL API key on the server).');
        const sub: any = await bflPost(BFL_VIDEO_URL, key, {
          mode: 't2v',
          prompt: a.prompt,
          duration: 5,
          resolution: 'hd',
          aspect_ratio: a.aspect_ratio ?? '16:9',
          generate_audio: false,
          draft: true,
        });
        const done: any = await bflPoll(String(sub.polling_url ?? sub.id), key);
        const sample: string | undefined = done?.result?.sample ?? done?.result?.samples?.[0];
        if (!sample) throw new Error('BFL returned no video sample.');
        const res = await fetch(sample, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!res.ok) throw new Error(`BFL sample download HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const rel = `generated/${stemOf('mp4')}`;
        mkdirSync(`${WORKSPACE_DIR}/generated`, { recursive: true });
        writeFileSync(inside(rel), buf);
        opts.onUsage?.({ kind: 'video', unit: 'clips', quantity: 1, detail: a.prompt.slice(0, 120) });
        opts.onFileSaved?.(rel);
        return `${viewMarkdown(rel, a.prompt.slice(0, 80))}\n\nSaved to ${rel} (${(buf.length / 1024 / 1024).toFixed(1)} MB). VIDEO_USAGE clips=1`;
      },
      opts,
    ),
    needsApproval: approvalPolicy('generate_video_clip', (a: { prompt: string }) => a.prompt.slice(0, 120)),
  });

  return [generate];
}
