import { redirect } from "next/navigation";
import { getOptionalUserId } from "@/lib/auth";

export default async function HomePage() {
  const userId = await getOptionalUserId();
  redirect(userId ? "/dashboard" : "/login");
}
