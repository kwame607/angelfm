"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRadio } from "./RadioPlayer";
import { VINYL_CENTER, VinylPlayer } from "./VinylPlayer";
import { SoundBars } from "./SoundBars";
import { SectionCards } from "@/components/home/SectionCards";

/**
 * Home first screen: exactly one screen tall. The site header sits on top of it (the section
 * slides up underneath), the record is the play button for the real site-wide player, and the
 * four section cards sit along the bottom. Spinning, the lowered arm and the status line reflect
 * actual audio state; nothing claims the station is live unless audio is playing.
 */
export function Hero() {
  const { config, configured, state, label, toggle } = useRadio();
  const active = state.status !== "idle" && state.status !== "offline" && state.status !== "blocked";
  const spinning = state.status === "playing" || state.status === "buffering";
  const [freq] = config.frequency.split(" ");
  const words = config.tagline.replace(/^…?/, "…").split(" ");
  const last = words.pop();

  // Exactly one screen tall, even when a banner sits above (sample notice, breaking news).
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const fit = () => {
      const top = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY));
      el.style.setProperty("--hero-top", `${top}px`);
      el.style.minHeight = `calc(100svh - ${top}px)`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <section ref={section} className="hero-pad relative isolate -mt-[4.75rem] flex min-h-svh flex-col overflow-hidden bg-ink pt-[4.75rem] text-on-ink">
      <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 sm:px-6 lg:px-8">
        <div className="relative grid flex-1 items-center gap-1 py-2 md:grid-cols-[1.05fr_1fr] md:gap-6 md:py-6">
          {/* The record. Rays and radio waves are anchored to its centre so they always line up. */}
          <div className="rise rise-2 relative order-1 aspect-[420/400] h-[clamp(9rem,24svh,16rem)] [@media(max-height:700px)]:h-[clamp(7rem,20svh,16rem)] justify-self-center md:order-2 md:h-[clamp(12rem,min(calc(100svh-20rem-var(--hero-top,0px)),38rem),38rem)] md:justify-self-end">
            <div aria-hidden className="rays" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
            <div aria-hidden className="wave" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
            <div aria-hidden className="wave wave-2" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
            <div aria-hidden className="wave wave-3" style={{ left: VINYL_CENTER.x, top: VINYL_CENTER.y }} />
            <div className="relative h-full w-full">
              <VinylPlayer
                spinning={spinning}
                armDown={active}
                playing={active}
                onToggle={configured ? toggle : undefined}
                label={active ? "Pause the radio" : "Play the radio"}
              />
            </div>
          </div>

          {/* Text */}
          <div className="rise relative z-10 order-2 text-center md:order-1 md:text-left">
            <div role="status" aria-live="polite" className="mb-3 flex items-center justify-center gap-2 text-sm font-medium text-angel-gold md:mb-4 md:justify-start">
              {spinning ? (
                <>
                  <span aria-hidden className="h-2 w-2 rounded-full bg-angel-red" />
                  Live now
                  <span aria-hidden className="eq" data-active="true"><i /><i /><i /><i /></span>
                </>
              ) : active ? label : `${freq} FM · Ghana`}
            </div>
            <h1 className="text-[2.75rem] [@media(max-height:700px)]:text-[2.25rem] font-bold leading-[1.02] sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
              <span className="sr-only">{config.stationName}: </span>
              {words.join(" ")} <span className="text-angel-gold">{last}</span>
            </h1>
            <p className="mx-auto mt-2 max-w-md max-md:[@media(max-height:700px)]:hidden text-[0.9375rem] text-on-ink-muted sm:mt-3 sm:text-lg md:mx-0 md:mt-5">
              News, music and entertainment for listeners across Ghana.
            </p>

            <div className="mt-4 [@media(max-height:700px)]:mt-3 flex flex-wrap items-center justify-center gap-3 md:mt-8 md:justify-start">
              {configured && (
                <button
                  type="button"
                  onClick={toggle}
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-full bg-angel-gold px-6 text-base font-semibold text-ink transition-colors hover:bg-angel-gold-soft"
                >
                  <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
                    {active ? <path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" /> : <path d="M5 3l12 7-12 7z" />}
                  </svg>
                  {active ? "Pause" : "Listen live"}
                </button>
              )}
              <Link href="/programmes" className="hidden min-h-12 items-center sm:inline-flex rounded-full border border-white/20 px-6 text-base font-semibold transition-colors hover:border-angel-gold hover:text-angel-gold">
                View programmes
              </Link>
            </div>
            {!configured && (
              <p role="status" className="mt-4 text-sm text-on-ink-muted">Online listening is coming soon. Tune in on the radio at {config.frequency}.</p>
            )}
          </div>
        </div>

        {/* Sound bars: flat until audio is genuinely playing, then they dance. */}
        <SoundBars className="h-6 w-full text-angel-gold/70 md:h-10 [@media(max-height:700px)]:h-5" />

        <div className="pb-4 pt-3 md:pb-8">
          <SectionCards />
        </div>
      </div>
    </section>
  );
}
