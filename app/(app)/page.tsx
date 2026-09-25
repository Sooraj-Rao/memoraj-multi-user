import Link from "next/link";
import {
  Brain,
  NotebookText,
  ListTodo,
  Wallet,
  ChevronRight,
  UserCircle2,
} from "lucide-react";
import LogoutButton from "@/app/components/shared/auth/logout-button";

type WorldCard = {
  name: string;
  href: string;
  icon: typeof NotebookText;
  accentText: string;
  accentSoft: string;
  accentBorder: string;
};

const worlds: WorldCard[] = [
  {
    name: "Notes",
    href: "/notes",
    icon: NotebookText,
    accentText: "text-cyan-400",
    accentSoft: "bg-cyan-500/10",
    accentBorder: "border-cyan-500/25",
  },
  {
    name: "Todos",
    href: "/todos",
    icon: ListTodo,
    accentText: "text-violet-400",
    accentSoft: "bg-violet-500/10",
    accentBorder: "border-violet-500/25",
  },
];

const Page = () => {
  return (
    <div className="mx-4 my-2">
      <header className="flex items-center justify-between gap-1 sticky top-0 left-0 border-b border-zinc-900 bg-zinc-950 p-2">
        <div className="flex flex-1 items-center justify-center gap-1">
          <Brain size={16} className="text-cyan-600" />
          <span className="text-cyan-200 ">MemoRaj</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href="/account"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-200"
            aria-label="Account"
          >
            <UserCircle2 size={18} />
          </Link>
          <LogoutButton
            iconOnly
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-200"
          />
        </div>
      </header>
      <div className=" mt-4  flex flex-col sm:flex-row w-full  gap-2.5">
        {worlds.map((world) => {
          const Icon = world.icon;

          return (
            <Link
              key={world.name}
              href={world.href}
              className={`group flex w-full items-center gap-3 rounded-2xl border ${world.accentBorder} ${world.accentSoft} p-4 transition active:scale-[0.98]`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${world.accentSoft} ${world.accentText}`}
              >
                <Icon size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{world.name}</p>
              </div>

              <ChevronRight
                size={16}
                className="shrink-0 text-zinc-600 transition group-hover:text-zinc-300"
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default Page;
