"use client";

import { use, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAppData } from "@/app/context/app-data-context";
import { NotesGridSkeleton } from "@/app/components/(main)/notes/ui/skeletons";
import DataCardInfo from "@/app/components/(main)/notes/main/data-card";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

const CategoryPage = ({ params }: CategoryPageProps) => {
  const { slug } = use(params);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const {
    data,
    categories,
    loading,
    refetch,
    openAddModal,
    openEditModal,
    showAddModal,
  } = useAppData();

  const category = categories.find((c) => c.slug === slug);

  const categoryNotes = category
    ? data.filter((item) => (item.category || "Notes") === category.name)
    : [];

  const categoryTags = Array.from(
    new Set(categoryNotes.flatMap((item) => item.tags || [])),
  );

  const noteId = searchParams.get("note");

  useEffect(() => {
    if (!loading && noteId) {
      const exists = categoryNotes.some((item) => item._id === noteId);

      if (!exists) {
        router.replace(pathname);
      }
    }
  }, [loading, noteId, categoryNotes, pathname, router]);

  if (!loading && !category) {
    return (
      <div className="m-1 flex min-h-[70dvh] flex-col items-center justify-center gap-3 px-5 text-center">
        <p className="text-sm text-zinc-400">
          This category doesn&apos;t exist — it may have been renamed.
        </p>

        <Link
          href="/notes"
          className="text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
        >
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="m-1">
      {!showAddModal && (
        <button
          type="button"
          className="fixed bottom-10 right-10 cursor-pointer rounded-full bg-zinc-800 p-2"
          onClick={() => openAddModal(category?.name || "Notes")}
        >
          <Plus />
        </button>
      )}

      <div className="w-full">
        <div className="mx-2 mb-3 flex items-center gap-2">
          <Link
            href="/notes"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
            aria-label="Back to home"
          >
            <ArrowLeft size={18} />
          </Link>

          <h1 className="truncate text-base font-semibold capitalize text-white">
            {category?.name || "Category"}
          </h1>
        </div>

        {loading ? (
          <NotesGridSkeleton />
        ) : (
          <DataCardInfo
            onEdit={openEditModal}
            fetchDatas={refetch}
            data={categoryNotes}
            alltags={categoryTags}
            initialSelectedItemId={noteId}
            onSelectedItemChange={(id) => {
              const params = new URLSearchParams(searchParams.toString());

              if (id) {
                params.set("note", id);
              } else {
                params.delete("note");
              }

              const query = params.toString();

              router.replace(query ? `${pathname}?${query}` : pathname, {
                scroll: false,
              });
            }}
          />
        )}
      </div>
    </div>
  );
};

export default CategoryPage;
