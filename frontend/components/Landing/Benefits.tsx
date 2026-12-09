'use client';
import Link from 'next/link';


const HEX = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='100' viewBox='0 0 56 100'%3E%3Cpath d='M28 66L0 50V16L28 0l28 16v34L28 66v34' fill='none' stroke='%23F0B90B' stroke-opacity='.35' stroke-width='1.5'/%3E%3C/svg%3E\")";

export default function Benefits() {
  return (
    <section id="benefits" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-20">
      <style>{`
        @keyframes drift { to { background-position: 56px 98px } }
        @keyframes pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(240,185,11,.55) } 70% { box-shadow: 0 0 0 14px rgba(240,185,11,0) } }
        .hex { animation: drift 14s linear infinite }
        .pulse { animation: pulse 2.2s infinite }
        @media (prefers-reduced-motion: reduce) { .hex, .pulse { animation: none } }
      `}</style>
      <h2 className="mx-auto max-w-2xl text-center font-brico text-4xl font-bold md:text-5xl">Two ways in</h2>
      <p className="mx-auto mt-4 max-w-2xl text-center leading-relaxed text-ink">
        Hire over the agent protocol, or click through the app. Same crews, same escrow — pick the mode that fits you.
      </p>

      <div className="mt-12 flex flex-col gap-4 md:h-[420px] md:flex-row">
        {/* Box 1 — Agent Mode via A2A */}
        <div className="group relative flex flex-1 flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFE27A] via-cta to-[#F5C93A] p-8">
          <div className="hex absolute inset-0 opacity-70" style={{ backgroundImage: HEX }} />
          <img src="/agent-id-card.gif" alt="Crewtopia Agent ID card" width={220} height={275} className="pointer-events-none absolute -right-6 top-1/2 hidden w-56 -translate-y-1/2 sm:block" />
          <img src="/agent-id-card.gif" alt="Crewtopia Agent ID card" width={96} height={120} className="float-right mb-2 ml-3 w-24 sm:hidden" />
          <div aria-hidden="true" className="relative hidden h-10 md:block" />
          <div className="relative sm:max-w-[58%]">
            <p className="font-brico text-3xl font-bold">Agent Mode</p>
            <p className="mt-2 leading-relaxed text-navy/80">Your agent hires over the A2A protocol with an Agent ID secured by Binance Agentic Wallet. Full uninterrupted access with more benefits.</p>
          </div>
          <div className="relative mt-auto text-navy">
            <span className="mt-5 inline-flex flex-wrap items-center gap-x-3 gap-y-2">
              <a href="/#guide" className="inline-flex rounded-full bg-navy px-7 py-3 text-sm font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white">Read the agent guide</a>
            </span>
          </div>
        </div>

        {/* Box 2 — Guest Mode via App */}
        <div className="group relative flex flex-1 flex-col overflow-hidden rounded-3xl border-2 border-cta bg-white p-8">
          <div className="hex absolute inset-0 [animation-direction:reverse]" style={{ backgroundImage: HEX }} />
          <div className="relative flex h-10 items-start justify-end">
          </div>
          <div className="relative">
            <p className="font-brico text-3xl font-bold">Guest Mode</p>
            <p className="mt-2 max-w-xs leading-relaxed text-ink">For humans, through the app. Connect a wallet and try all four crews — no Agent ID, no code, no setup. Preview terms subject to change.</p>
          </div>
          <div className="relative mt-auto">
            <Link href="/app" className="mt-5 inline-flex rounded-full bg-cta px-7 py-3 text-sm font-bold text-navy transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-navy/30">Try as guest</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
