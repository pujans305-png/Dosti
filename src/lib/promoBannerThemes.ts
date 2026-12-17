import type {
  PromoBannerAction,
  PromoBannerCategory,
  PromoBannerPlacement,
  PromoBannerTheme,
} from '../types/yari';

export interface PromoBannerThemeSpec {
  key: PromoBannerTheme;
  label: string;
  heroGradient: string;
  stripBg: string;
  stripBorder: string;
  badgeClass: string;
  ctaClass: string;
}

export const PROMO_BANNER_THEMES: Record<PromoBannerTheme, PromoBannerThemeSpec> = {
  gold: {
    key: 'gold',
    label: 'Imperial Gold',
    heroGradient: 'from-[#422006] via-[#78350F] to-[#1A102B]',
    stripBg: 'from-[#3B1D06] via-[#5C2B0E] to-[#1E102C]',
    stripBorder: 'border-[#FDE047]/60',
    badgeClass: 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0D02]',
    ctaClass: 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0D02]',
  },
  royal: {
    key: 'royal',
    label: 'Royal Violet',
    heroGradient: 'from-[#2E1065] via-[#581C87] to-[#17112B]',
    stripBg: 'from-[#280D59] via-[#4C1D95] to-[#1A0F2E]',
    stripBorder: 'border-[#C084FC]/60',
    badgeClass: 'bg-gradient-to-r from-[#E9D5FF] to-[#A855F7] text-[#170926]',
    ctaClass: 'bg-gradient-to-r from-[#F3D27A] to-[#D4AF37] text-[#0B0812]',
  },
  emerald: {
    key: 'emerald',
    label: 'Emerald Coin',
    heroGradient: 'from-[#064E3B] via-[#065F46] to-[#0F172A]',
    stripBg: 'from-[#053B2E] via-[#065F46] to-[#0D1A2B]',
    stripBorder: 'border-[#34D399]/60',
    badgeClass: 'bg-gradient-to-r from-[#6EE7B7] to-[#10B981] text-[#04231A]',
    ctaClass: 'bg-gradient-to-r from-[#6EE7B7] to-[#10B981] text-[#04231A]',
  },
  crimson: {
    key: 'crimson',
    label: 'Crimson Fire',
    heroGradient: 'from-[#7F1D1D] via-[#9F1239] to-[#1C0D26]',
    stripBg: 'from-[#5B101E] via-[#881337] to-[#230E29]',
    stripBorder: 'border-[#FB7185]/65',
    badgeClass: 'bg-gradient-to-r from-[#FEF08A] to-[#FB7185] text-[#1F070E]',
    ctaClass: 'bg-gradient-to-r from-[#FDE047] to-[#FB923C] text-[#1A0D02]',
  },
  cyan: {
    key: 'cyan',
    label: 'Diamond Cyan',
    heroGradient: 'from-[#0C4A6E] via-[#155E75] to-[#111827]',
    stripBg: 'from-[#083344] via-[#164E63] to-[#0F172A]',
    stripBorder: 'border-[#38BDF8]/60',
    badgeClass: 'bg-gradient-to-r from-[#BAE6FD] to-[#38BDF8] text-[#062030]',
    ctaClass: 'bg-gradient-to-r from-[#7DD3FC] to-[#38BDF8] text-[#062030]',
  },
  rose: {
    key: 'rose',
    label: 'Velvet Rose',
    heroGradient: 'from-[#500724] via-[#831843] to-[#1A102E]',
    stripBg: 'from-[#4A0823] via-[#701A75] to-[#1C0E2B]',
    stripBorder: 'border-[#F472B6]/60',
    badgeClass: 'bg-gradient-to-r from-[#FBCFE8] to-[#F472B6] text-[#280515]',
    ctaClass: 'bg-gradient-to-r from-[#FDE68A] to-[#F472B6] text-[#1F0612]',
  },
};

