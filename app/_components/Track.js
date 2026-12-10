"use client";
// 페이지를 열 때마다 visit 기록 (유입 경로 포함)
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackVisit } from "@/lib/track";

export default function Track() {
  const pathname = usePathname();
  useEffect(() => {
    trackVisit();
  }, [pathname]);
  return null;
}
