import { auth } from "@/lib/auth";
import { SettingsClient } from "@/components/settings/settings-client";
import { redirect } from "next/navigation";
import { isDevBypassAuth } from "@/lib/env";

export default async function SettingsPage() {
  const session = await auth();

  if (!session?.user && isDevBypassAuth()) {
    return (
      <SettingsClient
        user={{ name: "Dev User", email: "dev@life-dash.local", image: null }}
      />
    );
  }

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <SettingsClient
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
    />
  );
}
