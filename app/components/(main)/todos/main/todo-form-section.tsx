"use client";

import { type ReactNode } from "react";

import { ChevronDown } from "lucide-react";

type TodoFormSectionAccent =
  | "amber"
  | "emerald"
  | "orange"
  | "violet"
  | "cyan";

type TodoFormSectionProps = {
  icon: ReactNode;
  title: string;
  summary?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  accent?: TodoFormSectionAccent;
};

const accentStyles: Record<
  TodoFormSectionAccent,
  {
    openSection: string;
    openIcon: string;
    openSummary: string;
    openChevron: string;
    divider: string;
  }
> = {
  amber: {
    openSection: "border-amber-500/25 bg-amber-500/[0.04]",
    openIcon: "bg-amber-500 text-white shadow-[0_4px_14px_-2px_rgba(245,158,11,0.45)]",
    openSummary: "text-amber-300/80",
    openChevron: "bg-amber-500/15 text-amber-300",
    divider: "border-amber-500/10",
  },
  emerald: {
    openSection: "border-emerald-500/25 bg-emerald-500/[0.04]",
    openIcon: "bg-emerald-500 text-white shadow-[0_4px_14px_-2px_rgba(16,185,129,0.45)]",
    openSummary: "text-emerald-300/80",
    openChevron: "bg-emerald-500/15 text-emerald-300",
    divider: "border-emerald-500/10",
  },
  orange: {
    openSection: "border-orange-500/25 bg-orange-500/[0.04]",
    openIcon: "bg-orange-500 text-white shadow-[0_4px_14px_-2px_rgba(249,115,22,0.45)]",
    openSummary: "text-orange-300/80",
    openChevron: "bg-orange-500/15 text-orange-300",
    divider: "border-orange-500/10",
  },
  violet: {
    openSection: "border-violet-500/25 bg-violet-500/[0.04]",
    openIcon: "bg-violet-500 text-white shadow-[0_4px_14px_-2px_rgba(139,92,246,0.45)]",
    openSummary: "text-violet-300/80",
    openChevron: "bg-violet-500/15 text-violet-300",
    divider: "border-violet-500/10",
  },
  cyan: {
    openSection: "border-cyan-500/25 bg-cyan-500/[0.04]",
    openIcon: "bg-cyan-500 text-white shadow-[0_4px_14px_-2px_rgba(6,182,212,0.45)]",
    openSummary: "text-cyan-300/80",
    openChevron: "bg-cyan-500/15 text-cyan-300",
    divider: "border-cyan-500/10",
  },
};

const TodoFormSection = ({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
  accent = "violet",
}: TodoFormSectionProps) => {
  const colors = accentStyles[accent];

  return (
    <section
      className={`overflow-hidden rounded-2xl border transition-colors duration-200 ${
        open
          ? colors.openSection
          : "border-zinc-900 bg-zinc-950 hover:border-zinc-800"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="group flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition active:scale-[0.99]"
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${
            open
              ? colors.openIcon
              : "bg-zinc-900 text-zinc-500 ring-1 ring-white/5 group-hover:bg-zinc-800 group-hover:text-zinc-300"
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-sm font-semibold transition-colors ${
              open ? "text-white" : "text-zinc-300"
            }`}
          >
            {title}
          </span>
          {summary && (
            <span
              className={`mt-0.5 block truncate text-xs transition-colors ${
                open ? colors.openSummary : "text-zinc-600"
              }`}
            >
              {summary}
            </span>
          )}
        </span>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
            open
              ? `rotate-180 ${colors.openChevron}`
              : "text-zinc-600 group-hover:bg-zinc-900 group-hover:text-zinc-400"
          }`}
        >
          <ChevronDown size={15} />
        </span>
      </button>
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className={`border-t px-3.5 pt-3 pb-4 ${colors.divider}`}>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
};

export default TodoFormSection;
