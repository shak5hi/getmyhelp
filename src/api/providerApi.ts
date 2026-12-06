import { apiGet, apiPost } from "./client";

/**
 * What a resident may see about a provider who works for them. No ID numbers
 * and no document files — only which background checks an admin has verified.
 *
 * `is_verified` is set by the server, never by hand: it is true only when an
 * admin has verified a profile photo, a photo ID and a police verification
 * certificate — and, for drivers, a driving licence as well.
 */
export interface ProviderTrustProfile {
  id: string;
  first_name: string;
  last_name?: string | null;
  phone?: string | null;
  profile_image?: string | null;
  is_verified: boolean;
  /** Average of residents' ratings, null until someone has rated. */
  rating: number | null;
  rating_count: number;
  years_experience?: number | null;
  languages_known?: string[] | null;
  roles: string[];
  /** e.g. ["Profile photo", "Photo ID", "Police verification", "Driving licence"] */
  verified_checks: string[];
  is_driver: boolean;
  /** This resident's own rating of their latest assignment with the provider. */
  my_rating: number | null;
  my_feedback: string | null;
  /** The assignment a new rating applies to. */
  rate_assignment_id: string | null;
}

export const getProviderProfile = async (providerId: string): Promise<ProviderTrustProfile> => {
  const res = await apiGet(`/customer/providers/${providerId}/profile`);
  return res?.data;
};

/** Rate (or re-rate) the provider for one of my assignments, 1–5 stars. */
export const rateAssignment = async (
  assignmentId: string,
  rating: number,
  feedback?: string
): Promise<ProviderTrustProfile> => {
  const res = await apiPost(`/customer/assignments/${assignmentId}/rating`, {
    rating,
    feedback: feedback?.trim() || null,
  });
  return res?.data;
};
