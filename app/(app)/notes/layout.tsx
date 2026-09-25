import { ReactNode } from "react";
import { AppDataProvider } from "@/app/context/app-data-context";
import AppShell from "@/app/components/(main)/notes/layout/app-shell";

export default function NotesLayout({ children }: { children: ReactNode }) {
  return (
    <AppDataProvider>
      <AppShell>{children}</AppShell>
    </AppDataProvider>
  );
}
