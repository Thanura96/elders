"use client";

import { useTransition } from "react";
import { Compass } from "lucide-react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { startDiscoveringPeopleAction } from "@/app/actions/provider";

export default function EnableDiscoverButton() {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button type="button" size="lg" disabled={pending} onClick={() => startTransition(async () => { const result = await startDiscoveringPeopleAction(); if (result.error) return toast(result.error, "error"); toast("You can now book meetings with other people using this same account."); router.refresh(); })}><Compass className="mr-2 h-5 w-5" aria-hidden="true" />{pending ? "Updating…" : "Also discover people"}</Button>;
}
