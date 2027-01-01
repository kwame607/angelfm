"use client";

import { useSyncExternalStore } from "react";

const TZ = "Africa/Accra";
const noop = () => () => {};

/** "YYYY-MM-DD" in Accra time. Empty string on the server so markup matches during hydration. */
function snapshot(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Stacked date block for the masthead. The left side shows day and month, the right side the year. */
export function MastheadDate({ side }: { side: "left" | "right" }) {
  const key = useSyncExternalStore(noop, snapshot, () => "");
  const [y = "", m = "", d = ""] = key.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const top = side === "left" ? d : y.slice(0, 2);
  const bottom = side === "left" ? (m ? months[Number(m) - 1] : "") : y.slice(2);
  return (
    <p
      aria-hidden={!key}
      className={`np-display flex min-h-[3.25rem] flex-col text-[1.625rem] leading-[1.05] tabular-nums sm:min-h-[4.25rem] sm:text-[2.25rem] ${side === "right" ? "items-end text-right" : ""}`}
      suppressHydrationWarning
    >
      <span>{top || "\u00a0"}</span>
      <span>{bottom || "\u00a0"}</span>
    </p>
  );
}
