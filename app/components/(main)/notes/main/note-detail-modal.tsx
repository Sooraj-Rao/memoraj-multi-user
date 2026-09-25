"use client";

import {
  Bell,
  Check,
  Copy,
  Download,
  FileText,
  Heart,
  MoreHorizontal,
  Pen,
  Trash2,
  X,
} from "lucide-react";
import type { DataItem } from "./data-card";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getCategoryAccent, getTagAccent } from "@/app/lib/(main)/notes/colors/accent-color";
import { useToast } from "@/app/components/shared/ui/toast";
import { formatFileSize } from "@/app/lib/(main)/notes/helpers/format-file-size";
import { DeleteDataInfo, FavoriteDataInfo } from "@/app/actions/(main)/notes/main/info";

type NoteDetailModalProps = {
  item: DataItem;
  onClose: () => void;
  fetchDatas: () => Promise<void>;
  onEdit: (item: DataItem) => void;
};

const NoteDetailModal = ({
  item,
  onClose,
  fetchDatas,
  onEdit,
}: NoteDetailModalProps) => {
  const toast = useToast();

  const router = useRouter();
  const searchParams = useSearchParams();

  const [copied, setCopied] = useState("");
  const [deleting, setDeleting] = useState(false);

  const accent = getCategoryAccent(item.category);

  const handleClose = () => {
    if (searchParams.has("to")) {
      router.push("/notes");
      return;
    }

    onClose();
  };

  const handleCopy = async (copyDesc: string, full?: boolean) => {
    try {
      await navigator.clipboard.writeText(copyDesc || "");
      if (full) setCopied("full");
      toast(
        full ? "Copied full content" : `Copied - ${copyDesc.slice(0, 10)}...`,
        "success",
      );

      window.setTimeout(() => {
        setCopied("");
      }, 1800);
    } catch {
      toast("Unable to copy content", "error");
    }
  };

  const handleDelete = async () => {
    if (deleting) return;

    const ok = window.confirm("Delete this note permanently?");
    if (!ok) return;

    setDeleting(true);

    try {
      const res = await DeleteDataInfo(item._id);

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        handleClose();
        await fetchDatas();
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleFavorite = async () => {
    const res = await FavoriteDataInfo(item._id, item.favorite === null);

    toast(res.message, res.success ? "success" : "error");

    if (res.success) {
      await fetchDatas();
    }
  };

  const renderDescription = (desc: string) => {
    // Match only explicit URLs, the same way the description editor does.
    // Plain text such as "sf/af.dfdsfmsd" must stay plain text.
    const urlRegex = /(https?:\/\/[^\s<]+)/gi;

    const parts = desc.split(urlRegex);

    return parts.map((part, index) => {
      urlRegex.lastIndex = 0;

      const isLink = urlRegex.test(part);

      if (!isLink) {
        return (
          <span
            key={index}
            onClick={() => handleCopy(part)}
            className="whitespace-pre-wrap break-words active:text-zinc-500"
          >
            {part}
          </span>
        );
      }

      const cleanUrl = part.replace(/[.,!?;:)]+$/, "");

      const href =
        cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")
          ? cleanUrl
          : `https://${cleanUrl}`;

      const label = cleanUrl
        .replace(/^(https?:\/\/)?(www\.)?/, "")
        .split("/")[0];

      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={cleanUrl}
          aria-label={`Open link: ${cleanUrl}`}
          className="cursor-pointer text-sky-400 underline decoration-sky-400/30 underline-offset-2 transition hover:text-sky-300 hover:decoration-sky-400 active:opacity-70"
          onClick={(e) => e.stopPropagation()}
        >
          {label}
        </a>
      );
    });
  };

  const reminderDate = item.reminderAt
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(item.reminderAt))
    : null;

  return (
    <div
      className="fixed inset-0 z-80 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-detail-title"
        className="
          flex max-h-[94dvh] w-full flex-col overflow-hidden
          rounded-t-[24px] border border-zinc-800 bg-zinc-950
          shadow-2xl
          sm:max-h-[88vh] sm:max-w-xl sm:rounded-2xl
        "
        onClick={(e) => e.stopPropagation()}
      >
        {/* Accent */}
        <div
          className={`h-1 w-full shrink-0 ${accent.solid}`}
          aria-hidden="true"
        />

        {/* Mobile drag handle */}
        <div className="flex shrink-0 justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-zinc-700" />
        </div>

        {/* Header */}
        <header className="shrink-0 border-b border-zinc-800/80 px-4 pb-3 pt-3 sm:px-5 sm:py-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              {item.category && (
                <span
                  className={`
                    mb-1.5 inline-flex items-center gap-1.5
                    rounded-full px-2.5 py-1
                    text-[11px] font-medium
                    ${accent.soft} ${accent.text}
                  `}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${accent.solid}`}
                  />

                  {item.category}
                </span>
              )}

              <div className="flex min-w-0 items-center gap-2">
                {item.favorite !== null && (
                  <Heart
                    size={15}
                    fill="currentColor"
                    className="shrink-0 text-rose-500"
                    aria-label="Favorite"
                  />
                )}

                <h2
                  id="note-detail-title"
                  className="min-w-0 truncate text-lg font-semibold text-white sm:text-xl"
                >
                  {item.name || "Untitled"}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="
                flex h-10 w-10 shrink-0 items-center justify-center
                rounded-xl text-zinc-500
                transition
                hover:bg-zinc-800 hover:text-white
                active:scale-95
              "
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="space-y-4 px-3 py-4 sm:px-5 sm:py-5">
            {/* Content */}
            {item.desc && (
              <section>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                    Content
                  </span>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.desc, true)}
                    className="
                      flex min-h-8 items-center gap-1.5
                      rounded-lg px-2.5
                      text-xs font-medium text-zinc-500
                      transition
                      hover:bg-zinc-900 hover:text-zinc-300
                      active:scale-95
                    "
                  >
                    {copied === "full" ? (
                      <>
                        <Check size={13} className="text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        Copy
                      </>
                    )}
                  </button>
                </div>

                <div
                  className={`
                    overflow-hidden rounded-2xl
                    border border-zinc-800
                    border-l-2 ${accent.softBorder}
                    bg-zinc-900/60
                  `}
                >
                  <div
                    className="
                      px-4 py-3.5
                      whitespace-pre-wrap break-words
                      text-[16px] leading-7 text-zinc-300
                      selection:bg-zinc-700 selection:text-white
                      sm:px-4.5 sm:py-4
                    "
                  >
                    {renderDescription(item.desc)}
                  </div>
                </div>
              </section>
            )}

            {/* Reminder */}
            {item.reminderAt && !item.reminderSent && reminderDate && (
              <div
                className="
                  flex items-center gap-3
                  rounded-2xl border border-amber-500/10
                  bg-amber-500/5 px-3.5 py-3
                "
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10">
                  <Bell size={15} className="text-amber-400" />
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-amber-500/70">
                    Reminder
                  </p>

                  <p className="truncate text-xs text-amber-300 sm:text-sm">
                    {reminderDate}
                  </p>
                </div>
              </div>
            )}

            {/* Tags */}
            {item.tags && item.tags.length > 0 && (
              <section>
                <div className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                  Tags
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => {
                    const tagAccent = getTagAccent(tag);

                    return (
                      <span
                        key={tag}
                        className={`
                          rounded-full px-2.5 py-1.5
                          text-xs
                          ${tagAccent.soft} ${tagAccent.text}
                        `}
                      >
                        #{tag}
                      </span>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Attachments */}
            {item.attachments && item.attachments.length > 0 && (
              <section>
                <div className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                  Attachments
                </div>

                <div className="space-y-2">
                  {item.attachments.map((attachment) => {
                    const downloadUrl = `/api/notes/attachments/${
                      attachment.fileId
                    }?name=${encodeURIComponent(
                      attachment.fileName,
                    )}&type=${encodeURIComponent(
                      attachment.mimeType || "application/octet-stream",
                    )}`;

                    return (
                      <a
                        key={attachment.fileId}
                        href={downloadUrl}
                        className="
                          group flex min-h-14 items-center gap-3
                          rounded-2xl border border-zinc-800
                          bg-zinc-900/60 px-3
                          transition
                          hover:border-zinc-700 hover:bg-zinc-900
                          active:scale-[0.99]
                        "
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800">
                          <FileText size={17} className="text-zinc-400" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-zinc-200">
                            {attachment.fileName}
                          </p>

                          {attachment.size ? (
                            <p className="mt-0.5 text-[11px] text-zinc-600">
                              {formatFileSize(attachment.size)}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-600 transition group-hover:bg-zinc-800 group-hover:text-zinc-300">
                          <Download size={15} />
                        </div>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-zinc-800 bg-zinc-950/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl sm:p-4">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleFavorite}
              className={`
                flex h-12 items-center justify-center gap-2
                rounded-xl text-sm font-medium
                transition active:scale-[0.97]
                ${
                  item.favorite !== null
                    ? "bg-rose-500 text-white"
                    : "bg-rose-500/10 text-rose-400 hover:bg-rose-500/15"
                }
              `}
              aria-label={
                item.favorite !== null ? "Remove favorite" : "Add favorite"
              }
            >
              <Heart
                size={17}
                fill={item.favorite !== null ? "currentColor" : "none"}
              />

              <span>{item.favorite !== null ? "Favorited" : "Favorite"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onEdit(item);
                handleClose();
              }}
              className="
                flex h-12 items-center justify-center gap-2
                rounded-xl
                bg-amber-500/10
                text-sm font-medium text-amber-400
                transition
                hover:bg-amber-500/15
                active:scale-[0.97]
              "
            >
              <Pen size={17} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                handleDelete();
              }}
              className="
                flex h-12 items-center justify-center gap-2
                rounded-xl
                bg-red-500/10
                text-sm font-medium text-red-400
                transition
                hover:bg-red-500/15
                active:scale-[0.97]
              "
            >
              <Trash2 size={16} />
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default NoteDetailModal;
