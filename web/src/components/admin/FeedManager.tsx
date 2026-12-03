"use client";

import { useKeepForm } from "./use-keep-form";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "./Field";
import type { ActionState } from "@/lib/admin-form";
import { refreshFeedNow, setFeedEnabled } from "@/app/admin/(dashboard)/feeds/actions";

export interface FeedRowData {
  id: string; name: string; creditText: string; termsNote: string; enabled: boolean;
  lastSuccessAgo: string | null; lastError: string | null; newestItemAgo: string | null; itemCount: number; quiet: boolean;
}
const init: ActionState = {};

function Row({ f }: { f: FeedRowData }) {
  const [toggleState, toggle, toggling] = useKeepForm(setFeedEnabled, init);
  const [refreshState, refresh, refreshing] = useKeepForm(refreshFeedNow, init);
  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{f.name} <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${f.enabled ? "bg-green-100 text-green-800" : "bg-chip text-muted"}`}>{f.enabled ? "On" : "Off"}</span></p>
          <p className="text-sm text-muted">Credit shown: {f.creditText}</p>
        </div>
        <div className="flex gap-2">
          <form onSubmit={refresh}>
            <input type="hidden" name="id" value={f.id} />
            <Button type="submit" variant="outline" disabled={refreshing}>{refreshing ? "Fetching…" : "Refresh now"}</Button>
          </form>
          <form onSubmit={toggle}>
            <input type="hidden" name="id" value={f.id} />
            <input type="hidden" name="name" value={f.name} />
            <input type="hidden" name="enabled" value={f.enabled ? "false" : "true"} />
            <Button type="submit" variant="outline" disabled={toggling}>{f.enabled ? "Switch off" : "Switch on"}</Button>
          </form>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        <div><dt className="text-muted">Last successful fetch</dt><dd className="font-semibold">{f.lastSuccessAgo ?? "Never"}</dd></div>
        <div><dt className="text-muted">Newest headline</dt><dd className="font-semibold">{f.newestItemAgo ?? "None stored"}</dd></div>
        <div><dt className="text-muted">Headlines stored</dt><dd className="font-semibold">{f.itemCount}</dd></div>
      </dl>
      {f.lastError && <p role="alert" className="text-sm text-angel-red-dark">Last attempt failed: {f.lastError}.</p>}
      {f.quiet && !f.lastError && <p className="text-sm text-angel-red-dark">This feed fetches fine but has not published anything recently. The source may have stopped updating it.</p>}
      {f.termsNote && <p className="text-xs text-muted">Terms: {f.termsNote}</p>}
      <FormMessage error={toggleState.error ?? refreshState.error} success={toggleState.success ?? refreshState.success} />
    </li>
  );
}

export function FeedManager({ feeds }: { feeds: FeedRowData[] }) {
  if (feeds.length === 0) return <p className="border border-dashed border-rule p-6 text-muted">No world-news sources are set up.</p>;
  return <ul className="divide-y divide-rule border border-rule bg-surface">{feeds.map((f) => <Row key={f.id} f={f} />)}</ul>;
}
