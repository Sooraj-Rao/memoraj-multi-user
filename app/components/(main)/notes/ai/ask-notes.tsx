"use client";

import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Sparkles,
  X,
  Trash2,
  MessageSquare,
  ChevronUp,
  ChevronDown,
  ArrowUp,
  FileText,
} from "lucide-react";

import { useAppData } from "@/app/context/app-data-context";
import { useToast } from "@/app/components/shared/ui/toast";
import {
  AskMyNotes,
  type ConversationTurn,
} from "@/app/actions/(main)/notes/ai/ask";
import NoteDetailModal from "../main/note-detail-modal";

const MAX_HISTORY_TURNS = 3;
const INSTANT_MATCH_LIMIT = 6;
const STREAM_DELAY = 12;

type SourceNote = {
  _id: string;
  name?: string;
  tags?: string[];
  createdAt?: string;
};

type ConversationItem = {
  id: string;
  question: string;
  answer: string;
  sources: SourceNote[];
  computed: boolean;
};

const AskMyNotesPanel = () => {
  const {
    data: notes,
    openEditModal,
    refetch,
    question,
    setQuestion,
  } = useAppData();

  const toast = useToast();

  const [loading, setLoading] = useState(false);
  const [conversation, setConversation] = useState<ConversationItem[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [inputOpen, setInputOpen] = useState(false);

  const [history, setHistory] = useState<ConversationTurn[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const streamTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (streamTimeoutRef.current) {
        clearTimeout(streamTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!historyOpen) return;

    requestAnimationFrame(() => {
      const el = scrollRef.current;

      if (!el) return;

      el.scrollTo({
        top: el.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [conversation, historyOpen]);

  useEffect(() => {
    if (!historyOpen) return;

    const originalOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [historyOpen]);

  useEffect(() => {
    if (!inputOpen) return;

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [inputOpen]);

  const openInput = () => {
    setInputOpen(true);

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const closeInput = () => {
    if (loading) return;

    setInputOpen(false);
    setQuestion("");
  };

  const streamAnswer = (
    conversationId: string,
    fullAnswer: string,
  ): Promise<void> => {
    return new Promise((resolve) => {
      let currentIndex = 0;

      const streamNext = () => {
        if (currentIndex >= fullAnswer.length) {
          streamTimeoutRef.current = null;
          resolve();
          return;
        }

        let charactersToAdd = 2;

        if (
          fullAnswer[currentIndex] === "\n" ||
          fullAnswer[currentIndex] === " "
        ) {
          charactersToAdd = 3;
        }

        currentIndex = Math.min(
          currentIndex + charactersToAdd,
          fullAnswer.length,
        );

        const visibleAnswer = fullAnswer.slice(0, currentIndex);

        setConversation((prev) =>
          prev.map((item) =>
            item.id === conversationId
              ? {
                  ...item,
                  answer: visibleAnswer,
                }
              : item,
          ),
        );

        streamTimeoutRef.current = setTimeout(streamNext, STREAM_DELAY);
      };

      streamNext();
    });
  };

  const instantMatches = useMemo(() => {
    const q = question.trim().toLowerCase();

    if (!q || loading) return [];

    return notes
      .filter((item) => {
        const nameMatch = item.name?.toLowerCase().includes(q);

        const descMatch = item.desc?.toLowerCase().includes(q);
        // @ts-ignore
        const tagMatch = item.tags?.some((tag) =>
          tag.toLowerCase().includes(q),
        );

        return nameMatch || descMatch || tagMatch;
      })
      .slice(0, INSTANT_MATCH_LIMIT);
  }, [question, notes, loading]);

  const ask = async () => {
    const q = question.trim();

    if (!q || loading) return;

    if (streamTimeoutRef.current) {
      clearTimeout(streamTimeoutRef.current);
      streamTimeoutRef.current = null;
    }

    const conversationId = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`;

    const newItem: ConversationItem = {
      id: conversationId,
      question: q,
      answer: "",
      sources: [],
      computed: false,
    };

    setQuestion("");
    setConversation((prev) => [...prev, newItem]);
    setHistoryOpen(true);
    setLoading(true);

    try {
      const res = await AskMyNotes(q, history);

      if (!res.success) {
        toast(res.answer, "error");

        setConversation((prev) =>
          prev.filter((item) => item.id !== conversationId),
        );

        return;
      }

      setConversation((prev) =>
        prev.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                sources: res.sources,
                computed: res.computed,
              }
            : item,
        ),
      );

      setHistory((prev) =>
        [
          ...prev,
          {
            question: q,
            answer: res.answer,
          },
        ].slice(-MAX_HISTORY_TURNS),
      );

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });

      await streamAnswer(conversationId, res.answer);
    } catch (error) {
      console.error("AskMyNotes error:", error);

      toast("Something went wrong. Please try again.", "error");

      setConversation((prev) =>
        prev.filter((item) => item.id !== conversationId),
      );
    } finally {
      setLoading(false);

      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeInput();
      return;
    }

    if (e.key !== "Enter") return;

    e.preventDefault();

    ask();
  };

  const clearConversation = () => {
    if (loading) return;

    setConversation([]);
    setHistory([]);
    setHistoryOpen(false);
    setQuestion("");

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const closeHistory = () => {
    setHistoryOpen(false);

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const selectedItem = notes.find((item) => item._id === selectedItemId);

  return (
    <>
      {/* =========================================================
          ASK BAR
      ========================================================= */}

      <div
        className="
          pointer-events-none
          fixed
          inset-x-0
          bottom-0
          z-50
          flex
          justify-center
          px-3
          pb-[max(0.75rem,env(safe-area-inset-bottom))]
          sm:bottom-4
          sm:px-4
        "
      >
        <div
          className={`
            pointer-events-auto
            relative
            flex
            w-full
            justify-center
            ${inputOpen ? "max-w-[35rem]" : "max-w-fit"}
          `}
        >
          {inputOpen && (
            <button
              type="button"
              onClick={closeInput}
              disabled={loading}
              aria-label="Close Ask My Notes"
              title="Close Ask My Notes"
              className="
                absolute
                -top-9
                right-1/2
                left-1/2
                 -translate-x-1/2
                flex
                h-7
                w-7
                items-center
                justify-center
                rounded-full
                border
                border-zinc-800
                bg-zinc-950/95
                text-zinc-500
                shadow-lg
                backdrop-blur-xl
                transition-all
                duration-200
                hover:border-zinc-700
                hover:bg-zinc-900
                hover:text-zinc-200
                active:scale-90
                disabled:opacity-30
              "
            >
              <ChevronDown size={15} />
            </button>
          )}

          <div
            className={`
              absolute
              bottom-0
              left-0
              w-full
              origin-left
              transition-all
              duration-500
              ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                inputOpen
                  ? "pointer-events-auto translate-x-0 scale-x-100 opacity-100"
                  : "pointer-events-none -translate-x-6 scale-x-0 opacity-0"
              }
            `}
          >
            {instantMatches.length > 0 && (
              <div
                className="
                  mb-2
                  overflow-hidden
                  rounded-2xl
                  border
                  border-zinc-800
                  bg-zinc-950/95
                  p-2
                  shadow-2xl
                  backdrop-blur-xl
                "
              >
                <div className="mb-1.5 flex items-center gap-1.5 px-1">
                  <FileText size={11} className="text-violet-400" />

                  <span
                    className="
                      text-[10px]
                      font-semibold
                      uppercase
                      tracking-wider
                      text-zinc-500
                    "
                  >
                    Matching notes
                  </span>
                </div>

                <div
                  className="
                    flex
                    gap-1.5
                    overflow-x-auto
                    pb-0.5
                    scrollbar-none
                  "
                >
                  {instantMatches.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setSelectedItemId(item._id)}
                      className="
                        max-w-[170px]
                        shrink-0
                        truncate
                        rounded-lg
                        border
                        border-zinc-700/60
                        bg-zinc-800/80
                        px-2.5
                        py-1.5
                        text-xs
                        text-zinc-200
                        transition
                        active:scale-95
                        hover:bg-zinc-700
                        hover:text-white
                      "
                    >
                      {item.name || "Untitled"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================
                MAIN INPUT
            =================================================== */}

            <div
              className="
                flex
                min-h-[52px]
                items-center
                gap-2
                rounded-2xl
                border
                border-zinc-700/80
                bg-zinc-950/95
                p-1.5
                shadow-[0_8px_40px_rgba(0,0,0,0.45)]
                backdrop-blur-2xl
                transition
                focus-within:border-violet-500/50
                focus-within:ring-1
                focus-within:ring-violet-500/20
              "
            >
              {/* Branding */}
              <div
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-violet-500/10
                "
              >
                <Sparkles size={16} className="text-violet-400" />
              </div>

              {/* Input */}
              <div className="relative min-w-0 flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  enterKeyHint="send"
                  autoComplete="off"
                  placeholder={
                    loading
                      ? "Thinking..."
                      : conversation.length > 0
                        ? "Ask a follow-up..."
                        : "Ask anything from your notes..."
                  }
                  className="
                    w-full
                    bg-transparent
                    px-1
                    pr-7
                    text-sm
                    text-white
                    outline-none
                    placeholder:text-zinc-500
                    disabled:opacity-60
                  "
                />

                {/* Clear input */}
                {question && !loading && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuestion("");

                      requestAnimationFrame(() => {
                        inputRef.current?.focus();
                      });
                    }}
                    aria-label="Clear input"
                    className="
                      absolute
                      right-0
                      top-1/2
                      flex
                      h-7
                      w-7
                      -translate-y-1/2
                      items-center
                      justify-center
                      rounded-lg
                      text-zinc-600
                      transition
                      hover:bg-zinc-800
                      hover:text-zinc-300
                      active:scale-90
                    "
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Conversation */}
              {conversation.length > 0 && !question && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="
                    flex
                    h-8
                    shrink-0
                    items-center
                    gap-1
                    rounded-lg
                    bg-zinc-800
                    px-2
                    text-[10px]
                    font-medium
                    text-zinc-300
                    transition
                    active:scale-95
                    hover:bg-zinc-700
                  "
                  aria-label="Open conversation"
                >
                  <MessageSquare size={12} />

                  <span>{conversation.length}</span>

                  <ChevronUp size={11} />
                </button>
              )}

              {/* Submit */}
              <button
                type="button"
                onClick={ask}
                disabled={loading || !question.trim()}
                aria-label="Ask"
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-gradient-to-br
                  from-violet-600
                  to-fuchsia-600
                  text-white
                  shadow-lg
                  shadow-violet-950/30
                  transition
                  active:scale-90
                  disabled:cursor-not-allowed
                  disabled:opacity-35
                  disabled:shadow-none
                "
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ArrowUp size={17} />
                )}
              </button>
            </div>
          </div>

          {/* =====================================================
              INITIAL SPARKLE BUTTON
          ===================================================== */}

          <button
            type="button"
            onClick={openInput}
            aria-label="Open Ask My Notes"
            title="Open Ask My Notes"
            className={`
              relative
              flex
              h-12
              w-12
              shrink-0
              items-center
              justify-center
              overflow-hidden
              rounded-2xl
              border
              border-violet-500/30
              bg-gradient-to-br
              from-violet-600
              to-fuchsia-600
              text-white
              shadow-[0_8px_35px_rgba(124,58,237,0.35)]
              transition-all
              duration-500
              ease-[cubic-bezier(0.22,1,0.36,1)]
              hover:scale-105
              hover:shadow-[0_10px_45px_rgba(168,85,247,0.45)]
              active:scale-90
              ${
                inputOpen
                  ? "pointer-events-none translate-x-6 scale-0 opacity-0"
                  : "translate-x-0 scale-100 opacity-100"
              }
            `}
          >
            <span
              className="
                absolute
                inset-0
                bg-white/10
                opacity-0
                transition
                duration-300
                hover:opacity-100
              "
            />

            <Sparkles size={20} className="relative animate-pulse" />
          </button>
        </div>
      </div>

      {/* ===========================================================
          BACKDROP
      =========================================================== */}

      {historyOpen && conversation.length > 0 && (
        <div
          className="
            fixed
            inset-0
            z-[60]
            bg-black/60
            backdrop-blur-[2px]
          "
          onClick={closeHistory}
          aria-hidden="true"
        />
      )}

      {/* ===========================================================
          CONVERSATION SHEET
      =========================================================== */}

      {conversation.length > 0 && (
        <div
          className={`
            fixed
            inset-x-0
            bottom-0
            z-[70]
            mx-auto
            flex
            w-full
            max-w-2xl
            flex-col
            overflow-hidden
            rounded-t-[28px]
            border
            border-zinc-800
            bg-zinc-950
            shadow-[0_-20px_80px_rgba(0,0,0,0.55)]
            transition-transform
            duration-300
            ease-out
            ${
              historyOpen
                ? "translate-y-0"
                : "pointer-events-none translate-y-full"
            }
          `}
          style={{
            height: "min(78dvh, 680px)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Ask My Notes conversation"
        >
          {/* Handle */}
          <div
            className="
              flex
              shrink-0
              justify-center
              py-3
            "
          >
            <div
              className="
                h-1
                w-10
                rounded-full
                bg-zinc-700
              "
            />
          </div>

          {/* Header */}
          <div
            className="
              flex
              shrink-0
              items-center
              justify-between
              border-b
              border-zinc-800/80
              px-4
              pb-3
            "
          >
            <div className="flex items-center gap-2.5">
              <div
                className="
                  flex
                  h-8
                  w-8
                  items-center
                  justify-center
                  rounded-xl
                  bg-violet-500/10
                "
              >
                <Sparkles size={15} className="text-violet-400" />
              </div>

              <div>
                <div className="text-sm font-semibold text-white">
                  Ask My Notes
                </div>

                <div className="text-[10px] text-zinc-500">
                  {conversation.length}{" "}
                  {conversation.length === 1 ? "conversation" : "conversations"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearConversation}
                disabled={loading}
                className="
                  flex
                  h-8
                  items-center
                  gap-1.5
                  rounded-lg
                  px-2.5
                  text-[11px]
                  text-zinc-500
                  transition
                  hover:bg-zinc-800
                  hover:text-zinc-200
                  disabled:opacity-40
                "
              >
                <Trash2 size={12} />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={closeHistory}
                className="
                  flex
                  h-8
                  w-8
                  items-center
                  justify-center
                  rounded-lg
                  text-zinc-500
                  transition
                  active:scale-90
                  hover:bg-zinc-800
                  hover:text-zinc-200
                "
                aria-label="Close conversation"
              >
                <ChevronDown size={17} />
              </button>
            </div>
          </div>

          {/* Conversation */}
          <div
            ref={scrollRef}
            className="
              min-h-0
              flex-1
              overflow-y-auto
              overscroll-contain
              px-3
              py-4
              [scrollbar-width:thin]
              [scrollbar-color:#3f3f46_transparent]
            "
          >
            <div className="space-y-5">
              {conversation.map((item, index) => {
                const isLatest = index === conversation.length - 1;

                const isItemLoading = loading && isLatest;

                return (
                  <div key={item.id} className="space-y-3">
                    {/* User */}
                    <div className="flex justify-end">
                      <div
                        className="
                          max-w-[85%]
                          rounded-2xl
                          rounded-br-md
                          border
                          border-violet-700/30
                          bg-violet-950/40
                          px-3.5
                          py-2.5
                          text-sm
                          leading-relaxed
                          text-violet-100
                        "
                      >
                        {item.question}
                      </div>
                    </div>

                    {/* AI */}
                    <div className="flex gap-2.5">
                      <div
                        className="
                          flex
                          h-7
                          w-7
                          shrink-0
                          items-center
                          justify-center
                          rounded-lg
                          bg-gradient-to-br
                          from-violet-600/20
                          to-fuchsia-600/20
                          ring-1
                          ring-violet-500/20
                        "
                      >
                        <Sparkles size={13} className="text-violet-400" />
                      </div>

                      <div className="min-w-0 flex-1">
                        {isItemLoading && !item.answer && (
                          <div
                            className="
                                flex
                                items-center
                                gap-1.5
                                py-2
                              "
                          >
                            <span
                              className="
                                  h-1.5
                                  w-1.5
                                  animate-bounce
                                  rounded-full
                                  bg-violet-400
                                "
                              style={{
                                animationDelay: "-0.3s",
                              }}
                            />

                            <span
                              className="
                                  h-1.5
                                  w-1.5
                                  animate-bounce
                                  rounded-full
                                  bg-violet-400
                                "
                              style={{
                                animationDelay: "-0.15s",
                              }}
                            />

                            <span
                              className="
                                  h-1.5
                                  w-1.5
                                  animate-bounce
                                  rounded-full
                                  bg-violet-400
                                "
                            />
                          </div>
                        )}

                        {item.answer && (
                          <div
                            className="
                              whitespace-pre-wrap
                              text-sm
                              leading-6
                              text-zinc-200
                            "
                          >
                            {item.answer}

                            {isItemLoading && (
                              <span
                                className="
                                  ml-1
                                  inline-block
                                  h-4
                                  w-[2px]
                                  animate-pulse
                                  bg-violet-400
                                  align-middle
                                "
                              />
                            )}
                          </div>
                        )}

                        {item.computed && (
                          <div
                            className="
                              mt-2
                              text-[10px]
                              italic
                              text-zinc-600
                            "
                          >
                            Computed deterministically from your notes.
                          </div>
                        )}

                        {item.sources.length > 0 && (
                          <div className="mt-3">
                            <div
                              className="
                                mb-1.5
                                text-[10px]
                                font-medium
                                uppercase
                                tracking-wider
                                text-zinc-600
                              "
                            >
                              Sources
                            </div>

                            <div
                              className="
                                flex
                                gap-1.5
                                overflow-x-auto
                                pb-1
                                scrollbar-none
                              "
                            >
                              {item.sources.map((source) => (
                                <button
                                  key={source._id}
                                  type="button"
                                  onClick={() => setSelectedItemId(source._id)}
                                  className="
                                      flex
                                      max-w-[180px]
                                      shrink-0
                                      items-center
                                      gap-1.5
                                      rounded-lg
                                      border
                                      border-zinc-800
                                      bg-zinc-900
                                      px-2.5
                                      py-1.5
                                      text-[10px]
                                      text-zinc-300
                                      transition
                                      active:scale-95
                                      hover:border-zinc-700
                                      hover:bg-zinc-800
                                      hover:text-white
                                    "
                                >
                                  <FileText
                                    size={11}
                                    className="
                                        shrink-0
                                        text-zinc-500
                                      "
                                  />

                                  <span className="truncate">
                                    {source.name || "Untitled"}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {index < conversation.length - 1 && (
                      <div className="h-px bg-zinc-900" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sheet Input */}
          <div
            className="
              shrink-0
              border-t
              border-zinc-800
              bg-zinc-950
              p-3
            "
          >
            <div
              className="
                flex
                min-h-[48px]
                items-center
                gap-2
                rounded-xl
                border
                border-zinc-800
                bg-zinc-900/80
                p-1.5
                transition
                focus-within:border-violet-500/50
              "
            >
              <Sparkles
                size={15}
                className="
                  ml-1
                  shrink-0
                  text-violet-400
                "
              />

              <div className="relative min-w-0 flex-1">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  enterKeyHint="send"
                  placeholder={loading ? "Thinking..." : "Ask a follow-up..."}
                  className="
                    w-full
                    bg-transparent
                    pr-7
                    text-sm
                    text-white
                    outline-none
                    placeholder:text-zinc-600
                    disabled:opacity-50
                  "
                />

                {question && !loading && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuestion("");

                      requestAnimationFrame(() => {
                        inputRef.current?.focus();
                      });
                    }}
                    aria-label="Clear input"
                    className="
                      absolute
                      right-0
                      top-1/2
                      flex
                      h-7
                      w-7
                      -translate-y-1/2
                      items-center
                      justify-center
                      rounded-lg
                      text-zinc-600
                      transition
                      hover:bg-zinc-800
                      hover:text-zinc-300
                      active:scale-90
                    "
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={ask}
                disabled={loading || !question.trim()}
                className="
                  flex
                  h-8
                  w-8
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  bg-gradient-to-br
                  from-violet-600
                  to-fuchsia-600
                  text-white
                  transition
                  active:scale-90
                  disabled:opacity-30
                "
                aria-label="Ask follow-up"
              >
                {loading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <ArrowUp size={15} />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===========================================================
          NOTE DETAIL MODAL
      =========================================================== */}

      {selectedItem && (
        <NoteDetailModal
          item={selectedItem}
          onClose={() => setSelectedItemId("")}
          fetchDatas={refetch}
          onEdit={(item) => {
            setSelectedItemId("");
            openEditModal(item);
          }}
        />
      )}
    </>
  );
};

export default AskMyNotesPanel;
