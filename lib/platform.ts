import { prisma } from "@/lib/prisma";
import { BOOKING_CURRENCY, clampBps, clampPercent } from "@/lib/money";

export { splitPayment } from "@/lib/money";

const SETTINGS_KEY = "default";

export type PlatformFeeConfig = {
  platformFeeBps: number;
  fullRefundHours: number;
  lateCancelRefundPercent: number;
  currency: string;
};

const FALLBACK: PlatformFeeConfig = {
  platformFeeBps: Number(process.env.PLATFORM_FEE_BPS ?? "1000"),
  fullRefundHours: Number(process.env.FULL_REFUND_HOURS ?? "24"),
  lateCancelRefundPercent: Number(process.env.LATE_CANCEL_REFUND_PERCENT ?? "50"),
  currency: BOOKING_CURRENCY,
};

export async function getPlatformSettings(): Promise<PlatformFeeConfig> {
  const row = await prisma.platformSettings.findUnique({ where: { key: SETTINGS_KEY } });
  if (!row) {
    return {
      platformFeeBps: clampBps(FALLBACK.platformFeeBps),
      fullRefundHours: Math.max(0, FALLBACK.fullRefundHours),
      lateCancelRefundPercent: clampPercent(FALLBACK.lateCancelRefundPercent),
      currency: FALLBACK.currency,
    };
  }
  return {
    platformFeeBps: clampBps(row.platformFeeBps),
    fullRefundHours: Math.max(0, row.fullRefundHours),
    lateCancelRefundPercent: clampPercent(row.lateCancelRefundPercent),
    // PayHere supports LKR only. Older settings may still contain "usd" from
    // the previous gateway, so never let that legacy value reach checkout UI.
    currency: BOOKING_CURRENCY,
  };
}

export async function upsertPlatformSettings(
  input: Omit<Partial<PlatformFeeConfig>, "currency">
) {
  const current = await getPlatformSettings();
  return prisma.platformSettings.upsert({
    where: { key: SETTINGS_KEY },
    create: {
      key: SETTINGS_KEY,
      platformFeeBps: clampBps(input.platformFeeBps ?? current.platformFeeBps),
      fullRefundHours: Math.max(0, input.fullRefundHours ?? current.fullRefundHours),
      lateCancelRefundPercent: clampPercent(
        input.lateCancelRefundPercent ?? current.lateCancelRefundPercent
      ),
      currency: BOOKING_CURRENCY,
    },
    update: {
      ...(input.platformFeeBps !== undefined
        ? { platformFeeBps: clampBps(input.platformFeeBps) }
        : {}),
      ...(input.fullRefundHours !== undefined
        ? { fullRefundHours: Math.max(0, input.fullRefundHours) }
        : {}),
      ...(input.lateCancelRefundPercent !== undefined
        ? { lateCancelRefundPercent: clampPercent(input.lateCancelRefundPercent) }
        : {}),
      // Saving the settings also repairs a legacy non-LKR value in MongoDB.
      currency: BOOKING_CURRENCY,
    },
  });
}
