"use client";

import { FormEvent, useState, useTransition } from "react";
import { MessageCircle, Send } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { sendBookingMessageAction } from "@/app/actions/message";

type Message = { id: string; senderId: string; senderName: string; body: string; createdAt: string };

export default function BookingMessageThread({ sessionId, viewerId, initialMessages }: { sessionId: string; viewerId: string; initialMessages: Message[] }) {
  const { toast } = useToast();
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await sendBookingMessageAction({ sessionId, body });
      if (result.error) return toast(result.error, "error");
      if (result.message) {
        setMessages((current) => [...current, { ...result.message, senderId: viewerId, senderName: "You" }]);
        setBody("");
      }
    });
  };
  return <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#e5f1ef] text-[#174b51]"><MessageCircle className="h-5 w-5" aria-hidden="true" /></span><div><h2 className="text-xl font-extrabold text-zinc-900">Booking messages</h2><p className="mt-1 text-sm leading-6 text-zinc-600">Use this for simple meeting coordination. Keep addresses, payment details, and sensitive information private.</p></div></div><div className="mt-5 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-[#f8f7f4] p-3">{messages.length ? messages.map((message) => { const mine = message.senderId === viewerId; return <article key={message.id} className={`max-w-[90%] rounded-xl p-3 ${mine ? "ml-auto bg-[#174b51] text-white" : "bg-white text-zinc-900 shadow-sm"}`}><p className={`text-xs font-bold ${mine ? "text-[#d8ebe8]" : "text-zinc-500"}`}>{mine ? "You" : message.senderName} · {new Date(message.createdAt).toLocaleString()}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{message.body}</p></article>; }) : <p className="p-3 text-sm leading-6 text-zinc-600">No messages yet. Confirm a practical detail without sharing anything sensitive.</p>}</div><form onSubmit={send} className="mt-4 flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="booking-message">Message</label><textarea id="booking-message" value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} required rows={2} placeholder="Write a coordination message…" className="min-h-12 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-base focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /><Button type="submit" disabled={pending || !body.trim()}>{pending ? "Sending…" : <><Send className="mr-2 h-4 w-4" aria-hidden="true" />Send</>}</Button></form></section>;
}
