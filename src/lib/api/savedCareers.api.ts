import { api } from "./axios";
import type { CareerListItem } from "../../features/catalog/catalog.types";

export interface SavedCareerDto extends CareerListItem {
  savedAt: string;
  isActivePathway: boolean;
  /** Retired after it was saved. It stays listed. */
  isRetired: boolean;
}

/** GET /me/careers: the signed-in person's saved careers, most recently saved first. */
export async function fetchSavedCareers(): Promise<SavedCareerDto[]> {
  const { data } = await api.get<SavedCareerDto[]>("/me/careers");
  return data;
}

/** Saving is idempotent and never starts or changes a pathway. */
export async function saveCareer(careerId: string): Promise<void> {
  await api.put(`/careers/${encodeURIComponent(careerId)}/save`);
}

export async function removeSavedCareer(careerId: string): Promise<void> {
  await api.delete(`/careers/${encodeURIComponent(careerId)}/save`);
}
