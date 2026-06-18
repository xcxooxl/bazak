export const CATEGORY_SYNONYMS: Record<string, string[]> = {
  phone: ["smartphones", "mobile-accessories"],
  phones: ["smartphones", "mobile-accessories"],
  smartphone: ["smartphones"],
  smartphones: ["smartphones"],
  mobile: ["mobile-accessories", "smartphones"],
  "mobile accessories": ["mobile-accessories"],
  skincare: ["skin-care"],
  "skin care": ["skin-care"],
  cosmetics: ["beauty", "skin-care"],
  makeup: ["beauty"],
  perfume: ["fragrances"],
  perfumes: ["fragrances"],
  fragrance: ["fragrances"],
  fragrances: ["fragrances"],
  laptop: ["laptops"],
  laptops: ["laptops"],
  groceries: ["groceries"],
  grocery: ["groceries"],
  watch: ["mens-watches", "womens-watches"],
  watches: ["mens-watches", "womens-watches"],
  "men watch": ["mens-watches"],
  "mens watch": ["mens-watches"],
  "women watch": ["womens-watches"],
  "womens watch": ["womens-watches"],
  shoes: ["mens-shoes", "womens-shoes"],
  shoe: ["mens-shoes", "womens-shoes"],
  bag: ["womens-bags"],
  bags: ["womens-bags"],
  purse: ["womens-bags"],
  jewellery: ["womens-jewellery"],
  jewelry: ["womens-jewellery"],
  sunglasses: ["sunglasses"],
  glasses: ["sunglasses"],
  furniture: ["furniture"],
  decor: ["home-decoration"],
  "home decor": ["home-decoration"],
  kitchen: ["kitchen-accessories"],
  motorcycle: ["motorcycle"],
  car: ["vehicle"],
  vehicle: ["vehicle"],
  tablet: ["tablets"],
  tablets: ["tablets"],
};

export const CATEGORY_SYNONYM_PROMPT = Object.entries(CATEGORY_SYNONYMS)
  .map(([term, slugs]) => `${term} -> ${slugs.join(" or ")}`)
  .join("; ");

export type CategoryRepair = {
  category?: string;
  corrections: string[];
};

const normalizeCategoryKey = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const categoryWords = (value: string) => normalizeCategoryKey(value).replace(/-/g, " ");

export function repairCategorySlug(
  rawCategory: string | undefined,
  validSlugs: string[],
): CategoryRepair {
  if (!rawCategory) return { corrections: [] };

  const valid = new Set(validSlugs);
  const normalized = normalizeCategoryKey(rawCategory);

  if (valid.has(rawCategory)) return { category: rawCategory, corrections: [] };
  if (valid.has(normalized)) {
    return {
      category: normalized,
      corrections: [`category "${rawCategory}" normalized to "${normalized}"`],
    };
  }

  const synonymCandidates =
    CATEGORY_SYNONYMS[rawCategory.trim().toLowerCase()] ??
    CATEGORY_SYNONYMS[categoryWords(rawCategory)] ??
    CATEGORY_SYNONYMS[normalized];

  const synonym = synonymCandidates?.find((slug) => valid.has(slug));
  if (synonym) {
    return {
      category: synonym,
      corrections: [`category "${rawCategory}" repaired to "${synonym}"`],
    };
  }

  return {
    corrections: [`unknown category "${rawCategory}" dropped`],
  };
}
