import { getConnectedSources } from "@/app/actions/sources";
import { SourcesClient } from "@/components/sources/sources-client";

export const maxDuration = 60;

export default async function SourcesPage() {
  const result = await getConnectedSources();
  return (
    <SourcesClient
      initial={result.success ? result.data : null}
      error={result.success ? undefined : result.error}
    />
  );
}
