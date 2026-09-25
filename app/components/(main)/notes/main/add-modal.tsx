"use client";

import React, {
  Dispatch,
  KeyboardEvent,
  SetStateAction,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  X,
  Save,
  Tag,
  Paperclip,
  Loader2,
  FileText,
  Bell,
  Folder,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  CalendarDays,
  Clock3,
  Check,
} from "lucide-react";
import { type Attachment } from "@/app/actions/(main)/notes/attachments/attachments";
import { type CategoryItem } from "@/app/actions/(main)/notes/categories/category";
import { useToast } from "@/app/components/shared/ui/toast";
import {
  getCategoryAccent,
  getTagAccent,
} from "@/app/lib/(main)/notes/colors/accent-color";
import {
  SaveDataInfo,
  UpdateDatasInfo,
} from "@/app/actions/(main)/notes/main/info";
import { formatFileSize } from "@/app/lib/(main)/notes/helpers/format-file-size";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

export type DataInfo = {
  name: string;
  _id: string;
  tags: string[];
  update: boolean;
  favorite: number | null;
  desc: string;
  category: string;
  attachments: Attachment[];
  reminderAt: string | null;
};

const demoData: DataInfo = {
  name: "",
  _id: "",
  tags: [],
  update: false,
  favorite: null,
  desc: "",
  category: "Notes",
  attachments: [],
  reminderAt: null,
};

type AddDataInfoProps = {
  fetchDatas: () => Promise<void>;
  setshowAddModal: Dispatch<SetStateAction<boolean>>;
  alltags: string[];
  categories: CategoryItem[];

  defaultCategory?: string;
  updateData: DataInfo;
  setupdateData: Dispatch<SetStateAction<DataInfo>>;
};

type SectionProps = {
  icon: React.ReactNode;
  title: string;
  summary?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
};

