/**
 * Explicit public / private DTOs so User records are never serialized wholesale.
 */

export const PUBLIC_PROFILE_SELECT = {
  id: true,
  name: true,
  bio: true,
  topics: true,
  languages: true,
  location: true,
  image: true,
  pricePerSession: true,
  priceCents: true,
  availabilityNote: true,
  providerPublished: true,
  providerServiceArea: true,
  timezone: true,
  role: true,
  capabilities: true,
} as const;

export const PRIVATE_CONTACT_SELECT = {
  contactPhone: true,
  contactWhatsApp: true,
  email: true,
} as const;

export type PublicProfile = {
  id: string;
  name: string;
  bio: string | null;
  topics: string[];
  languages: string[];
  location: string | null;
  image: string | null;
  pricePerSession: number | null;
  priceCents: number | null;
  availabilityNote: string | null;
  providerPublished: boolean;
  providerServiceArea: string | null;
  timezone: string;
  role: string;
  capabilities: string[];
};

export function toPublicProfile<T extends PublicProfile>(user: T): PublicProfile {
  return {
    id: user.id,
    name: user.name,
    bio: user.bio,
    topics: user.topics,
    languages: user.languages,
    location: user.location,
    image: user.image,
    pricePerSession: user.pricePerSession,
    priceCents: user.priceCents,
    availabilityNote: user.availabilityNote,
    providerPublished: user.providerPublished,
    providerServiceArea: user.providerServiceArea,
    timezone: user.timezone,
    role: user.role,
    capabilities: user.capabilities,
  };
}
