
export const CategoryGridSkeleton = () => (
  <div className="mx-2">
    {/* Pinned */}
    <section className="mt-3 mb-7">
      <div className="mb-3 flex items-center gap-2">
        <div className="h-7 w-7 animate-pulse rounded-lg bg-zinc-900" />

        <div>
          <div className="h-4 w-14 animate-pulse rounded bg-zinc-900" />
          <div className="mt-1.5 h-3 w-24 animate-pulse rounded bg-zinc-900" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-[42px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70"
          />
        ))}
      </div>
    </section>

    {/* Categories */}
    <section className="mb-7">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 animate-pulse rounded-lg bg-zinc-900" />

          <div className="h-4 w-20 animate-pulse rounded bg-zinc-900" />
        </div>

        <div className="h-4 w-14 animate-pulse rounded bg-zinc-900" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[90px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
          >
            <div className="h-4 w-16 rounded bg-zinc-800" />
            <div className="mt-2 h-3 w-20 rounded bg-zinc-800" />
          </div>
        ))}
      </div>
    </section>

    {/* Reminders */}
    <section>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 animate-pulse rounded-lg bg-zinc-900" />

          <div>
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-900" />
            <div className="mt-1.5 h-3 w-28 animate-pulse rounded bg-zinc-900" />
          </div>
        </div>

        <div className="h-4 w-12 animate-pulse rounded bg-zinc-900" />
      </div>

      <div className="space-y-2">
        <div className="h-[82px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70" />
      </div>
    </section>
  </div>
);

export const NotesGridSkeleton = () => (
  <div className="mx-2">
    <div className="mb-4 flex items-center gap-1.5">
      <div className="h-8 w-14 animate-pulse rounded-lg bg-zinc-900" />
      <div className="h-8 w-20 animate-pulse rounded-lg bg-zinc-900" />
      <div className="h-8 w-16 animate-pulse rounded-lg bg-zinc-900" />
    </div>

    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className="min-h-9 animate-pulse rounded-md bg-zinc-800/60"
        />
      ))}
    </div>
  </div>
);
