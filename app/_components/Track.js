"use client";
// 페이지를 열 때마다 visit 기록 (유입 경로 포함)
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackVisit } from "@/lib/track";
import { sendGA4PageView } from "@/lib/ga4";

export default function Track() {
  const pathname = usePathname();
  useEffect(() => {
    trackVisit();
    sendGA4PageView(pathname);
  }, [pathname]);
  return null;
}
