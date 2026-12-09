/** Public deal card shape, shared by server queries and client grids. */
export type DealCardData = {
  id: string;
  slug: string;
  title: string;
  offerPrice: number;
  originalPrice: number; // moderator-verified original when available
  district: string;
  cover: string | null; // storage key
  tier: { percent: number; color: string };
  verifiedSeller: boolean;
};
export type DealPage = { items: DealCardData[]; nextCursor: string | null };
