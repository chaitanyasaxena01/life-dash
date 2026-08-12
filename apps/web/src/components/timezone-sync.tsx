"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Persist the browser IANA time zone in the URL so server ranges match local days. */
export function TimezoneSync() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("tz")) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("tz", tz);
    router.replace(`${pathname}?${params.toString()}`);
  }, [pathname, router, searchParams]);

  return null;
}
