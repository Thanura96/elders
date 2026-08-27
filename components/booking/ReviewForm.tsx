"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createReviewAction } from "@/app/actions/moderation";

export default function ReviewForm({
  sessionId,
  otherPersonName,
}: {
  sessionId: string;
  otherPersonName?: string;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await createReviewAction({ sessionId, rating, comment });
      if (result.error) toast(result.error, "error");
      else {
        toast("Thank you for sharing your rating.");
        setOpen(false);
      }
    } catch {
      toast("We could not save your rating. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} variant="outline" size="md" className="w-full">
        Rate {otherPersonName ? otherPersonName : "this meeting"}
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="border-t-2 border-zinc-200 pt-4 flex flex-col gap-4">
      <fieldset>
        <legend className="text-lg font-black text-zinc-950">
          How was your meeting{otherPersonName ? ` with ${otherPersonName}` : ""}?
        </legend>
        <div className="flex gap-2 mt-3" role="radiogroup" aria-label="Meeting rating">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} out of 5 stars`}
              aria-pressed={rating === value}
              className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-amber-500/80 ${
                rating >= value
                  ? "bg-amber-400 border-amber-700 text-amber-950"
                  : "bg-white border-zinc-400 text-zinc-400"
              }`}
            >
              <Star className="w-6 h-6 fill-current" aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-2 text-lg font-bold text-zinc-900">
        Optional comment
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={800}
          rows={3}
          className="rounded-xl border-3 border-zinc-400 bg-white px-4 py-3 text-lg font-semibold focus:outline-none focus:ring-4 focus:ring-amber-500/80"
        />
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button type="submit" size="md" disabled={saving || rating === 0}>
          {saving ? "Saving rating…" : "Save rating"}
        </Button>
        <Button
          type="button"
          onClick={() => setOpen(false)}
          variant="secondary"
          size="md"
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
