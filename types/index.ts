export type Role = "MEMBER" | "PROVIDER" | "ADMIN";
export type Capability = "MEMBER" | "PROVIDER";

export type { SessionStatus, SessionType, SessionWithUsers, PaymentStatus } from "./session";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  capabilities: Capability[];
  bio?: string | null;
  topics: string[];
  languages: string[];
  location?: string | null;
  image?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProviderProfile {
  id: string;
  name: string;
  role: "PROVIDER";
  bio: string;
  topics: string[];
  languages: string[];
  location?: string | null;
  image?: string | null;
  pricePerSession?: number | null;
}

/** @deprecated Use ProviderProfile */
export type ExpertProfile = ProviderProfile;
