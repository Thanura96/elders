"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { updateContactInfoAction } from "@/app/actions/user";
import { useToast } from "@/components/ui/toast";

export default function ContactSettingsForm({
  initialPhone,
  initialWhatsApp,
}: {
  initialPhone: string | null;
  initialWhatsApp: string | null;
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [contactPhone, setContactPhone] = useState(initialPhone ?? "");
  const [contactWhatsApp, setContactWhatsApp] = useState(initialWhatsApp ?? "");

  return (
    <section className="p-6 rounded-3xl border-3 border-zinc-300 bg-white flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-black text-zinc-950">Private meeting contact</h2>
        <p className="text-lg font-semibold text-zinc-600">
          Only shared on Meeting Details after a booking is confirmed. Never shown publicly.
        </p>
      </div>
      <label className="flex flex-col gap-1 font-bold">
        Mobile phone
        <input
          type="tel"
          value={contactPhone}
          onChange={(e) => setContactPhone(e.target.value)}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3 text-lg font-semibold"
          placeholder="+94771234567"
        />
      </label>
      <label className="flex flex-col gap-1 font-bold">
        WhatsApp (optional)
        <input
          type="tel"
          value={contactWhatsApp}
          onChange={(e) => setContactWhatsApp(e.target.value)}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3 text-lg font-semibold"
          placeholder="+94771234567"
        />
      </label>
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await updateContactInfoAction({ contactPhone, contactWhatsApp });
            if (result.error) toast(result.error, "error");
            else toast("Contact details saved privately.");
          })
        }
      >
        {pending ? "Saving…" : "Save contact details"}
      </Button>
    </section>
  );
}
