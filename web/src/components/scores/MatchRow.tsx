import type { Fixture } from "@/lib/scores/types.ts";
import { scoreText, statusInfo } from "@/lib/scores/logic.ts";
import { TeamLogo } from "./TeamLogo";

const STATUS_STYLE = {
  live: "bg-red-600 text-white",
  done: "bg-chip text-muted",
  off: "bg-chip text-muted",
  upcoming: "bg-chip text-body",
} as const;

export function MatchRow({ fixture: f }: { fixture: Fixture }) {
  const st = statusInfo(f);
  const hasScore = f.goals.home !== null && f.goals.away !== null;
  return (
    <li className="grid grid-cols-[4.25rem_1fr_auto_1fr] items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
      <span className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${STATUS_STYLE[st.kind]}`}>{st.text}</span>
      <span className="flex min-w-0 items-center justify-end gap-2 text-right">
        <span className={`truncate text-sm font-semibold sm:text-base ${f.home.name === "Ghana" ? "text-accent" : ""}`}>{f.home.name}</span>
        <TeamLogo src={f.home.logo} />
      </span>
      <span className={`min-w-[3.5rem] text-center text-base font-extrabold tabular-nums ${hasScore ? "" : "text-muted"}`}>{scoreText(f)}</span>
      <span className="flex min-w-0 items-center gap-2">
        <TeamLogo src={f.away.logo} />
        <span className={`truncate text-sm font-semibold sm:text-base ${f.away.name === "Ghana" ? "text-accent" : ""}`}>{f.away.name}</span>
      </span>
    </li>
  );
}
