export const TodoHomeSkeleton = () => (
  <div className="mx-2">
    {Array.from({ length: 3 }).map((_, sectionIndex) => (
      <section key={sectionIndex} className="mb-6">
        <div className="mb-2.5 flex items-center gap-2">
          <div className="h-7 w-7 animate-pulse rounded-lg bg-zinc-900" />
          <div>
            <div className="h-4 w-28 animate-pulse rounded bg-zinc-900" />
            <div className="mt-1.5 h-3 w-16 animate-pulse rounded bg-zinc-900" />
          </div>
        </div>

        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-[58px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70"
            />
          ))}
        </div>
      </section>
    ))}
  </div>
);

export const TodoListSkeleton = () => (
  <div className="mx-2 mt-4 space-y-2">
    {Array.from({ length: 6 }).map((_, i) => (
      <div
        key={i}
        className="h-[58px] animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/70"
      />
    ))}
  </div>
);
