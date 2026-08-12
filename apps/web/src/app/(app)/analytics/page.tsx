import { getAnalyticsData } from "@/app/actions/analytics";
import { AnalyticsClient } from "@/components/analytics/analytics-client";
import { rangeFromSearchParams } from "@/lib/rangeParams";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { preset, timeZone } = rangeFromSearchParams(params);
  const result = await getAnalyticsData({ preset, timeZone });

  return (
    <AnalyticsClient
      preset={preset}
      data={result.success ? result.data : null}
      error={result.success ? undefined : result.error}
    />
  );
}
