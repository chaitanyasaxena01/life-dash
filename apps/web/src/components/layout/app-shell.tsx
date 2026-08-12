import { Sidebar } from "./sidebar";
import { TimezoneSync } from "@/components/timezone-sync";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <TimezoneSync />
      <Sidebar />
      <main className="md:pl-60">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-16 md:px-8 md:pt-8">
          {children}
        </div>
      </main>
    </div>
  );
}
