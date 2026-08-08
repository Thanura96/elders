"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { resolveReportAction } from "@/app/actions/admin";

export default function ReportResolutionActions({ reportId }: { reportId: string }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const resolve = async (status: "RESOLVED" | "DISMISSED") => {
    setLoading(true);
    try {
      const result = await resolveReportAction(reportId, status);
      if (result.error) toast(result.error, "error");
      else toast("Report updated.");
    } catch { toast("We could not update this report.", "error"); }
    finally { setLoading(false); }
  };
  return <div className="flex flex-wrap gap-2"><Button size="md" disabled={loading} onClick={() => resolve("RESOLVED")}>Resolve</Button><Button size="md" variant="secondary" disabled={loading} onClick={() => resolve("DISMISSED")}>Dismiss</Button></div>;
}
