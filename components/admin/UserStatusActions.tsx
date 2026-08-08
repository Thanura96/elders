"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateUserAccountStatusAction } from "@/app/actions/admin";

export default function UserStatusActions({ userId, currentStatus }: { userId: string; currentStatus: "ACTIVE" | "SUSPENDED" | "BANNED" }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const setStatus = async (status: "ACTIVE" | "SUSPENDED" | "BANNED") => {
    setLoading(true);
    try {
      const result = await updateUserAccountStatusAction(userId, status);
      if (result.error) toast(result.error, "error");
      else toast(`Account marked ${status.toLowerCase()}.`);
    } catch { toast("We could not update this account.", "error"); }
    finally { setLoading(false); }
  };
  return <div className="flex flex-wrap gap-2">
    {currentStatus !== "ACTIVE" && <Button size="md" variant="secondary" disabled={loading} onClick={() => setStatus("ACTIVE")}>Restore</Button>}
    {currentStatus !== "SUSPENDED" && <Button size="md" variant="outline" disabled={loading} onClick={() => setStatus("SUSPENDED")}>Suspend</Button>}
    {currentStatus !== "BANNED" && <Button size="md" variant="danger" disabled={loading} onClick={() => setStatus("BANNED")}>Ban</Button>}
  </div>;
}
