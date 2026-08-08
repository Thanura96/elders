"use client";

import React from "react";
import { markAllNotificationsReadAction } from "@/app/actions/notification";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";

export default function MarkAllReadButton() {
  const router = useRouter();

  const handleClick = async () => {
    await markAllNotificationsReadAction();
    router.refresh();
  };

  return (
    <Button onClick={handleClick} variant="outline" size="md">
      Mark all as read
    </Button>
  );
}
