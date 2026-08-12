import { getDashboardData } from "@/app/actions/analytics";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { rangeFromSearchParams } from "@/lib/rangeParams";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { preset, timeZone } = rangeFromSearchParams(params);
  const result = await getDashboardData({ preset, timeZone });

  return (
    <DashboardClient
      preset={preset}
      data={result.success ? result.data : null}
      error={result.success ? undefined : result.error}
    />
  );
}
