import { redirect } from "next/navigation";
import { getOptionalUserId } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = await getOptionalUserId();
  if (!userId) {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
