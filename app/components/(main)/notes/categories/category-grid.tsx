"use client";

import Link from "next/link";
import { ListSortDescending, Settings2 } from "lucide-react";
import { getCategoryAccent } from "@/app/lib/(main)/notes/colors/accent-color";

type CategoryCardData = {
  name: string;
  slug: string;
  count: number;
};

type CategoryGridProps = {
  categories: CategoryCardData[];
};

const CategoryGrid = ({ categories }: CategoryGridProps) => {
  return (
    <div className="mx-2">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-pink-500/10 text-pink-400">
            <ListSortDescending size={14} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-300">Categories</h2>
          </div>
        </div>

        <Link
          href="/notes/all"
          className="text-xs text-zinc-500 transition hover:text-white"
        >
          View all
        </Link>
      </div>

      {categories.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat) => {
            const accent = getCategoryAccent(cat.name);

            return (
              <Link
                key={cat.slug}
                href={`/notes/category/${cat.slug}`}
                className={`group relative overflow-hidden rounded-2xl border ${accent.softBorder} ${accent.soft} p-4 transition active:scale-[0.97]`}
              >
                {/* <div
                  className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${accent.solid}`}
                >
                  <span className={`text-sm font-semibold ${accent.solidText}`}>
                    {cat.name.charAt(0).toUpperCase()}
                  </span>
                </div> */}

                <p className="truncate text-sm font-medium capitalize text-white">
                  {cat.name}
                </p>
                <p className={`mt-0.5 text-xs ${accent.text}`}>
                  {cat.count} {cat.count === 1 ? "item" : "items"}
                </p>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 text-xs text-zinc-600">
          Loading categories...
        </div>
      )}
    </div>
  );
};

export default CategoryGrid;
