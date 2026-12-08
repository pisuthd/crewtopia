'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Hexbot, { type HexbotColor, type HexbotRole } from '../Hexbot';
import { getFeedbackTally } from '@/lib/feedback';
import { CHAINS, type ChainKey } from '@/lib/chains';
import { useNetwork } from '@/lib/network';

interface TeamCard {
  bot: { color: HexbotColor; role: HexbotRole };
  name: string;
  tagline: string;
  rate: string;
  model: string;
  slug: string;
  shot: string;
  live: boolean;
}

/** 8004scan agent page per chain (ids come from the chain config). */
function explorerUrl(chainKey: ChainKey, slug: string): string | null {
  const id = CHAINS[chainKey]?.agentIds[slug];
  if (!id) return null;
  const host = chainKey === 'mainnet' ? 'https://8004scan.io' : 'https://testnet.8004scan.io';
  const net = chainKey === 'mainnet' ? 'bsc' : 'bsc-testnet';
  return `${host}/agents/${net}/${id}`;
}

// Video + Image + Voice + Dev; shots reuse existing screenshots until
// per-team captures land (Video→4, Voice→7, Dev→2, Image→9).
const cards: TeamCard[] = [
  {
    bot: { color: 'lagoon', role: 'director' },
    name: 'Video Crew',
    tagline: 'Turn ideas into short videos with FLUX 3. Create visual content for products, brands, and creative projects.',
    rate: '6 U/hr',
    model: 'FLUX 3',
    slug: 'video-crew',
    shot: '/video-team.png',
    live: true,
  },
  {
    bot: { color: 'grape', role: 'generator' },
    name: 'Image Crew',
    tagline: 'Turn ideas into striking visuals with Muse Image. Campaigns, brand assets, and social content, ready to post.',
    rate: '2 U/hr',
    model: 'Muse Image',
    slug: 'image-crew',
    shot: '/image-team.png',
    live: true,
  },
  {
    bot: { color: 'coral', role: 'pm' },
    name: 'Voice Crew',
    tagline: 'Put an AI voice team in front of your audience. Answer questions, guide event attendees, or conduct real-time conversations.',
    rate: '3 U/hr',
    model: 'ElevenLabs Speech Engine',
    slug: 'voice-crew',
    shot: '/voice-team.png',
    live: true,
  },
  {
    bot: { color: 'honey', role: 'frontend' },
    name: 'Dev Crew',
    tagline: 'Turn a brief into running software. Landing pages, web apps, and prototypes, built live.',
    rate: '1 U/hr',
    model: 'Muse Spark',
    slug: 'dev-crew',
    shot: '/dev-team.png',
    live: true,
  },
];

const SWITCH_MS = 5000;

export default function Teams() {
  const [active, setActive] = useState(0);
  const paused = useRef(false);
  const card = cards[active];
  const { chainKey } = useNetwork();
  const [tally, setTally] = useState<{ count: number; avg: number } | null>(null);
  const url = explorerUrl(chainKey, card.slug);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!paused.current) setActive((a) => (a + 1) % cards.length);
    }, SWITCH_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setTally(null);
    if (!card.live) return;
    let alive = true;
    getFeedbackTally(card.slug, chainKey).then((t) => {
      if (alive && t && t.count > 0) setTally({ count: t.count, avg: t.avg });
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [card.slug, card.live, chainKey]);

  const select = (i: number) => setActive(i);

  return (
    <section id="team" className="mx-auto max-w-6xl px-6 py-14 md:py-20">
      <div className="max-w-2xl">
        <h2 className="font-brico text-4xl font-bold md:text-5xl">
          Meet the teams
        </h2>
        <p className="mt-4 leading-relaxed text-ink">
          Hire specialized AI teams to turn your ideas into real deliverables. See their work unfold live and pay only for the execution time you use.
        </p>
      </div>

      <div className="mt-12 flex flex-col gap-6 md:flex-row md:gap-8">
        <div
          role="tablist"
          aria-label="Teams"
          className="flex shrink-0 gap-2 overflow-x-auto md:w-64 md:flex-col md:overflow-visible"
        >
          {cards.map((c, i) => (
            <button
              key={c.slug}
              role="tab"
              aria-selected={i === active}
              onClick={() => select(i)}
              onMouseEnter={() => { paused.current = true; }}
              onMouseLeave={() => { paused.current = false; }}
              onFocus={() => { paused.current = true; }}
              onBlur={() => { paused.current = false; }}
              className={`relative flex min-w-44 items-center gap-3 rounded-2xl border p-4 pl-5 text-left transition md:min-w-0 ${
                i === active
                  ? 'border-gray-300'
                  : 'border-gray-200 hover:border-gray-400'
              }`}
            >
              {i === active && (
                <span aria-hidden="true" className="absolute bottom-4 left-0 top-4 w-[3px] rounded-full bg-navy" />
              )}
              <span className="rounded-full ring-2 ring-white">
                <Hexbot color={c.bot.color} role={c.bot.role} size="xs" blinkDelay={`-${i * 1.4}s`} label={`${c.name} hexbot`} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-brico text-base font-bold text-navy">{c.name}</span>
                <span className="block truncate text-xs text-ink/70">{c.tagline}</span>
              </span>
            </button>
          ))}
        </div>

        <div
          key={card.slug}
          className="min-w-0 flex-1"
          onMouseEnter={() => { paused.current = true; }}
          onMouseLeave={() => { paused.current = false; }}
        >
          <div className="relative overflow-hidden rounded-2xl border border-gray-200 shadow-xl">
            <img
              src={card.shot}
              alt={`${card.name} workspace preview`}
              className="h-auto w-full"
            />
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 font-mono text-xs font-bold text-navy shadow backdrop-blur">
              {card.model}
            </span>
            <span className="absolute right-4 top-4 rounded-full bg-navy px-3 py-1.5 font-mono text-xs font-bold text-white shadow">
              {card.rate}
            </span>
            <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-5 shadow-xl backdrop-blur md:inset-x-6 md:bottom-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-brico text-2xl font-bold text-navy">{card.name}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">{card.tagline}</p>
                  {tally && (
                    <p className="mt-1.5 text-xs font-semibold text-navy" title="Buyer ratings recorded onchain">
                      ★ {tally.avg.toFixed(1)} · {tally.count} onchain rating{tally.count === 1 ? '' : 's'}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:w-44 sm:self-stretch sm:justify-end">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy transition hover:border-navy/40"
                    >
                      8004scan <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <span className="mt-auto inline-flex items-center justify-center rounded-xl border border-dashed border-gray-200 bg-white px-4 py-2.5 font-mono text-[11px] text-ink/50">
                      ID pending
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