const Section = ({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: SectionProps) => {
  return (
    <section className="border-b border-zinc-900 last:border-b-0">
      {" "}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="
       group
       flex min-h-[60px] w-full items-center gap-3
       px-3
       text-left
       transition-colors
       active:bg-zinc-900/40
     "
      >
        <span
          className={`             flex h-9 w-9 shrink-0 items-center justify-center
            rounded-xl
            transition-all duration-200
            ${
              open
                ? "bg-zinc-800 text-zinc-200"
                : "bg-zinc-900 text-zinc-500 group-hover:bg-zinc-800 group-hover:text-zinc-300"
            }
          `}
        >
          {icon}{" "}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium text-zinc-200">
            {title}
          </span>

          {summary && (
            <span
              className={`
            mt-0.5 block truncate text-[11px]
            transition-colors
            ${open ? "text-zinc-500" : "text-zinc-600"}
          `}
            >
              {summary}
            </span>
          )}
        </span>

        <span
          className={`
        flex h-8 w-8 shrink-0 items-center justify-center
        rounded-lg
        transition-all duration-200
        ${
          open
            ? "bg-zinc-900 text-zinc-300"
            : "text-zinc-600 group-hover:bg-zinc-900 group-hover:text-zinc-400"
        }
      `}
        >
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>
      <div
        className={`
      grid transition-[grid-template-rows,opacity]
      duration-200 ease-out
      ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}
    `}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-3 pb-4 pt-1">{children}</div>
        </div>
      </div>
    </section>
  );
};

const URL_REGEX = /https?:\/\/[^\s<]+/gi;

const getUrlLabel = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

type DescriptionEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

const descriptionToContent = (value: string) => {
  const lines = value.split(/\r?\n/);

  return {
    type: "doc" as const,
    content: lines.map((line) => {
      const content: Array<{
        type: "text";
        text: string;
        marks?: Array<{
          type: "link";
          attrs: {
            href: string;
            target: string;
            rel: string;
            class: string;
          };
        }>;
      }> = [];

      let lastIndex = 0;
      URL_REGEX.lastIndex = 0;

      for (const match of line.matchAll(URL_REGEX)) {
        const index = match.index ?? 0;
        const url = match[0];

        if (index > lastIndex) {
          content.push({
            type: "text",
            text: line.slice(lastIndex, index),
          });
        }

        content.push({
          type: "text",
          text: getUrlLabel(url),
          marks: [
            {
              type: "link",
              attrs: {
                href: url,
                target: "_blank",
                rel: "noopener noreferrer nofollow",
                class: "memo-note-link",
              },
            },
          ],
        });

        lastIndex = index + url.length;
      }

      if (lastIndex < line.length) {
        content.push({
          type: "text",
          text: line.slice(lastIndex),
        });
      }

      return {
        type: "paragraph" as const,
        content: content.length ? content : undefined,
      };
    }),
  };
};

const serializeDescription = (editor: ReturnType<typeof useEditor>): string => {
  if (!editor) return "";

  const json = editor.getJSON();
  const blocks = json.content ?? [];

  return blocks
    .map((block) => {
      if (block.type === "paragraph" || block.type === "heading") {
        return (block.content ?? [])
          .map((node) => {
            if (node.type === "hardBreak") return "\n";

            if (node.type === "text") {
              const link = node.marks?.find((mark) => mark.type === "link");
              // @ts-ignore
              return link?.attrs?.href ?? node.text ?? "";
            }

            return "";
          })
          .join("");
      }

      return "";
    })
    .join("\n");
};

const DescriptionEditor = ({ value, onChange }: DescriptionEditorProps) => {
  const lastExternalValue = useRef(value);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: {
          autolink: false,
          linkOnPaste: false,
          openOnClick: true,
        },
      }),
    ],
    content: descriptionToContent(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id: "desc",
        class:
          "min-h-[260px] w-full whitespace-pre-wrap break-words bg-transparent text-[16px] leading-7 text-zinc-200 outline-none sm:min-h-[300px] [&_a.memo-note-link]:cursor-pointer [&_a.memo-note-link]:text-blue-400 [&_a.memo-note-link]:underline [&_a.memo-note-link]:decoration-blue-400/40 [&_a.memo-note-link]:underline-offset-2 [&_a.memo-note-link]:transition-colors hover:[&_a.memo-note-link]:text-blue-300 hover:[&_a.memo-note-link]:decoration-blue-300/60",
        "aria-label": "Note description",
      },
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain");

        if (!text || !URL_REGEX.test(text)) {
          URL_REGEX.lastIndex = 0;
          return false;
        }

        URL_REGEX.lastIndex = 0;

        const lines = text.split(/\r?\n/);

        const inlineContent = lines.flatMap((line, index) => {
          const nodes: Array<Record<string, unknown>> = [];
          let lastIndex = 0;

          for (const match of line.matchAll(URL_REGEX)) {
            const matchIndex = match.index ?? 0;
            const url = match[0];

            if (matchIndex > lastIndex) {
              nodes.push({
                type: "text",
                text: line.slice(lastIndex, matchIndex),
              });
            }

            nodes.push({
              type: "text",
              text: getUrlLabel(url),
              marks: [
                {
                  type: "link",
                  attrs: {
                    href: url,
                    target: "_blank",
                    rel: "noopener noreferrer nofollow",
                    class: "memo-note-link",
                  },
                },
              ],
            });

            lastIndex = matchIndex + url.length;
          }

          if (lastIndex < line.length) {
            nodes.push({
              type: "text",
              text: line.slice(lastIndex),
            });
          }

          if (index < lines.length - 1) {
            nodes.push({ type: "hardBreak" });
          }

          return nodes;
        });

        if (!inlineContent.length) return false;

        event.preventDefault();

        if (!editor) return true;

        editor.chain().focus().insertContent(inlineContent).run();
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const nextValue = serializeDescription(editor);
      lastExternalValue.current = nextValue;
      onChange(nextValue);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (lastExternalValue.current === value) return;

    editor.commands.setContent(descriptionToContent(value), {
      emitUpdate: false,
    });
    lastExternalValue.current = value;
  }, [editor, value]);

  return <EditorContent editor={editor} />;
};

