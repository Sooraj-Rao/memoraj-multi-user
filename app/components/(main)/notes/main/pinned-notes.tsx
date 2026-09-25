"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import {
  SortableContext,
  useSortable,
  arrayMove,
  rectSortingStrategy,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

import { Pin } from "lucide-react";
import { getCategoryAccent } from "@/app/lib/(main)/notes/colors/accent-color";
import capitalizeFirstWord, { slugify } from "@/app/lib/(main)/notes/helpers/slug";
import { ReorderPinnedNotes } from "@/app/actions/(main)/notes/main/info";
import {type DataItem } from "./data-card";



type PinnedNotesProps = {
  notes: DataItem[];
};

type SortablePinnedNoteProps = {
  item: DataItem;
};

const getPinnedNotes = (notes: DataItem[]) =>
  notes
    .filter((item) => item.favorite !== null)
    .sort((a, b) => (a.favorite ?? 0) - (b.favorite ?? 0));

const SortablePinnedNote = ({ item }: SortablePinnedNoteProps) => {
  const router = useRouter();

  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: item._id,
    });

  const category = item.category || "Notes";

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    touchAction: "none",
  };

  const openNote = () => {
    router.push(
      `/notes/category/${slugify(category)}?note=${encodeURIComponent(
        item._id,
      )}&to=home`,
    );
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={openNote}
      className="min-w-0   cursor-pointer rounded-xl active:cursor-grabbing active:scale-[0.99]"
    >
      <div
        className={`group flex items-center gap-3 rounded-xl border px-3.5 py-3 transition hover:border-zinc-700 hover:bg-zinc-900
          bg-gradient-to-l from-gray-500/30 via-black to-gray-500/20
          ${getCategoryAccent(item.name).softBorder}
        `}
      >
        <p
          className="truncate text-[10px] sm:text-[13px]
            bg-[length:200%_auto] bg-clip-text from-teal-300
            text-transparent via-pink-300 to-white bg-gradient-to-r
            animate-[shimmer_3s_ease-in-out_infinite]"
        >
          {capitalizeFirstWord(item.name) || "Untitled"}
        </p>
      </div>
    </div>
  );
};

const PinnedNotes = ({ notes }: PinnedNotesProps) => {
  const [pinnedNotes, setPinnedNotes] = useState<DataItem[]>(() =>
    getPinnedNotes(notes),
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  );

  useEffect(() => {
    setPinnedNotes(getPinnedNotes(notes));
  }, [notes]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = pinnedNotes.findIndex((item) => item._id === active.id);

    const newIndex = pinnedNotes.findIndex((item) => item._id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const previousOrder = pinnedNotes;

    const newOrder = arrayMove(pinnedNotes, oldIndex, newIndex);

    setPinnedNotes(newOrder);

    const res = await ReorderPinnedNotes(newOrder.map((item) => item._id));

    if (!res.success) {
      setPinnedNotes(previousOrder);
    }
  };

  if (pinnedNotes.length === 0) return null;

  return (
    <section className="mx-2 mt-3 mb-7">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-500/10 text-green-400">
          <Pin size={14} />
        </div>

        <div>
          <h2 className="text-sm font-semibold text-zinc-300">Pinned</h2>

          <p className="text-[11px] text-zinc-600">
            {pinnedNotes.length} pinned{" "}
            {pinnedNotes.length === 1 ? "note" : "notes"}
          </p>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={pinnedNotes.map((item) => item._id)}
          strategy={rectSortingStrategy}
        >
          <div className="grid grid-cols-3 gap-3">
            {pinnedNotes.map((item) => (
              <SortablePinnedNote key={item._id} item={item} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </section>
  );
};

export default PinnedNotes;
