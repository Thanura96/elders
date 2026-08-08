import Button from "@/components/ui/button";
import { formatCurrency } from "@/lib/stripe";

interface BookSessionButtonProps {
  providerId: string;
  providerName: string;
  pricePerSession: number | null;
  canAcceptPayments: boolean;
}

export default function BookSessionButton({
  providerId,
  providerName,
  pricePerSession,
  canAcceptPayments,
}: BookSessionButtonProps) {
  if (!pricePerSession || !canAcceptPayments) {
    return (
      <p className="text-base font-bold text-zinc-500 dark:text-zinc-400" role="status">
        {providerName} is not accepting paid bookings yet.
      </p>
    );
  }

  return (
    <Button href={`/bookings/${providerId}`} variant="secondary" size="lg" className="w-full">
      Book a Meeting · {formatCurrency(pricePerSession)}
    </Button>
  );
}
