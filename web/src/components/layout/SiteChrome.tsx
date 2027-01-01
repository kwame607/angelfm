import { SampleNotice } from "@/components/ui/SampleNotice";
import { RadioProvider } from "@/components/radio/RadioPlayer";
import { getBreakingNews } from "@/lib/content";
import { BreakingBanner } from "./BreakingBanner";
import { getPublicRadioConfig } from "@/lib/radio/config";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

/**
 * Public-site frame. The radio provider lives here so the audio element
 * persists while visitors navigate between public pages.
 */
export async function SiteChrome({
  children,
  header,
  className = "",
}: {
  children: React.ReactNode;
  /** Replaces the default floating navigation (the newsroom uses its own masthead). */
  header?: React.ReactNode;
  className?: string;
}) {
  const [radio, breaking] = await Promise.all([getPublicRadioConfig(), getBreakingNews()]);
  return (
    <RadioProvider
      config={{
        stationName: radio.stationName, frequency: radio.frequency, tagline: radio.tagline,
        streamUrl: radio.configStatus === "configured" ? radio.streamUrl : null,
        streamFormat: radio.streamFormat, fallbackStreamUrl: radio.fallbackStreamUrl,
        hasMetadata: Boolean(radio.metadataUrl),
      }}
    >
      <div className={`site-theme flex min-h-screen flex-1 flex-col bg-paper text-body ${className}`}>
        <SampleNotice />
        {header ?? <SiteHeader />}
        <BreakingBanner items={breaking} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
    </RadioProvider>
  );
}
