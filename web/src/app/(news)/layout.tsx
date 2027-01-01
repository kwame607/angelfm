import { SiteChrome } from "@/components/layout/SiteChrome";
import { NewsMasthead } from "@/components/news/paper/NewsMasthead";

/** The newsroom has its own paper-style frame; the rest of the site keeps the radio look. */
export default function NewsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteChrome header={<NewsMasthead />} className="news-paper">
      {children}
    </SiteChrome>
  );
}
