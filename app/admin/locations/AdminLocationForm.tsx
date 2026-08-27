"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { upsertMeetingLocationAction } from "@/app/actions/admin";
import { useToast } from "@/components/ui/toast";

export default function AdminLocationForm({
  existing,
}: {
  existing?: {
    id: string;
    name: string;
    address: string;
    city: string;
    active: boolean;
    approved: boolean;
  };
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(existing?.name ?? "");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [approved, setApproved] = useState(existing?.approved ?? true);
  const [active, setActive] = useState(existing?.active ?? true);

  const save = () => {
    startTransition(async () => {
      const result = await upsertMeetingLocationAction({
        id: existing?.id,
        name,
        address,
        city,
        approved,
        active,
      });
      if (result.error) toast(result.error, "error");
      else {
        toast(existing ? "Location updated." : "Location added.");
        if (!existing) {
          setName("");
          setAddress("");
          setCity("");
        }
      }
    });
  };

  return (
    <div className={`flex flex-col gap-2 ${existing ? "sm:max-w-sm" : "p-5 rounded-2xl border-2 border-zinc-300 bg-zinc-50"}`}>
      {!existing && <h2 className="text-xl font-black">Add location</h2>}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name"
        className="min-h-[44px] rounded-xl border-2 border-zinc-400 px-3 font-semibold"
      />
      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Address"
        className="min-h-[44px] rounded-xl border-2 border-zinc-400 px-3 font-semibold"
      />
      <input
        value={city}
        onChange={(e) => setCity(e.target.value)}
        placeholder="City"
        className="min-h-[44px] rounded-xl border-2 border-zinc-400 px-3 font-semibold"
      />
      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
        Approved
      </label>
      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Active
      </label>
      <Button type="button" onClick={save} disabled={pending}>
        {pending ? "Saving…" : existing ? "Update" : "Add location"}
      </Button>
    </div>
  );
}
