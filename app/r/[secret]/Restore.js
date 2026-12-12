"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../../_components/Top";
import { api } from "@/lib/client";
import { track } from "@/lib/track";

export default function Restore({ secret }) {
  const router = useRouter();
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/restore", { method: "POST", body: { secret } }).then((r) => {
      track("restore_result",{result:r.ok?"ok":"failed",status:r.status});
      if (r.ok) router.replace("/me");
      else setError(r.data.error || "기록을 찾지 못했어요.");
    });
  }, [secret, router]);
  return (
    <>
      <Top />
      <main className="page">
        {error ? <><p className="error">{error}</p><Link className="btn" href="/">처음으로</Link></> : <p className="muted">내 기록을 불러오는 중…</p>}
      </main>
    </>
  );
}
