// Storefront content edited on the "Home page content" screen (backend: modules/Storefront).

export type HeroSlide = {
  image: string;
  mobileImage?: string;
  /** Pixel size of the pictures as uploaded; the shop shapes the banner box from the first banner's. */
  imageWidth?: number;
  imageHeight?: number;
  mobileWidth?: number;
  mobileHeight?: number;
  alt: string;
  /** Empty = no button; the whole banner is the link. */
  buttonText: string;
  link: string;
  /** Words the shop writes over the picture (empty = the picture carries its own text, or none). */
  title?: string;
  titleBn?: string;
  text?: string;
  textBn?: string;
  buttonTextBn?: string;
  /** Colour of those words: light on a dark picture, dark on a light one. */
  textColor?: 'light' | 'dark';
};

export type HomeRow = {
  title: string;
  /** Written like a shop address: "category=oriental-attar", "notes=oud&maxPrice=500" */
  query: string;
  href: string;
  linkLabel: string;
  enabled: boolean;
};

/** What customers read when a product that shows its stock has run out. */
export type PreOrderSettings = { leadText: { en: string; bn: string }; leadDays: number };

export type StorefrontSettings = {
  notices: string[];
  hero: HeroSlide[];
  homeRows: HomeRow[];
  preOrder: PreOrderSettings;
};

export type StorefrontLimits = {
  notices: number;
  noticeLength: number;
  hero: number;
  homeRows: number;
  title: number;
  label: number;
  heroText: number;
  alt: number;
  query: number;
  leadText: number;
  leadDays: number;
};

/** Fragrance data check (backend: GET /discover/data-check) */
export type FragranceDataCheck = {
  totalProducts: number;
  productsToReview: number;
  missingCounts: Record<string, number>;
  unrecognisedValues: { field: string; value: string; count: number }[];
  products: { id: string; name: string; slug: string; missing: string[]; unrecognised: { field: string; value: string }[] }[];
};

export type StorefrontSettingsAdmin = {
  settings: StorefrontSettings;
  updatedAt: string | null;
  usingDefaults: boolean;
  defaults: StorefrontSettings;
  limits: StorefrontLimits;
};
