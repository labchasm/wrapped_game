"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../../_components/Top";
import { api } from "@/lib/client";
import { track } from "@/lib/track";
import { useT } from "../../_components/Lang";

export default function Restore({ secret }) {
  const router = useRouter();
  const { t } = useT();
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/restore", { method: "POST", body: { secret } }).then((r) => {
      track("restore_result",{result:r.ok?"ok":"failed",status:r.status});
      if (r.ok) router.replace("/me");
      else setError(r.data.error || "err_restore_fail");
    });
  }, [secret, router]);
  return (
    <>
      <Top />
      <main className="page">
        {error ? <><p className="error">{t(error)}</p><Link className="btn" href="/">{t("go_home")}</Link></> : <p className="muted">{t("restore_loading")}</p>}
      </main>
    </>
  );
}
