export type SessionStatus =
  | "PENDING"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "ACTIVE"
  | "ENDED";

export type SessionType = "MEETING";

export type PaymentStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "AUTHORIZED"
  | "RELEASED"
  | "FAILED"
  | "REFUNDED";

export interface SessionWithUsers {
  id: string;
  memberId: string;
  providerId: string;
  meetingRef: string;
  status: SessionStatus;
  type: SessionType;
  topic: string | null;
  price: number | null;
  scheduledAt: Date | null;
  meetingDetails?: string | null;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
  endedAt: Date | null;
  member: { id: string; name: string; image?: string | null };
  provider: { id: string; name: string; image?: string | null };
}
