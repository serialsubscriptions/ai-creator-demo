/**
 * Domain entity types matching the database schema.
 * These represent the exact shape of Brand and TargetAudience as stored in the database.
 */

export type Brand = {
  id: number;
  name: string;
  description?: string | null;
};

export type TargetAudience = {
  id: number;
  brandId: number;
  name: string;
  description?: string | null;
};

/**
 * View types for UI convenience.
 * These allow `id` to be `string | number` for cases where IDs might come from
 * different sources (e.g., API responses, temporary IDs, etc.)
 */
export type BrandView = Omit<Brand, "id"> & { id: string | number };

export type TargetAudienceView = Omit<TargetAudience, "id" | "brandId"> & {
  id: string | number;
  brandId?: string | number;
};

