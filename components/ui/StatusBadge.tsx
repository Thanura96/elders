import { CheckCircle2, CircleAlert, Clock3, RotateCcw, XCircle } from "lucide-react";
import { clsx } from "clsx";

type StatusBadgeProps = {
  status: string;
  label?: string;
  className?: string;
};

const variants: Record<string, { className: string; icon: typeof CheckCircle2 }> = {
  PENDING: { className: "border-amber-300 bg-amber-50 text-amber-950", icon: Clock3 },
  PENDING_PAYMENT: { className: "border-amber-300 bg-amber-50 text-amber-950", icon: Clock3 },
  PAID: { className: "border-sky-300 bg-sky-50 text-sky-950", icon: CheckCircle2 },
  CONFIRMED: { className: "border-emerald-300 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  COMPLETED: { className: "border-emerald-300 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  CANCELLED: { className: "border-zinc-300 bg-zinc-100 text-zinc-800", icon: XCircle },
  REFUND_PENDING: { className: "border-amber-300 bg-amber-50 text-amber-950", icon: RotateCcw },
  REFUNDED: { className: "border-zinc-300 bg-zinc-100 text-zinc-800", icon: RotateCcw },
  DISPUTED: { className: "border-rose-300 bg-rose-50 text-rose-950", icon: CircleAlert },
  FAILED: { className: "border-rose-300 bg-rose-50 text-rose-950", icon: XCircle },
  AUTHORIZED: { className: "border-sky-300 bg-sky-50 text-sky-950", icon: CheckCircle2 },
  RELEASED: { className: "border-emerald-300 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  NOT_REQUIRED: { className: "border-zinc-300 bg-zinc-100 text-zinc-800", icon: CheckCircle2 },
  ACTIVE: { className: "border-emerald-300 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  SUSPENDED: { className: "border-amber-300 bg-amber-50 text-amber-950", icon: Clock3 },
  BANNED: { className: "border-rose-300 bg-rose-50 text-rose-950", icon: XCircle },
  OPEN: { className: "border-amber-300 bg-amber-50 text-amber-950", icon: CircleAlert },
  RESOLVED: { className: "border-emerald-300 bg-emerald-50 text-emerald-950", icon: CheckCircle2 },
  DISMISSED: { className: "border-zinc-300 bg-zinc-100 text-zinc-800", icon: CheckCircle2 },
};

export default function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const variant = variants[status] ?? { className: "border-zinc-300 bg-zinc-100 text-zinc-800", icon: CircleAlert };
  const Icon = variant.icon;
  const text = label ?? status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-bold leading-5", variant.className, className)}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      {text}
    </span>
  );
}
