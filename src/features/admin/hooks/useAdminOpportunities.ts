import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  createAdminOpportunity,
  fetchAdminOpportunities,
  findAdminOpportunity,
  updateAdminOpportunity,
  updateAdminOpportunityStatus,
  type FetchAdminOpportunitiesParams,
} from "../../../lib/api/adminOpportunities.api";
import { fetchOpportunity } from "../../../lib/api/opportunities.api";
import { queryKeys } from "../../../lib/queryKeys";
import type {
  AdminOpportunity,
  AdminOpportunityListItem,
  AdminOpportunityPage,
  CreateOpportunityInput,
  OpportunityRecord,
  OpportunityStatusInput,
  UpdateOpportunityInput,
} from "../adminOpportunities.types";

/** One page of listings for the admin table. The last page stays up while the next loads. */
export function useAdminOpportunityList(params: FetchAdminOpportunitiesParams) {
  return useQuery({
    queryKey: queryKeys.admin.opportunities.list(params),
    queryFn: () => fetchAdminOpportunities(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}

/** A listing's row from any list page already loaded. */
function findCachedListItem(
  queryClient: QueryClient,
  id: string,
): AdminOpportunityListItem | undefined {
  const pages = queryClient.getQueriesData<AdminOpportunityPage>({
    queryKey: queryKeys.admin.opportunities.lists,
  });
  for (const [, page] of pages) {
    const found = page?.items.find((item) => item.id === id);
    if (found) return found;
  }
  return undefined;
}

/**
 * Everything that can be found about a listing without an admin read of one:
 * its list row, plus the public page's details when it is verified (closed
 * ones included). Null when the listing isn't there.
 */
async function loadOpportunityRecord(
  queryClient: QueryClient,
  id: string,
): Promise<OpportunityRecord | null> {
  const item = findCachedListItem(queryClient, id) ?? (await findAdminOpportunity(id));
  if (!item) return null;

  if (item.verification === "VERIFIED") {
    try {
      const pub = await fetchOpportunity(id);
      return {
        source: "public",
        listing: {
          ...item,
          description: pub.description,
          responsibilities: pub.responsibilities ?? [],
          audience: pub.audience ?? [],
          pay: pub.pay,
          duration: pub.duration,
          startDate: pub.startDate,
          applyUrl: pub.applyUrl,
          careers: (pub.careers ?? []).map(({ id: careerId, title }) => ({ id: careerId, title })),
        },
      };
    } catch {
      // The basic fields are still worth editing; the page says what's missing.
    }
  }
  return { source: "list", listing: item };
}

/**
 * The listing the editor opens. A create or edit response puts the full
 * listing here (source "admin"), and that is kept for the session, since
 * nothing else can load it again.
 */
export function useOpportunityRecord(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.admin.opportunities.detail(id),
    queryFn: () => loadOpportunityRecord(queryClient, id),
    staleTime: (query) => (query.state.data?.source === "admin" ? Infinity : 30 * 1000),
    gcTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Keeps the full listing a create or edit returned, and refreshes the table. */
function storeSaved(queryClient: QueryClient, listing: AdminOpportunity) {
  const record: OpportunityRecord = { source: "admin", listing };
  queryClient.setQueryData<OpportunityRecord | null>(
    queryKeys.admin.opportunities.detail(listing.id),
    record,
  );
  return queryClient.invalidateQueries({ queryKey: queryKeys.admin.opportunities.lists });
}

export function useCreateOpportunity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOpportunityInput) => createAdminOpportunity(input),
    onSuccess: (listing) => storeSaved(queryClient, listing),
  });
}

export function useUpdateOpportunity(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateOpportunityInput) => updateAdminOpportunity(id, input),
    onSuccess: (listing) => storeSaved(queryClient, listing),
  });
}

/** Verify, withdraw, reinstate or mark checked. Mutate with the listing and the change. */
export function useOpportunityStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: OpportunityStatusInput }) =>
      updateAdminOpportunityStatus(id, input),
    onSuccess: (result, { id }) => {
      const key = queryKeys.admin.opportunities.detail(id);
      const record = queryClient.getQueryData<OpportunityRecord | null>(key);
      if (record?.source === "admin") {
        queryClient.setQueryData<OpportunityRecord>(key, {
          source: "admin",
          listing: {
            ...record.listing,
            verification: result.verification ?? record.listing.verification,
            verifiedAt: result.verifiedAt ?? record.listing.verifiedAt,
            lastCheckedAt: result.lastCheckedAt ?? record.listing.lastCheckedAt,
          },
        });
      } else if (record) {
        // A verified listing now has a public page to load from, and a withdrawn one doesn't.
        void queryClient.invalidateQueries({ queryKey: key });
      }
      return queryClient.invalidateQueries({ queryKey: queryKeys.admin.opportunities.lists });
    },
  });
}
