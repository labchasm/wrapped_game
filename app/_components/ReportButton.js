"use client";
// "문제가 이상해요" 신고. 사진 가림이 어긋나 정답이 보이거나 글자를 잘못 읽은 문제를 알려줌
// 점수·게임 흐름에는 영향 없음. 이유 목록은 lib/reports.js 의 REPORT_REASONS 와 같게
import { useState } from "react";
import { api } from "@/lib/client";
import { visitor } from "@/lib/track";
import { useT } from "./Lang";

const REASONS = [
  ["answer_visible", "rp_visible"],
  ["misread", "rp_misread"],
  ["other", "rp_other"],
];

export default function ReportButton({ quizId, route }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(""); // "" | sending | done | 오류 문구

  async function send(reason) {
    setState("sending");
    const r = await api("/api/report", { method: "POST", body: { quizId, reason, route, visitor: visitor() } });
    setState(r.ok ? "done" : r.data.error || t("err_report_fail"));
  }

  if (state === "done") return <p className="report-note">{t("rp_done")}</p>;
  if (!open) return <button className="link report-link" onClick={() => setOpen(true)}>{t("rp_link")}</button>;
  return (
    <div className="report-box">
      <p className="small" style={{ fontWeight: 700 }}>{t("rp_q")}</p>
      {REASONS.map(([k, label]) => (
        <button key={k} className="btn ghost small" disabled={state === "sending"} onClick={() => send(k)}>{t(label)}</button>
      ))}
      {state && state !== "sending" && <p className="error small">{state}</p>}
      <button className="link" onClick={() => setOpen(false)}>{t("close")}</button>
    </div>
  );
}
