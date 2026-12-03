"use client";

import Link from "next/link";
import { useRadio } from "./RadioPlayer";
import { SoundBars } from "./SoundBars";
import { VINYL_CENTER, VinylPlayer } from "./VinylPlayer";

/**
 * Homepage hero: a big record on a turntable. The record is the play button for the real,
 * site-wide player. Spinning, the lowered arm and the status text reflect actual audio
 * state; nothing claims the station is live unless audio is playing.
 */
export function Hero() {
  const { config, configured, state, label, toggle } = useRadio();
  const active = state.status !== "idle" && state.status !== "offline" && state.status !== "blocked";
  const spinning = state.status === "playing" || state.status === "buffering";
  const [freq] = config.frequency.split(" ");

  return (
    <section className="relative mt-4 overflow-hidden bg-ink text-on-ink">
      <div className="mx-auto flex max-w-7xl flex-col md:min-h-[50rem] md:flex-row md:items-center">
        {/* Text */}
        <div className="rise relative z-10 px-6 pb-12 pt-6 sm:px-10 md:w-[46%] md:py-20 lg:pl-12">
          <p className="mb-4 text-sm font-medium text-angel-gold">{freq} FM · Ghana</p>
          <h1 className="text-5xl font-bold leading-[1.02] sm:text-7xl">
            <span className="sr-only">{config.stationName}: </span>
            {config.tagline.replace(/^…?/, "…")}
          </h1>
          <p className="mt-5 max-w-md text-lg text-on-ink-muted">News, music and entertainment for listeners across Ghana.</p>

          {configured ? (
            <div className="mt-8">
              <p className="font-display text-xl font-bold">{state.status === "idle" ? "Listen online" : label}</p>
              <p className="mt-1 text-sm text-on-ink-muted">
                {active ? "Tap the record to stop." : "Tap the record to play."}{" "}
                <Link href="/listen" className="underline underline-offset-4 hover:text-on-ink">Open the player</Link>
              </p>
              <div className="mt-5 flex h-10 max-w-xs items-end">
                {active ? <SoundBars className="h-full w-full text-angel-gold/80" /> : <div aria-hidden className="h-px w-full bg-white/15" />}
              </div>
            </div>
          ) : (
            <div role="status" className="mt-8 max-w-sm rounded-2xl border border-white/15 bg-white/5 px-5 py-4">
              <p className="font-semibold">Online listening is coming soon.</p>
              <p className="mt-0.5 text-sm text-on-ink-muted">Tune in on the radio at {config.frequency}.</p>
            </div>
          )}

          <nav aria-label="Quick links" className="mt-8 flex flex-wrap gap-2">
            {[["Latest news", "/news"], ["Sports", "/sports"], ["World", "/world"], ["Programmes", "/programmes"]].map(([text, href]) => (
              <Link key={href} href={href} className="inline-flex min-h-10 items-center rounded-full border border-white/15 px-4 text-sm font-semibold transition-colors hover:border-angel-gold hover:text-angel-gold">{text}</Link>
            ))}
          </nav>
        </div>

        {/* The record. Rays and radio waves are anchored to its centre so they always line up. */}
        <div className="rise rise-2 relative order-first ml-[2vw] mt-4 w-[92vw] shrink-0 md:order-none md:absolute md:right-[-2rem] md:top-1/2 md:ml-0 md:mt-0 md:w-[44rem] md:-translate-y-1/2 lg:right-0 lg:w-[50rem]">
          <div aria-hidden className="rays" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
          <div aria-hidden className="wave" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
          <div aria-hidden className="wave wave-2" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
          <div aria-hidden className="wave wave-3" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
          <div className="relative">
            <VinylPlayer
              spinning={spinning}
              armDown={active}
              playing={active}
              onToggle={configured ? toggle : undefined}
              label={active ? "Pause the radio" : "Play the radio"}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