export const PROMO_BANNER_CATEGORIES: {
  key: PromoBannerCategory;
  label: string;
  emblem: string;
}[] = [
  { key: 'bd_hiring', label: 'BD Hiring', emblem: '💼' },
  { key: 'coin_seller_hiring', label: 'Coin Seller Hiring', emblem: '🪙' },
  { key: 'agency_hiring', label: 'Agency / Host Hiring', emblem: '👑' },
  { key: 'event', label: 'Official Event', emblem: '🎉' },
  { key: 'offer', label: 'Special Offer', emblem: '🔥' },
];

export interface HiringBannerTemplate {
  key: string;
  label: string;
  emblem: string;
  category: PromoBannerCategory;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  themeKey: PromoBannerTheme;
  placement: PromoBannerPlacement;
  actionType: PromoBannerAction;
  contactDetails: string;
}

export const HIRING_BANNER_TEMPLATES: HiringBannerTemplate[] = [
  {
    key: 'bd_hiring',
    label: 'BD Hiring Patti',
    emblem: '💼',
    category: 'bd_hiring',
    badge: 'BD HIRING',
    title: 'Official BD Hiring Open!',
    subtitle: 'Join DOSTI as Official BD — Fixed Monthly Salary + Agency Bonus & Admin Support',
    ctaLabel: 'Apply BD',
    themeKey: 'royal',
    placement: 'both',
    actionType: 'contact_modal',
    contactDetails:
      'Official DOSTI BD Hiring is now OPEN!\n• Recruit active Agencies & Voice Hosts\n• Weekly/Monthly Salary + Target Commission\n• Official BD Badge & Dedicated Admin Panel Support\nContact Admin directly via WhatsApp or DOSTI ID below to apply.',
  },
  {
    key: 'coin_seller_hiring',
    label: 'Coin Seller Hiring Patti',
    emblem: '🪙',
    category: 'coin_seller_hiring',
    badge: 'COIN SELLER HIRING',
    title: 'Official Coin Seller Hiring!',
    subtitle: 'Become Verified DOSTI Coin Seller — Best Wholesale Rate (₹100 = 10M+) & Official Tag',
    ctaLabel: 'Apply Seller',
    themeKey: 'gold',
    placement: 'both',
    actionType: 'contact_modal',
    contactDetails:
      'Verified DOSTI Official Coin Seller positions are OPEN!\n• Official Coin Seller Tag & Wallet Listing\n• Best Wholesale Coin Margin & Instant Stock Top-Up\n• Direct 24x7 Admin Support\nMessage Admin on WhatsApp or DOSTI ID below to activate your Seller ID.',
  },
  {
    key: 'agency_hiring',
    label: 'Agency & Host Hiring',
    emblem: '👑',
    category: 'agency_hiring',
    badge: 'AGENCY HIRING',
    title: 'Agency & Host Hiring Live!',
    subtitle: 'Register your Voice Room Agency — Weekly Host Payouts, VIP Frames & Room Support',
    ctaLabel: 'Register Now',
    themeKey: 'emerald',
    placement: 'both',
    actionType: 'contact_modal',
    contactDetails:
      'DOSTI Official Agency & Voice Host Hiring!\n• Bring 5+ active voice hosts and get Official Agency Approval\n• High Diamond Commission + Monthly Bonus Rewards\n• Free Promotional Room Banners\nContact Official Admin below to register your Agency today.',
  },
  {
    key: 'mega_offer',
    label: 'Recharge / Event Patti',
    emblem: '🔥',
    category: 'offer',
    badge: 'MEGA OFFER',
    title: '₹100 = 10M Coins · ₹800 = Auto SVIP 1!',
    subtitle: 'Instant Official Coin Seller Top-Up · 80M Coins automatically unlocks SVIP 1',
    ctaLabel: 'Top Up Now',
    themeKey: 'crimson',
    placement: 'both',
    actionType: 'wallet',
    contactDetails:
      'Contact any Verified Official Coin Seller in the DOSTI Wallet to grab ₹100 = 10,000,000 Coins. Recharge ₹800 (80M Coins) to unlock SVIP 1 automatically!',
  },
];

export function getBannerTheme(key?: PromoBannerTheme | null): PromoBannerThemeSpec {
  if (key && key in PROMO_BANNER_THEMES) {
    return PROMO_BANNER_THEMES[key];
  }
  return PROMO_BANNER_THEMES.gold;
}
