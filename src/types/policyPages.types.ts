// Policy pages (shipping, exchange, refund, privacy, terms) edited in admin → Website → Policy pages.
// Matches the backend's modules/Storefront/policyPages.*.
export type PolicyLang = 'en' | 'bn';

export type PolicyContent = {
  title: string;
  seoTitle: string;
  seoDescription: string;
  badge: string;
  /** YYYY-MM-DD or empty */
  lastUpdated: string;
  body: string;
};

export type PolicyVersion = PolicyContent & { savedAt: string; savedById: string | null; savedByName: string };

export type PolicyPageSummary = {
  slug: string;
  title: string;
  en: { savedAt: string; savedByName: string; title: string } | null;
  bn: { savedAt: string; savedByName: string; title: string } | null;
};

export type PolicyPageAdmin = {
  slug: string;
  en: PolicyVersion | null;
  bn: PolicyVersion | null;
  history: { en: PolicyVersion[]; bn: PolicyVersion[] };
  builtIn: PolicyContent;
  factPlaces: string[];
  warnings: { en: string[]; bn: string[] };
  saved?: boolean;
};

export type SavePolicyArgs = { slug: string; lang: PolicyLang; content?: PolicyContent; remove?: boolean; baseSavedAt: string };
export type RestorePolicyArgs = { slug: string; lang: PolicyLang; savedAt: string; baseSavedAt: string };