const AddDataInfo = ({
  setshowAddModal,
  fetchDatas,
  updateData,
  setupdateData,
  alltags,
  categories,
  defaultCategory,
}: AddDataInfoProps) => {
  const [newData, setNewData] = useState<DataInfo>(demoData);

  const [tagInput, setTagInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<
    { id: string; file: File }[]
  >([]);

  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("");

  const [openSection, setOpenSection] = useState<
    "tags" | "category" | "reminder" | "attachments" | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const toast = useToast();

  const isUpdate = Boolean(updateData._id);

  const accent = getCategoryAccent(newData.category);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.name === newData.category),
    [categories, newData.category],
  );

  const toggleSection = (
    section: "tags" | "category" | "reminder" | "attachments",
  ) => {
    setOpenSection((current) => (current === section ? null : section));
  };

  const today = useMemo(() => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }, []);

  useLayoutEffect(() => {
    if (updateData?._id) {
      const tags = Array.isArray(updateData.tags)
        ? updateData.tags.filter(
            (tag): tag is string => typeof tag === "string",
          )
        : [];

      setNewData({
        ...updateData,
        tags,
        category: updateData.category || "Notes",
        attachments: updateData.attachments || [],
        reminderAt: updateData.reminderAt || null,
      });

      if (updateData.reminderAt) {
        const reminder = new Date(updateData.reminderAt);

        const pad = (value: number) => String(value).padStart(2, "0");

        setReminderDate(
          `${reminder.getFullYear()}-${pad(
            reminder.getMonth() + 1,
          )}-${pad(reminder.getDate())}`,
        );

        setReminderTime(
          `${pad(reminder.getHours())}:${pad(reminder.getMinutes())}`,
        );
      } else {
        setReminderDate("");
        setReminderTime("");
      }
    } else {
      setNewData({
        ...demoData,
        category: defaultCategory || "Notes",
      });

      setReminderDate("");
      setReminderTime("");
    }

    setPendingFiles([]);
    setTagInput("");
    setOpenSection(null);
  }, [updateData, defaultCategory]);

  const addTag = (item?: string) => {
    const tag = (item ?? tagInput).trim();

    if (!tag) return;

    const alreadyExists = newData.tags.some(
      (existingTag) => existingTag.toLowerCase() === tag.toLowerCase(),
    );

    if (alreadyExists) {
      setTagInput("");
      return;
    }

    setNewData((prev) => ({
      ...prev,
      tags: [...prev.tags, tag],
    }));

    setTagInput("");
  };

  const removeTag = (tagToRemove: string) => {
    setNewData((prev) => ({
      ...prev,
      tags: prev.tags.filter((tag) => tag !== tagToRemove),
    }));
  };

  const clearTags = () => {
    setNewData((prev) => ({
      ...prev,
      tags: [],
    }));
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag();
      return;
    }

    if (e.key === "Backspace" && !tagInput && newData.tags.length > 0) {
      setNewData((prev) => ({
        ...prev,
        tags: prev.tags.slice(0, -1),
      }));
    }
  };

  const buildReminderAt = () => {
    if (!reminderDate) return null;

    const time = reminderTime || "00:00";

    const date = new Date(`${reminderDate}T${time}`);

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return date.toISOString();
  };

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    if (loading) return;

    const name = newData.name.trim();
    const desc = newData.desc.trim();

    if (!name || !desc) {
      toast(
        !name ? "Give your note a title" : "Write something in your note",
        "alert",
      );
      return;
    }

    setLoading(true);

    try {
      const payload = {
        name,
        desc,
        tags: newData.tags,
        category: newData.category,
        attachments: newData.attachments,
        newFiles: pendingFiles.map((item) => item.file),
        reminderAt: buildReminderAt(),
      };

      const res = updateData._id
        ? await UpdateDatasInfo(updateData._id, payload)
        : await SaveDataInfo(payload);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        setshowAddModal(false);
        await fetchDatas();
      }
    } catch (error) {
      console.error("Failed to save note:", error);
      toast("Something went wrong while saving", "error");
    } finally {
      setLoading(false);

      setupdateData(demoData);
      setNewData(demoData);
      setPendingFiles([]);
      setTagInput("");
      setReminderDate("");
      setReminderTime("");
    }
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;

    if (!files || files.length === 0) return;

    const selectedFiles = Array.from(files).map((file) => ({
      id: `pending-${crypto.randomUUID()}`,
      file,
    }));

    setPendingFiles((prev) => [...prev, ...selectedFiles]);
    e.target.value = "";
  };

  const removeAttachment = (fileId: string) => {
    if (fileId.startsWith("pending-")) {
      setPendingFiles((prev) => prev.filter((item) => item.id !== fileId));
      return;
    }

    setNewData((prev) => ({
      ...prev,
      attachments: prev.attachments.filter(
        (attachment) => attachment.fileId !== fileId,
      ),
    }));
  };

  const clearReminder = () => {
    setReminderDate("");
    setReminderTime("");
  };

  const closeModal = () => {
    setshowAddModal(false);
    setupdateData(demoData);
    setNewData(demoData);
    setPendingFiles([]);
    setTagInput("");
    setReminderDate("");
    setReminderTime("");
    setOpenSection(null);
  };

  const tagsSummary =
    newData.tags.length > 0
      ? newData.tags.slice(0, 3).join(", ") +
        (newData.tags.length > 3 ? ` +${newData.tags.length - 3}` : "")
      : "Add tags";

  const categorySummary = newData.category || "Notes";

  const reminderSummary = reminderDate
    ? `${reminderDate}${reminderTime ? ` at ${reminderTime}` : ""}`
    : "No reminder";

  const attachmentCount = newData.attachments.length + pendingFiles.length;

  const attachmentSummary =
    attachmentCount > 0
      ? `${attachmentCount} ${
          attachmentCount === 1 ? "attachment" : "attachments"
        }`
      : "Add files";

  const suggestedTags = useMemo(() => {
    return alltags.filter(
      (tag) =>
        !newData.tags.some(
          (selected) => selected.toLowerCase() === tag.toLowerCase(),
        ),
    );
  }, [alltags, newData.tags]);

  return (
    <div
      className="
     fixed inset-0 z-50
     flex items-end justify-center
     bg-black/60 backdrop-blur-sm
     sm:items-center sm:p-4
   "
    >
      {" "}
      <div
        className="
       flex h-[100dvh] w-full flex-col
       overflow-hidden
       bg-zinc-950
       sm:h-auto sm:max-h-[92dvh] sm:max-w-xl
       sm:rounded-3xl
       sm:border sm:border-zinc-800
       sm:shadow-2xl
     "
      >
        {/* Accent */}
        <div className={`h-1 w-full shrink-0 ${accent.solid}`} />

        {/* Header */}
        <header
          className="
        flex h-14 shrink-0 items-center
        justify-between
        border-b border-zinc-900
        px-4
        sm:px-5
      "
        >
          <div className="flex items-center justify-between w-full gap-3">
            <div>
              <p className="text-sm font-medium text-zinc-200">
                {isUpdate ? "Edit note" : "New note"}
              </p>

              <p className="text-[11px] text-zinc-600">
                {selectedCategory?.name || newData.category}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {newData.tags.length > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-500">
                  <Tag size={11} />
                  {newData.tags.length}
                </span>
              )}

              {attachmentCount > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-500">
                  <Paperclip size={11} />
                  {attachmentCount}
                </span>
              )}
              {newData.reminderAt && (
                <span className="flex items-center gap-1 rounded-full bg-zinc-900 p-2 text-[11px] text-zinc-500">
                  <Bell size={11} />
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={closeModal}
              className="
            flex h-10 w-10 items-center justify-center
            rounded-full
            text-zinc-500
            transition
            hover:bg-zinc-900 hover:text-white
            active:scale-95
          "
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Main */}
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-2xl px-5 pb-8 pt-7 sm:px-7 sm:pt-8">
            {/* Title */}
            <div className="mb-7">
              <input
                id="name"
                type="text"
                name="name"
                autoComplete="off"
                placeholder="Untitled note"
                value={newData.name}
                onChange={(e) =>
                  setNewData((prev) => ({
                    ...prev,
                    name: e.target.value,
                  }))
                }
                className="
              w-full
              bg-transparent
              text-2xl
              font-semibold
              leading-tight
              tracking-tight
              text-white
              outline-none
              placeholder:text-zinc-700
              sm:text-3xl
            "
              />

              <div className={`mt-3 h-0.5 w-12 rounded-full ${accent.solid}`} />
            </div>

            {/* Content */}
            <div className="relative min-h-[260px] sm:min-h-[300px]">
              {!newData.desc && (
                <span className="pointer-events-none absolute left-0 top-0 text-[16px] leading-7 text-zinc-700">
                  Start writing...
                </span>
              )}
              <DescriptionEditor
                value={newData.desc}
                onChange={(value) =>
                  setNewData((prev) => ({ ...prev, desc: value }))
                }
              />
            </div>

            {/* Metadata sections */}
            <div
              className="
            mt-6
            overflow-hidden
            rounded-2xl
            border border-zinc-900
            bg-zinc-950
            shadow-[0_8px_30px_rgba(0,0,0,0.12)]
          "
            >
              {/* Tags */}
              <Section
                icon={<Tag size={17} />}
                title="Tags"
                summary={tagsSummary}
                open={openSection === "tags"}
                onToggle={() => toggleSection("tags")}
              >
                <div className="space-y-3">
                  {/* Selected */}
                  {newData.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {newData.tags.map((tag) => {
                        const tagAccent = getTagAccent(tag);

                        return (
                          <div
                            key={tag}
                            className={`
                          group
                          flex max-w-full items-center gap-1
                          rounded-full
                          border
                          px-2.5 py-1.5
                          text-xs
                          ${tagAccent.soft}
                          ${tagAccent.softBorder}
                          ${tagAccent.text}
                        `}
                          >
                            <span className="max-w-40 truncate capitalize">
                              {tag}
                            </span>

                            <button
                              type="button"
                              onClick={() => removeTag(tag)}
                              className="
                            flex h-5 w-5 shrink-0
                            items-center justify-center
                            rounded-full
                            transition
                            hover:bg-white/10
                          "
                              aria-label={`Remove ${tag}`}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Input */}
                  <div
                    className="
                  flex min-h-11 items-center gap-2
                  rounded-xl
                  border border-zinc-800
                  bg-zinc-900/50
                  px-3
                  transition
                  focus-within:border-zinc-700
                  focus-within:bg-zinc-900/80
                  focus-within:ring-2
                  focus-within:ring-zinc-700/20
                "
                  >
                    <Tag size={15} className="shrink-0 text-zinc-600" />

                    <input
                      id="tags"
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      placeholder={
                        newData.tags.length
                          ? "Add another tag..."
                          : "Type a tag..."
                      }
                      className="
                    min-w-0
                    flex-1
                    bg-transparent
                    text-sm
                    text-white
                    outline-none
                    placeholder:text-zinc-600
                  "
                    />

                    {tagInput.trim() && (
                      <button
                        type="button"
                        onClick={() => addTag()}
                        className="
                      flex h-8 w-8 shrink-0
                      items-center justify-center
                      rounded-lg
                      bg-zinc-800
                      text-zinc-300
                      transition
                      hover:bg-zinc-700
                      active:scale-95
                    "
                        aria-label="Add tag"
                      >
                        <Plus size={16} />
                      </button>
                    )}
                  </div>

                  {/* Suggestions */}
                  {suggestedTags.length > 0 && (
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                          Suggestions
                        </span>

                        {newData.tags.length > 0 && (
                          <button
                            type="button"
                            onClick={clearTags}
                            className="
                          flex items-center gap-1
                          text-[11px]
                          text-zinc-600
                          transition
                          hover:text-red-400
                        "
                          >
                            <Trash2 size={11} />
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                        {suggestedTags.map((tag) => {
                          const tagAccent = getTagAccent(tag);

                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => addTag(tag)}
                              className={`
                            flex shrink-0 items-center gap-1.5
                            rounded-full
                            border
                            px-3 py-1.5
                            text-xs font-medium
                            capitalize
                            transition
                            active:scale-95
                            ${tagAccent.soft}
                            ${tagAccent.softBorder}
                            ${tagAccent.text}
                          `}
                            >
                              <Plus size={12} />
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {newData.tags.length === 0 && suggestedTags.length === 0 && (
                    <p className="px-1 text-[11px] text-zinc-600">
                      Type a tag and press Enter to add it.
                    </p>
                  )}
                </div>
              </Section>

              {/* Category */}
              <Section
                icon={<Folder size={17} />}
                title="Category"
                summary={categorySummary}
                open={openSection === "category"}
                onToggle={() => toggleSection("category")}
              >
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {categories.map((category) => {
                      const categoryAccent = getCategoryAccent(category.name);

                      const active = newData.category === category.name;

                      return (
                        <button
                          key={category.slug}
                          type="button"
                          onClick={() => {
                            setNewData((prev) => ({
                              ...prev,
                              category: category.name,
                            }));

                            setOpenSection(null);
                          }}
                          className={`
                        relative
                        flex min-h-11
                        items-center gap-2.5
                        rounded-xl
                        border
                        px-3
                        text-left
                        text-sm
                        font-medium
                        capitalize
                        transition-all
                        active:scale-[0.98]
                        ${
                          active
                            ? `${categoryAccent.solid} ${categoryAccent.solidText} border-transparent shadow-sm`
                            : `${categoryAccent.soft} ${categoryAccent.softBorder} ${categoryAccent.text} hover:brightness-110`
                        }
                      `}
                        >
                          <span
                            className={`
                          h-2 w-2 shrink-0 rounded-full
                          ${active ? "bg-current" : categoryAccent.solid}
                        `}
                          />

                          <span className="min-w-0 flex-1 truncate">
                            {category.name}
                          </span>

                          {active && <Check size={14} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Section>

              {/* Reminder */}
              <Section
                icon={<Bell size={17} />}
                title="Reminder"
                summary={reminderSummary}
                open={openSection === "reminder"}
                onToggle={() => toggleSection("reminder")}
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-[1fr_0.8fr] gap-2">
                    <label
                      className="
                    group
                    relative flex min-h-14 items-center gap-3
                    rounded-xl
                    border border-zinc-800
                    bg-zinc-900/50
                    px-3
                    transition
                    focus-within:border-zinc-700
                    focus-within:bg-zinc-900
                  "
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                        <CalendarDays size={15} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-600">
                          Date
                        </span>

                        <input
                          type="date"
                          value={reminderDate}
                          min={today}
                          onChange={(e) => setReminderDate(e.target.value)}
                          className="
                        mt-0.5
                        block w-full
                        bg-transparent
                        text-sm
                        text-white
                        outline-none
                        [color-scheme:dark]
                      "
                        />
                      </span>
                    </label>

                    <label
                      className={`
                    group
                    relative flex min-h-14 items-center gap-3
                    rounded-xl
                    border border-zinc-800
                    bg-zinc-900/50
                    px-3
                    transition
                    ${
                      reminderDate
                        ? "focus-within:border-zinc-700 focus-within:bg-zinc-900"
                        : "opacity-40"
                    }
                  `}
                    >
                      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 sm:flex">
                        <Clock3 size={15} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] uppercase tracking-wider text-zinc-600">
                          Time
                        </span>

                        <input
                          type="time"
                          value={reminderTime}
                          disabled={!reminderDate}
                          onChange={(e) => setReminderTime(e.target.value)}
                          className="
                        mt-0.5
                        block w-full
                        bg-transparent
                        text-sm
                        text-white
                        outline-none
                        disabled:cursor-not-allowed
                        [color-scheme:dark]
                      "
                        />
                      </span>
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-900/40 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Bell size={13} className="shrink-0 text-zinc-600" />

                      <p className="truncate text-[11px] text-zinc-600">
                        {reminderDate
                          ? reminderTime
                            ? `Reminder set for ${reminderDate} at ${reminderTime}`
                            : `Reminder set for ${reminderDate} at midnight`
                          : "Choose a date to set a reminder"}
                      </p>
                    </div>

                    {reminderDate && (
                      <button
                        type="button"
                        onClick={clearReminder}
                        className="
                      shrink-0
                      rounded-lg
                      px-2.5 py-1.5
                      text-[11px]
                      font-medium
                      text-zinc-500
                      transition
                      hover:bg-zinc-800
                      hover:text-white
                    "
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </Section>

              {/* Attachments */}
              <Section
                icon={<Paperclip size={17} />}
                title="Attachments"
                summary={attachmentSummary}
                open={openSection === "attachments"}
                onToggle={() => toggleSection("attachments")}
              >
                <div className="space-y-3">
                  {/* Upload button */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="
                  group
                  flex min-h-14 w-full
                  items-center gap-3
                  rounded-xl
                  border border-dashed
                  border-zinc-800
                  bg-zinc-900/30
                  px-4
                  text-left
                  transition-all
                  hover:border-zinc-700
                  hover:bg-zinc-900/70
                  active:scale-[0.99]
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 transition group-hover:bg-zinc-800 group-hover:text-zinc-300">
                      <Plus size={17} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-zinc-300">
                        Add attachment
                      </span>

                      <span className="mt-0.5 block text-[10px] text-zinc-600">
                        Select one or more files
                      </span>
                    </span>

                    <Paperclip size={15} className="shrink-0 text-zinc-700" />
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFilesSelected}
                    className="hidden"
                  />

                  {/* File list */}
                  {attachmentCount > 0 && (
                    <div className="space-y-1.5">
                      <div className="mb-2 flex items-center justify-between px-1">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-600">
                          Attached files
                        </span>

                        <span className="text-[10px] text-zinc-700">
                          {attachmentCount}
                        </span>
                      </div>

                      {[
                        ...newData.attachments,
                        ...pendingFiles.map(({ id, file }) => ({
                          fileId: id,
                          fileName: file.name,
                          mimeType: file.type || undefined,
                          size: file.size,
                        })),
                      ].map((attachment) => (
                        <div
                          key={attachment.fileId}
                          className="
                        group
                        flex items-center gap-3
                        rounded-xl
                        border border-zinc-900
                        bg-zinc-900/40
                        px-3
                        py-2.5
                        transition
                        hover:border-zinc-800
                        hover:bg-zinc-900/70
                      "
                        >
                          <div
                            className="
                          flex h-9 w-9 shrink-0
                          items-center justify-center
                          rounded-lg
                          bg-zinc-900
                          text-zinc-500
                        "
                          >
                            <FileText size={16} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-zinc-200">
                              {attachment.fileName}
                            </p>

                            {attachment.size ? (
                              <p className="mt-0.5 text-[10px] text-zinc-600">
                                {formatFileSize(attachment.size)}
                              </p>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeAttachment(attachment.fileId)}
                            className="
                          flex h-8 w-8 shrink-0
                          items-center justify-center
                          rounded-lg
                          
                          text-zinc-700
                          opacity-100
                          transition
                          hover:bg-red-500/10
                          hover:text-red-400
                          sm:opacity-0
                          sm:group-hover:opacity-100
                        "
                            aria-label={`Remove ${attachment.fileName}`}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Section>
            </div>
          </div>
        </main>

        {/* Save bar */}
        <footer
          className="
        shrink-0
        border-t border-zinc-900
        bg-zinc-950/95
        p-3
        pb-[max(0.75rem,env(safe-area-inset-bottom))]
        backdrop-blur-xl
        sm:p-4
      "
        >
          <div className="mx-auto max-w-2xl">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className={`
            flex
            h-12
            w-full
            items-center
            justify-center
            gap-2
            rounded-xl
            text-sm
            font-semibold
            transition
            active:scale-[0.98]
            disabled:cursor-not-allowed
            disabled:opacity-50
            ${accent.solid}
            ${accent.solidText}
          `}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {isUpdate ? "Updating..." : "Saving..."}
                </>
              ) : (
                <>
                  <Save size={18} />
                  {isUpdate ? "Update note" : "Save note"}
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AddDataInfo;
