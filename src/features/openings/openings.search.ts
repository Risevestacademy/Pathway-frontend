import { z } from "zod/mini";
import { OPENING_TYPES } from "./openings.utils";

// Invalid values are dropped rather than failing the route, so hand-edited links still open.
export const openingsSearchSchema = z.object({
  q: z.catch(z.optional(z.string()), undefined),
  type: z.catch(z.optional(z.enum(OPENING_TYPES)), undefined),
  /** A career id, sent to the API as `careerId`. */
  career: z.catch(z.optional(z.string()), undefined),
  page: z.catch(z.optional(z.int().check(z.gte(1))), undefined),
});

export type OpeningsSearch = z.infer<typeof openingsSearchSchema>;
