/**
 * Human-readable booking references: CON-2026-A7B92X
 * Stored in Session.meetingRef (legacy Mongo field livekitRoom).
 */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateBookingReference(date = new Date()): string {
  const year = date.getUTCFullYear();
  let suffix = "";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (let i = 0; i < 6; i++) {
    suffix += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return `CON-${year}-${suffix}`;
}

export function isBookingReference(value: string): boolean {
  return /^CON-\d{4}-[A-Z0-9]{6}$/.test(value);
}
