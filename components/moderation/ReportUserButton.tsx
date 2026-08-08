"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createReportAction } from "@/app/actions/moderation";

interface ReportUserButtonProps {
  sessionId: string;
  reportedUserId: string;
  reportedUserName: string;
}

export default function ReportUserButton({ sessionId, reportedUserId, reportedUserName }: ReportUserButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await createReportAction({ sessionId, reportedUserId, reason });
      if (result.error) toast(result.error, "error");
      else {
        toast("Your report was sent privately to our safety team.");
        setOpen(false);
        setReason("");
      }
    } catch {
      toast("We could not send your report. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 text-base font-bold text-red-700 dark:text-red-300 underline rounded focus:outline-none focus:ring-4 focus:ring-amber-500/80"><Flag className="w-5 h-5" aria-hidden="true" />Report {reportedUserName}</button>;
  }

  return (
    <form onSubmit={submit} className="mt-4 p-4 rounded-xl border-2 border-red-500 bg-red-50 dark:bg-red-950/30 flex flex-col gap-3">
      <label className="text-lg font-black text-red-950 dark:text-red-100" htmlFor={`report-${sessionId}`}>Tell us what happened</label>
      <textarea id={`report-${sessionId}`} value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={800} required rows={3} className="rounded-xl border-2 border-red-400 bg-white dark:bg-zinc-900 px-3 py-2 text-lg font-semibold focus:outline-none focus:ring-4 focus:ring-amber-500/80" />
      <p className="text-sm font-semibold text-red-800 dark:text-red-200">Only the Connected safety team can see this report.</p>
      <div className="flex gap-3"><Button type="submit" size="md" variant="danger" disabled={saving}>{saving ? "Sending…" : "Send report"}</Button><Button type="button" size="md" variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button></div>
    </form>
  );
}
