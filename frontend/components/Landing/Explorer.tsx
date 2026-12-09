'use client';

import { useEffect, useState } from 'react';
import { getChainConfig } from '@/lib/chains';
import { useNetwork } from '@/lib/network';

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? '';
const PAGE = 20;
const LIMIT_MAX = 50;

interface Hire {
  taskId: string;
  team: string;
  teamId: string;
  buyer: string;
  /** SPACE ID handle when the buyer wallet has one (mainnet). Shown with .ai suffix. */
  handle?: string | null;
  /** 'founding' when the buyer holds >= 10,000 $CREW. */
  crewBadge?: 'founding' | null;
  minutes: number;
  totalU: string;
  status: string;
  jobId: string;
  createdAt: string;
  source?: 'app' | 'a2a';
}

function short(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

function ago(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const STATUS_STYLE: Record<string, string> = {
  working: 'bg-emerald-100 text-emerald-800',
  funding: 'bg-amber-100 text-amber-800',
  ended: 'bg-gray-100 text-ink/60',
};

const TEAMS = ['dev-crew', 'voice-crew', 'image-crew', 'video-crew'];
const SOURCES = ['app', 'a2a'];
const STATUSES = ['working', 'funding', 'ended'];

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase transition ${
        active ? 'bg-navy text-white' : 'bg-mist text-ink/60 hover:text-navy'
      }`}
    >
      {children}
    </button>
  );
}

export default function Explorer() {
  const [hires, setHires] = useState<Hire[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [team, setTeam] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const { chainKey } = useNetwork();
  const cfg = getChainConfig(chainKey);
  const commerce = cfg.contracts.commerce;

  useEffect(() => {
    let alive = true;
    fetch(`${API}/rent/io/hires?limit=${limit}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (!alive) return;
        setHires(Array.isArray(b?.hires) ? b.hires : []);
        setTotal(typeof b?.total === 'number' ? b.total : null);
      })
      .catch(() => {
        if (alive) {
          setHires([]);
          setTotal(null);
        }
      });
    return () => {
      alive = false;
    };
  }, [limit]);

  const all = hires ?? [];
  const filtered = all.filter(
    (h) =>
      (!team || h.teamId === team) &&
      (!source || (h.source ?? 'app') === source) &&
      (!status || h.status === status),
  );
  const totalU = all.reduce((sum, h) => sum + (Number(h.totalU) || 0), 0);

  return (
    <section id="explorer" className="mx-auto max-w-6xl px-6 pb-14 pt-4 md:pb-20 md:pt-6">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ink/70">
          Onchain proof
        </p>
        <h2 className="mt-4 font-brico text-4xl font-bold md:text-5xl">Live hires</h2>
        <p className="mt-4 leading-relaxed text-ink">
          Every rental lives onchain with its buyer, team and budget open for anyone to verify.
        </p>
        {hires !== null && hires.length > 0 && (
          <div className="mt-6 flex items-center justify-center gap-2.5">
            <span className="rounded-full bg-mist px-4 py-1.5 font-mono text-xs font-bold text-navy">
              {(total ?? hires.length)} hire{(total ?? hires.length) === 1 ? '' : 's'}
            </span>
            <span className="rounded-full bg-mist px-4 py-1.5 font-mono text-xs font-bold text-navy">
              {totalU.toFixed(3)} $U transacted
            </span>
          </div>
        )}
      </div>

      {hires !== null && hires.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <Pill active={team === null} onClick={() => setTeam(null)}>
            All teams
          </Pill>
          {TEAMS.map((t) => (
            <Pill key={t} active={team === t} onClick={() => setTeam(team === t ? null : t)}>
              {t.replace('-crew', '')}
            </Pill>
          ))}
          <span className="mx-1 text-ink/30">·</span>
          <Pill active={source === null} onClick={() => setSource(null)}>
            App + A2A
          </Pill>
          {SOURCES.map((s) => (
            <Pill key={s} active={source === s} onClick={() => setSource(source === s ? null : s)}>
              {s}
            </Pill>
          ))}
          <span className="mx-1 text-ink/30">·</span>
          <Pill active={status === null} onClick={() => setStatus(null)}>
            Any status
          </Pill>
          {STATUSES.map((s) => (
            <Pill key={s} active={status === s} onClick={() => setStatus(status === s ? null : s)}>
              {s}
            </Pill>
          ))}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-gray-200">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-mist font-mono text-[11px] uppercase tracking-widest text-ink/60">
              <th className="px-4 py-3 font-semibold">Team</th>
              <th className="px-4 py-3 font-semibold">Buyer</th>
              <th className="px-4 py-3 font-semibold">Via</th>
              <th className="px-4 py-3 font-semibold">Time</th>
              <th className="px-4 py-3 font-semibold">Budget</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {hires === null && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink/60">
                  Loading onchain hires…
                </td>
              </tr>
            )}
            {hires !== null &&
              filtered.map((h) => (
                <tr key={`${h.jobId}-${h.taskId}`} className="border-b border-gray-100 last:border-0">
                  <td className="px-4 py-3 font-bold text-navy">
                    {h.team}{' '}
                    {commerce ? (
                      <a
                        href={`${cfg.explorer}/address/${commerce}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs font-semibold text-cta no-underline hover:underline"
                        title={`Escrow job ${h.jobId} on ${cfg.label}`}
                      >
                        ↗
                      </a>
                    ) : (
                      <span
                        className="font-mono text-xs text-ink/50"
                        title={`Job ${h.jobId} — contract pending on ${cfg.label}`}
                      >
                        #{h.jobId}
                      </span>
                    )}
                  </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink" title={h.buyer}>
                      {h.handle ? (
                        <a
                          href={`https://agentid.prd.space.id/metadata/${h.handle}.json`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-navy hover:underline"
                          title={`Agent ID ${h.handle} · wallet ${h.buyer}`}
                        >
                          {h.handle}.ai
                        </a>
                      ) : (
                        short(h.buyer)
                      )}
                      {h.crewBadge === 'founding' && (
                        <span
                          className="ml-1.5 rounded-full bg-cta px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-navy"
                          title="Founding holder: 10,000+ $CREW"
                        >
                          Founder
                        </span>
                      )}
                    </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${h.source === 'a2a' ? 'bg-violet-100 text-violet-800' : 'bg-sky-100 text-sky-800'}`} title={h.source === 'a2a' ? 'Hired by an autonomous agent over A2A' : 'Hired via the app UI'}>
                      {h.source ?? 'app'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink/70" title={h.createdAt}>
                    {h.minutes}m · {ago(h.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-navy">{h.totalU} U</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${STATUS_STYLE[h.status] ?? 'bg-gray-100 text-ink/60'}`}>
                      {h.status}
                    </span>
                  </td>
                </tr>
              ))}
            {hires !== null && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink/60">
                  No hires match — clear a filter or be the first to put a team to work.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {hires !== null && (total ?? hires.length) > limit && limit < LIMIT_MAX && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setLimit(LIMIT_MAX)}
            className="rounded-full border border-gray-200 px-5 py-2 font-mono text-xs font-bold text-navy hover:border-navy"
          >
            Show more ({(total ?? hires.length) - limit} more)
          </button>
        </div>
      )}
    </section>
  );
}
