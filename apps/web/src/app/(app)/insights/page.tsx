import { getInsightsAction } from "@/app/actions/insights";
import { InsightsClient } from "@/components/insights/insights-client";
import { rangeFromSearchParams } from "@/lib/rangeParams";

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { preset, timeZone } = rangeFromSearchParams(params);
  const result = await getInsightsAction();

  return (
    <InsightsClient
      preset={preset}
      timeZone={timeZone}
      insights={result.success ? result.data : []}
      error={result.success ? undefined : result.error}
    />
  );
}
