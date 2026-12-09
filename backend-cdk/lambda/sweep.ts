import type { ScheduledEvent } from 'aws-lambda';
import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { keccak256, stringToHex, createPublicClient, http, formatEther } from 'viem';
import { bsc } from 'viem/chains';
import { JobStatus } from '@bnbagent/sdk';
import { ddb, TABLE, getEscrow } from './a2a/clients';
import { getTask, putTask } from './a2a/store';
import type { StoredTask } from './a2a/types';
import { deliveryExists } from './sandbox';
import { terminateVm } from './a2a/vm';
import { receiptUrl } from './a2a/rpc';

/**
 * Hourly settlement sweep (EventBridge cron). One handler for both paths —
 * A2A and app tasks live in the same table.
 *
 * Per ended task (active working/funding rentals are NEVER touched):
 * - chain FUNDED + delivery uploaded → submit the deliverable hash
 * - chain SUBMITTED + dispute window passed → settle (provider gets paid)
 * - chain FUNDED + no delivery → claimRefund (buyer gets it back)
 * - COMPLETED / EXPIRED / no jobId → skip
 *
 * Submit one hour, settle the next: the 15-min dispute gap falls out
 * naturally from the hourly cadence. Everything is permissionless except
 * submit (provider key); failures log and retry next hour.
 */

const MIN_PROVIDER_BNB = 0.0002;

async function providerBnb(): Promise<number> {
  const { provider } = await getEscrow();
  const c = createPublicClient({ chain: bsc, transport: http('https://bsc-dataseed.binance.org/') });
  const bal = await c.getBalance({ address: provider as `0x${string}` });
  return Number(formatEther(bal));
}

export const handler = async (_event: ScheduledEvent): Promise<void> => {
  console.log('[sweep] tick start');
  const gas = await providerBnb().catch((e) => {
    console.log('[sweep] provider balance read failed, aborting:', (e as Error).message);
    return -1;
  });
  if (gas < 0) return;
  console.log(`[sweep] provider BNB: ${gas}`);
  if (gas < MIN_PROVIDER_BNB) {
    console.log('[sweep] provider gas too low, skipping (fund the escrow provider wallet)');
    return;
  }

  const found = await ddb.send(new ScanCommand({ TableName: TABLE })).catch((e) => {
    console.log('[sweep] task scan failed:', (e as Error).message);
    return null;
  });
  if (!found) return;
  const tasks = ((found.Items ?? []) as StoredTask[]).filter(
    (t) => (t.status === 'ended' || t.status === 'submitted') && t.jobId,
  );
  console.log(`[sweep] ${tasks.length} ended/submitted tasks with jobs`);
  const { client: escrow } = await getEscrow();
  const window = Number(await escrow.policy.disputeWindow().catch(() => 900));
  const now = Math.floor(Date.now() / 1000);

  for (const t of tasks) {
    try {
      const task = (await getTask(t.taskId).catch(() => null)) ?? t;
      const allJobIds = [BigInt(task.jobId!), ...(task.renewalJobs ?? []).map((r) => BigInt(r.jobId))];
      // Refresh chain state per job.
      const states = await Promise.all(
        allJobIds.map(async (j) => {
          try {
            const job: any = await escrow.getJob(j);
            return { id: j, status: Number(job.status), submittedAt: Number(job.submittedAt) };
          } catch {
            return { id: j, status: -1, submittedAt: 0 };
          }
        }),
      );
      if (states.every((s) => s.status === JobStatus.COMPLETED)) {
        if (task.status !== 'completed') {
          task.status = 'completed';
          await putTask(task).catch(() => {});
          console.log(`[sweep] ${task.taskId}: already COMPLETED on-chain, synced`);
        }
        continue;
      }
      if (states.every((s) => s.status === JobStatus.EXPIRED || s.status === -1)) {
        console.log(`[sweep] ${task.taskId}: EXPIRED on-chain, nothing actionable`);
        continue;
      }
      // 1. Submit anything funded that has a delivery but no submit yet.
      for (const s of states) {
        if (s.status !== JobStatus.FUNDED) continue;
        const hasHash = !!task.deliverable?.hash;
        const hasFiles = await deliveryExists(task.taskId).catch(() => false);
        if (!hasHash && !hasFiles) continue;
        const hash = (task.deliverable?.hash ?? keccak256(stringToHex(`crewtopia-delivery-${task.taskId}`))) as `0x${string}`;
        try {
          const tx: any = await escrow.submit(s.id, hash, { deliverable_url: receiptUrl(task.taskId) });
          console.log(`[sweep] ${task.taskId} job ${s.id}: submitted → ${tx?.transactionHash ?? tx?.hash ?? 'ok'}`);
          task.status = 'submitted';
          task.deliverable = { ...(task.deliverable as any), hash, url: task.deliverable?.url ?? '' };
          await putTask(task).catch(() => {});
        } catch (e) {
          console.log(`[sweep] ${task.taskId} job ${s.id}: submit failed (${(e as Error).message?.slice(0, 120)})`);
        }
      }
      // 2. Settle anything past the dispute window.
      let settledAny = false;
      for (const s of states) {
        if (s.status !== JobStatus.SUBMITTED || !s.submittedAt) continue;
        if (now < s.submittedAt + window) continue;
        try {
          const tx: any = await escrow.settle(s.id);
          console.log(`[sweep] ${task.taskId} job ${s.id}: settled → ${tx?.transactionHash ?? tx?.hash ?? 'ok'}`);
          settledAny = true;
        } catch (e) {
          console.log(`[sweep] ${task.taskId} job ${s.id}: settle failed (${(e as Error).message?.slice(0, 120)})`);
        }
      }
      // 3. Refund funded-but-undelivered ended tasks (nothing will ever submit).
      for (const s of states) {
        if (s.status !== JobStatus.FUNDED) continue;
        if (task.status !== 'ended') continue;
        const hasFiles = await deliveryExists(task.taskId).catch(() => false);
        if (hasFiles || task.deliverable?.hash) continue;
        try {
          const tx: any = await escrow.claimRefund(s.id);
          console.log(`[sweep] ${task.taskId} job ${s.id}: refunded → ${tx?.transactionHash ?? tx?.hash ?? 'ok'}`);
        } catch (e) {
          console.log(`[sweep] ${task.taskId} job ${s.id}: refund failed (${(e as Error).message?.slice(0, 120)})`);
        }
      }
      if (settledAny) {
        const refreshed = await Promise.all(
          allJobIds.map(async (j) => {
            try {
              return Number(((await escrow.getJob(j)) as any).status);
            } catch {
              return -1;
            }
          }),
        );
        if (refreshed.every((st) => st === JobStatus.COMPLETED)) {
          task.status = 'completed';
          const vmNote = await terminateVm(task).catch(() => '');
          await putTask(task).catch(() => {});
          console.log(`[sweep] ${task.taskId}: COMPLETED ${vmNote}`);
        }
      }
    } catch (e) {
      console.log(`[sweep] ${t.taskId}: task error (${(e as Error).message?.slice(0, 120)})`);
    }
  }
  console.log('[sweep] tick done');
};
