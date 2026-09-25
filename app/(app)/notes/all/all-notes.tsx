"use client";

import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAppData } from "@/app/context/app-data-context";
import { NotesGridSkeleton } from "@/app/components/(main)/notes/ui/skeletons";
import DataCardInfo from "@/app/components/(main)/notes/main/data-card";

const AllNotesPage = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const {
    data,
    alltags,
    categories,
    loading,
    refetch,
    openAddModal,
    openEditModal,
    showAddModal,
  } = useAppData();

  const noteId = searchParams.get("note");

  return (
    <div className="m-1">
      {!showAddModal && (
        <button
          type="button"
          aria-label="Add note"
          className="fixed bottom-10 right-10 z-40 cursor-pointer rounded-full bg-zinc-800 p-2 text-zinc-200 shadow-lg"
          onClick={() => openAddModal("Notes")}
        >
          <Plus size={18} />
        </button>
      )}

      <div className="mx-2 mb-3 flex items-center gap-2">
        <Link
          href="/notes"
          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
          aria-label="Back to notes"
        >
          <ArrowLeft size={18} />
        </Link>

        <h1 className="text-base font-semibold text-white">
          All Notes
        </h1>
      </div>

      {loading ? (
        <NotesGridSkeleton />
      ) : (
        <DataCardInfo
          onEdit={openEditModal}
          fetchDatas={refetch}
          data={data}
          alltags={alltags}
          categories={categories.map((category) => category.name)}
          showAdvancedFilters
          initialSelectedItemId={noteId}
          onSelectedItemChange={(id) => {
            const params = new URLSearchParams(searchParams.toString());

            if (id) {
              params.set("note", id);
            } else {
              params.delete("note");
            }

            const query = params.toString();

            router.replace(
              query ? `${pathname}?${query}` : pathname,
              { scroll: false }
            );
          }}
        />
      )}
    </div>
  );
};

export default AllNotesPage;
