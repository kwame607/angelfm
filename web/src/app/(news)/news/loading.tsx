/** Shown while the newsroom loads: the page's own layout in quiet blocks, no spinner. */
export default function Loading() {
  const bar = "rounded-[2px] bg-chip motion-safe:animate-pulse";
  return (
    <div className="px-3 pb-6 sm:px-6 sm:pb-10" role="status" aria-label="Loading stories">
      <div className="np-sheet mx-auto max-w-[76rem] rounded-b-[2px] px-5 pb-16 sm:px-10 lg:px-14">
        <div className="np-rule-t np-rule-b -mx-5 h-11 sm:-mx-10 lg:-mx-14" />
        <div className="space-y-3 pb-10 pt-12">
          <div className={`${bar} h-14 w-5/6 sm:h-24`} />
          <div className={`${bar} h-14 w-2/3 sm:h-24`} />
        </div>
        <div className={`${bar} aspect-[4/3] w-full sm:aspect-[16/9] lg:aspect-[2/1]`} />
        <div className="mt-6 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className={`${bar} h-4 w-24`} />
            <div className={`${bar} h-12 w-full`} />
            <div className={`${bar} h-12 w-3/4`} />
          </div>
          <div className="space-y-2 lg:col-span-5">
            <div className={`${bar} h-4 w-full`} />
            <div className={`${bar} h-4 w-5/6`} />
          </div>
        </div>
        <span className="sr-only">Loading stories</span>
      </div>
    </div>
  );
}
