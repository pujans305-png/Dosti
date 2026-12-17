import type { Timestamp } from 'firebase/firestore';

export type GenderOption = 'unspecified' | 'male' | 'female' | 'other';
export type GlobalRole = 'user' | 'moderator' | 'admin';
export type RoomCategory =
  | 'Chat'
  | 'Music'
  | 'Gaming'
  | 'Dating'
  | 'Poetry'
  | 'Language'
  | 'VIP Lounge';
export type RoomBackgroundKey = 'royal' | 'midnight' | 'velvet' | 'obsidian';
export type RoomStatus = 'active' | 'closed' | 'suspended';
export type RoomRole = 'host' | 'co_host' | 'admin' | 'moderator' | 'listener';
export type GiftIconKey =
  | 'rose'
  | 'crown'
  | 'diamond'
  | 'microphone'
  | 'fireworks'
  | 'royal_car'
  | 'phoenix'
  | 'castle';
export type GiftAnimationStyle = 'burst' | 'float' | 'spotlight' | 'royal';

export type AvatarFrameKey = string;

export type EntryEffectKey = string;

export type StoreItemCategory = 'frame' | 'entry' | 'theme' | 'medal';
export type StoreRarity = 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export type FrameEffectType =
  | 'spin_halo'
  | 'pulse_glow'
  | 'rainbow_shimmer'
  | 'sparkle_orbit'
  | 'float_breath'
  | 'none';

export type MedalDesignType =
  | 'official_shield'
  | 'laurel_gem'
  | 'royal_crown'
  | 'cp_heart'
  | 'angel_wings'
  | 'star_crest'
  | 'custom_image';

export type MedalPositionPreset =
  | 'beside_avatar'
  | 'bottom_right'
  | 'bottom_left'
  | 'top_left'
  | 'top_right'
  | 'showcase_only';

export interface AvatarCropConfig {
  zoom: number;
  offsetX: number;
  offsetY: number;
  sizePct: number;
}

export interface FrameCustomConfig {
  frameScale?: number;
  offsetX?: number;
  offsetY?: number;
  innerPhotoScale?: number;
  rotationDeg?: number;
  effect?: FrameEffectType;
  glowIntensity?: number;
  accentHex?: string;
  secondaryHex?: string;
  customImageUrl?: string;
}

export interface MedalCustomConfig {
  id?: string;
  name: string;
  design: MedalDesignType;
  imageUrl?: string;
  accentHex: string;
  secondaryHex: string;
  wordmark?: string;
  sizeScale: number;
  position: MedalPositionPreset;
  offsetX: number;
  offsetY: number;
  effect?: FrameEffectType;
}

export type EntryArtType =
  | 'chariot'
  | 'dragon'
  | 'supercar'
  | 'pegasus'
  | 'yacht'
  | 'wolf'
  | 'jet'
  | 'palace'
  | 'bull_racer'
  | 'bull_buddies'
  | 'hell_rider'
  | 'panda_racer'
  | 'star_fighter'
  | 'tuk_tuk'
  | 'blue_sports_car'
  | 'sports_car'
  | 'motorcycle'
  | 'lightning_blade'
  | 'elephant_jet'
  | 'sweet_corgi'
  | 'duck_float'
  | 'svip_leopard'
  | 'svip_bear'
  | 'svip_lion'
  | 'svip_gorilla'
  | 'svip_elephant'
  | 'svip_fire_dragon'
  | 'svip_sovereign_knight'
  | 'vip_plus_steed';

export type PrivateFrameRoleTag = string;

export interface PrivateRoleTagConfig {
  id: string;
  label: string;
  accentHex: string;
  secondaryHex: string;
  isActive: boolean;
  sortOrder: number;
}

export interface PrivateRoleTagsConfig {
  id: 'private_role_tags';
  tags: PrivateRoleTagConfig[];
  updatedAt: Timestamp | null;
}

export interface StoreCatalogDoc {
  id: string;
  itemType: StoreItemCategory;
  name: string;
  subtitle: string;
  arrivalPhrase: string;
  rarity: StoreRarity;
  price7d: number;
  price30d: number;
  pricePerm: number;
  accentHex: string;
  secondaryHex: string;
  artType: EntryArtType;
  customImageUrl: string;
  isActive: boolean;
  sortOrder: number;
  isPrivate?: boolean;
  exclusiveRole?: string;
  frameConfig?: FrameCustomConfig;
  medalConfig?: MedalCustomConfig;
  updatedAt: Timestamp | null;
}

export interface PrivateFrameGrant {
  id: string;
  frameId: string;
  frameName: string;
  roleTag: string;
  recipientUid: string;
  recipientYariId: string;
  recipientName: string;
  recipientAvatar: string;
  grantedByUid: string;
  grantedByName: string;
  durationDays: number; // 0 = Permanent
  expiresAtMs: number; // 0 = Permanent
  note: string;
  status: 'active' | 'revoked';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RocketContributor {
  uid: string;
  displayName: string;
  avatarUrl: string;
  coins: number;
}

export interface RocketEvent {
  id: string;
  roomId: string;
  roomTitle: string;
  roomNumber: string;
  rocketLevel: 1 | 2 | 3 | 4 | 5;
  fuelCoins: number;
  targetCoins: number;
  status: 'charging' | 'launched';
  launchCount: number;
  currentLaunchId: string;
  lootPoolTotal: number;
  lootPoolRemaining: number;
  lootClaimsCount: number;
  lastLauncherName: string;
  lastLauncherAvatar: string;
  lastTxId: string;
  launchedAtMs: number;
  endsAtMs: number;
  contributors?: RocketContributor[];
  updatedAt: Timestamp | null;
}

export interface RocketClaim {
  id: string;
  roomId: string;
  launchId: string;
  uid: string;
  userName: string;
  userAvatar: string;
  rewardCoins: number;
  rankPosition?: number;
  rewardExp?: number;
  txId: string;
  claimedAt: Timestamp | null;
}

export interface PublicProfile {
  uid: string;
  yariId: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  gender: GenderOption;
  country: string;
  level: number;
  xp: number;
  vipTier: number;
  vipExpiresAtMs: number;
  monthlyRechargePoints?: number;
  monthlyRechargeMonth?: string;
  coinsSentTotal: number;
  coinsReceivedTotal: number;
  isOnline: boolean;
  lastSeenAt: Timestamp | null;
  currentRoomId: string;
  isBanned: boolean;
  globalRole: GlobalRole;
  lastTxId: string;
  avatarFrame?: AvatarFrameKey;
  entryEffect?: EntryEffectKey;
  equippedTheme?: string;
  familyId?: string;
  familyName?: string;
  familyLevel?: number;
  medals?: string[];
  wornMedals?: string[];
  avatarCrop?: AvatarCropConfig;
  frameCustom?: FrameCustomConfig;
  medalCustom?: MedalCustomConfig;
  customMedals?: MedalCustomConfig[];
  customTitle?: string;
  cpPartnerName?: string;
  coverPhotoUrl?: string;
  birthday?: string;
  galleryPhotos?: string[];
  gameCoinsTotal?: number;
  greedyCoinsTotal?: number;
  lucky777CoinsTotal?: number;
  fruitCoinsTotal?: number;
  loginStreakDays?: number;
  lastCheckInDate?: string;
  invitedByUid?: string;
  invitedByYariId?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GiftWallEntry {
  id: string;
  recipientUid: string;
  giftId: string;
  giftName: string;
  iconKey: string;
  count: number;
  updatedAt: Timestamp | null;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phoneNumber: string;
  coinBalance: number;
  diamondBalance: number;
  notificationsEnabled: boolean;
  lastTxId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type RoomSuperWinnerPolicy = 'owner' | 'all_admins' | 'selected_admins';
export type RoomChatPolicy = 'anyone' | 'owner_admin';
export type RoomMicPolicy = 'anyone' | 'invite_only';
export type RoomThemePreset =
  | 'royal'
  | 'midnight'
  | 'velvet'
  | 'obsidian'
  | 'lv5_cp'
  | 'lv6_friend'
  | 'lv45_theme'
  | 'family_gold'
  | 'purple_landscape'
  | 'custom';
export type RoomMicSkin =
  | 'classic_gold'
  | 'royal_diamond'
  | 'neon_cyber'
  | 'crimson_flame'
  | 'emerald_aura';
export type RoomListBorder =
  | 'default'
  | 'imperial_gold'
  | 'neon_violet'
  | 'ruby_crown'
  | 'jade_dragon';

export interface VoiceRoom {
  id: string;
  roomNumber: string;
  title: string;
  announcement: string;
  category: RoomCategory;
  backgroundKey: RoomBackgroundKey;
  roomAvatar?: string;
  customThemeUrl?: string;
  themePreset?: RoomThemePreset;
  micSkin?: RoomMicSkin;
  listBorder?: RoomListBorder;
  superWinnerPolicy?: RoomSuperWinnerPolicy;
  chatPolicy?: RoomChatPolicy;
  micPolicy?: RoomMicPolicy;
  superMicEnabled?: boolean;
  isPrivate: boolean;
  passwordHash: string;
  maxSeats: number;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  activeCount: number;
  status: RoomStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RoomSeat {
  seatIndex: number;
  occupantUid: string;
  occupantName: string;
  occupantAvatar: string;
  occupantVipTier: number;
  isMuted: boolean;
  isMutedByMod: boolean;
  isLocked: boolean;
  invitedUid: string;
  updatedAt: Timestamp | null;
}

export type RoomKickDuration = '24h' | '7d' | 'permanent';

export interface RoomMember {
  uid: string;
  displayName: string;
  avatarUrl: string;
  vipTier: number;
  role: RoomRole;
  isBanned: boolean;
  isMutedInChat: boolean;
  bannedUntilMs?: number; // 0 or omitted = permanent when isBanned is true; epoch ms for 24h / 7d bans
  banReason?: string;
  bannedByName?: string;
  lastKickedAtMs?: number;
  joinedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RoomMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderVipTier: number;
  type: 'text' | 'system' | 'gift';
  text: string;
  giftId: string;
  giftName: string;
  giftCoins: number;
  recipientName: string;
  createdAt: Timestamp | null;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toName: string;
  toAvatar: string;
  participants: [string, string];
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DirectThread {
  id: string;
  participants: [string, string];
  userAId: string;
  userAName: string;
  userAAvatar: string;
  userBId: string;
  userBName: string;
  userBAvatar: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  text: string;
  createdAt: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  senderUid: string;
  senderName: string;
  type:
    | 'friend_request'
    | 'friend_accepted'
    | 'gift_received'
    | 'seat_invite'
    | 'dm_message'
    | 'system'
    | 'admin_notice';
  title: string;
  body: string;
  targetId: string;
  isRead: boolean;
  createdAt: Timestamp | null;
}

export type GiftCategoryKey =
  | 'Gifts'
  | 'Customized'
  | 'Lucky'
  | 'Friend'
  | 'CP'
  | 'SVIP'
  | 'Country';

export interface GiftCatalogItem {
  id: string;
  name: string;
  costCoins: number;
  iconKey: GiftIconKey;
  animationStyle: GiftAnimationStyle;
  isActive: boolean;
  sortOrder: number;
  category?: GiftCategoryKey;
  imageUrl?: string;
  videoUrl?: string;
  durationSec?: number;
  emblem?: string;
  tag?: string;
  accentFrom?: string;
  accentTo?: string;
  customerNote?: string;
  updatedAt: Timestamp | null;
}

export interface CoinTransaction {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientName: string;
  type:
    | 'gift'
    | 'coin_gift'
    | 'game_bet'
    | 'game_win'
    | 'vip_upgrade'
    | 'seller_transfer'
    | 'admin_credit'
    | 'admin_debit'
    | 'level_reward'
    | 'store_purchase'
    | 'rocket_loot'
    | 'referral_reward'
    | 'diamond_exchange'
    | 'online_recharge'
    | 'daily_reward';
  amount: number;
  description: string;
  roomId: string;
  giftId: string;
  createdAt: Timestamp | null;
}

export interface DailyRewardClaim {
  id: string;
  uid: string;
  dateKey: string;
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  normalCoins: number;
  vipBonusCoins: number;
  totalCoins: number;
  vipTierAtClaim: number;
  rewardItemSummary: string;
  txId: string;
  createdAt: Timestamp | null;
}

export type PaymentGatewayAppKey = 'phonepe' | 'paytm' | 'gpay' | 'upi';
export type PaymentGatewayMode = 'upi_intent' | 'razorpay_server';
export type PaymentOrderChannel = 'phonepe' | 'paytm' | 'gpay' | 'upi' | 'razorpay';
export type PaymentOrderStatus = 'pending' | 'submitted' | 'completed' | 'rejected';

export interface PaymentGatewaySettings {
  id: 'payment_gateway';
  enabled: boolean;
  mode: PaymentGatewayMode;
  merchantUpiId: string;
  merchantName: string;
  supportEmail: string;
  customQrImageUrl: string;
  useCustomQr: boolean;
  qrNote: string;
  enablePhonePe: boolean;
  enablePaytm: boolean;
  enableGpay: boolean;
  enableOtherUpi: boolean;
  onlineBonusPercent: number;
  diamondExchangeEnabled: boolean;
  diamondToCoinPercent: number; // e.g., 33 => 10,000 Diamonds -> 3,300 Coins
  updatedAt: Timestamp | null;
}

export interface PaymentOrder {
  id: string;
  orderCode: string;
  uid: string;
  yariId: string;
  userName: string;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  channel: PaymentOrderChannel;
  merchantUpiId: string;
  utr: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  status: PaymentOrderStatus;
  txId: string;
  note: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LevelRewardClaim {
  id: string;
  uid: string;
  level: number;
  rewardCoins: number;
  txId: string;
  claimedAt: Timestamp | null;
}

export interface StoreInventoryItem {
  id: string;
  uid: string;
  itemType: StoreItemCategory;
  itemId: string;
  itemName: string;
  expiresAtMs: number; // 0 means Permanent
  lastTxId: string;
  purchasedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CoinSeller {
  uid: string;
  sellerCode: string;
  badgeLabel: string;
  displayName: string;
  avatarUrl: string;
  country: string;
  whatsappNumber: string;
  isActive: boolean;
  ordersCompleted: number;
  totalCoinsTransferred: number;
  grantedBy: string;
  lastTxId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ModerationReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetType: 'user' | 'room';
  targetId: string;
  targetName: string;
  reason: 'harassment' | 'spam' | 'inappropriate_audio' | 'scam' | 'other';
  details: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  resolutionNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AppConfig {
  id: string;
  vipTierPrices: number[];
  coinPolicyNotice: string;
  maintenanceMode: boolean;
  updatedAt: Timestamp | null;
}

export interface SiteCustomization {
  id: 'site_customization';
  homeBannerEnabled: boolean;
  homeBannerTitle: string;
  homeBannerSubtitle: string;
  homeBannerImageUrl: string;
  announcementText: string;
  profileEventEnabled: boolean;
  profileEventLabel: string;
  profileEventTarget: 'wallet' | 'svip' | 'rankings' | 'home';
  updatedAt: Timestamp | null;
}

export interface RocketSettings {
  id: 'rocket_settings';
  enabled: boolean;
  activeDurationSec: number;
  lv1Name: string;
  lv1Target: number;
  lv1LootPool: number;
  lv1MinClaim: number;
  lv1MaxClaim: number;
  lv2Name: string;
  lv2Target: number;
  lv2LootPool: number;
  lv2MinClaim: number;
  lv2MaxClaim: number;
  lv3Name: string;
  lv3Target: number;
  lv3LootPool: number;
  lv3MinClaim: number;
  lv3MaxClaim: number;
  lv4Name: string;
  lv4Target: number;
  lv4LootPool: number;
  lv4MinClaim: number;
  lv4MaxClaim: number;
  lv5Name: string;
  lv5Target: number;
  lv5LootPool: number;
  lv5MinClaim: number;
  lv5MaxClaim: number;
  updatedAt: Timestamp | null;
}

export interface CoinRateSettings {
  id: 'coin_rates';
  currencySymbol: string;
  basePriceInr: number;
  coinsPerBase: number;
  sellerBonusPercent: number;
  rateHeadline: string;
  p1Inr: number;
  p1Coins: number;
  p1SellerCoins: number;
  p1Tag: string;
  p2Inr: number;
  p2Coins: number;
  p2SellerCoins: number;
  p2Tag: string;
  p3Inr: number;
  p3Coins: number;
  p3SellerCoins: number;
  p3Tag: string;
  p4Inr: number;
  p4Coins: number;
  p4SellerCoins: number;
  p4Tag: string;
  p5Inr: number;
  p5Coins: number;
  p5SellerCoins: number;
  p5Tag: string;
  updatedAt: Timestamp | null;
}

export interface SvipSettings {
  id: 'svip_settings';
  vipPlusThreshold: number;
  svip1Threshold: number;
  svip2Threshold: number;
  svip3Threshold: number;
  svip4Threshold: number;
  svip5Threshold: number;
  svip6Threshold: number;
  svip7Threshold: number;
  svip8Threshold: number;
  svip9Threshold: number;
  validityDays: number;
  autoUnlockOnRecharge: boolean;
  autoGrantBagItems: boolean;
  autoEquipOnUnlock: boolean;
  updatedAt: Timestamp | null;
}

export type PromoBannerCategory =
  | 'bd_hiring'
  | 'coin_seller_hiring'
  | 'agency_hiring'
  | 'event'
  | 'offer';

export type PromoBannerTheme = 'gold' | 'royal' | 'emerald' | 'crimson' | 'cyan' | 'rose';

export type PromoBannerPlacement = 'both' | 'carousel' | 'top_strip';

export type PromoBannerAction = 'contact_modal' | 'wallet' | 'svip' | 'rankings' | 'room';

export interface PromoBanner {
  id: string;
  category: PromoBannerCategory;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  themeKey: PromoBannerTheme;
  placement: PromoBannerPlacement;
  actionType: PromoBannerAction;
  contactWhatsapp: string;
  contactYariId: string;
  contactDetails: string;
  targetRoomNumber: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserFollow {
  id: string;
  followerUid: string;
  followerName: string;
  followerAvatar: string;
  followerYariId: string;
  followingUid: string;
  followingName: string;
  followingAvatar: string;
  followingYariId: string;
  createdAt: Timestamp | null;
}

export interface ProfileVisit {
  id: string;
  targetUid: string;
  visitorUid: string;
  visitorName: string;
  visitorAvatar: string;
  visitorYariId: string;
  visitorVipTier: number;
  visitCount: number;
  visitedAt: Timestamp | null;
}

export interface LuckyBagDrop {
  id: string;
  roomId: string;
  roomTitle: string;
  roomNumber: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  totalCoins: number;
  totalUsers: number;
  remainingUsers: number;
  bannerDurationSec: number;
  createdAtMs: number;
  bannerEndsAtMs: number;
  expiresAtMs: number;
  claimedUids: string[];
  createdAt: Timestamp | null;
}

export interface GlobalGiftBanner {
  id: string;
  roomId: string;
  roomTitle: string;
  roomNumber: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  senderVipTier: number;
  recipientUid: string;
  recipientName: string;
  giftId: string;
  giftName: string;
  giftIconKey: string;
  giftImageUrl: string;
  quantity: number;
  totalCoins: number;
  bannerDurationSec: number;
  createdAtMs: number;
  endsAtMs: number;
  lastTxId: string;
  createdAt: Timestamp | null;
}

export interface IntegrationStatusResponse {
  firebaseProjectId: string | null;
  firebaseGoogleAuth: boolean;
  firebaseFirestore: boolean;
  firebasePhoneOtp: {
    clientImplemented: boolean;
    requiresConsoleEnable: boolean;
    note: string;
  };
  webrtcVoiceMesh: {
    ready: boolean;
    transport: string;
  };
  agoraRtc: {
    configured: boolean;
    missingSecrets: string[];
  };
  tencentTrtc: {
    configured: boolean;
    missingSecrets: string[];
  };
  webPushFcm: {
    configured: boolean;
    missingSecrets: string[];
  };
}

export type CpBondType = 'cp' | 'friend';
export type CpBondStatus = 'pending' | 'active' | 'ended';

export interface CpBond {
  id: string;
  bondType: CpBondType;
  requesterUid: string;
  requesterName: string;
  requesterAvatar: string;
  requesterYariId: string;
  recipientUid: string;
  recipientName: string;
  recipientAvatar: string;
  recipientYariId: string;
  members: string[];
  status: CpBondStatus;
  intimacyExp: number;
  level: number;
  ringId: string;
  unlockedRings: string[];
  lastTxId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type FamilyJoinMode = 'free' | 'review';
export type FamilyMemberRole = 'leader' | 'co_leader' | 'member';

export interface FamilyGroup {
  id: string;
  familyCode: string;
  name: string;
  announcement: string;
  coverUrl: string;
  country: string;
  leaderUid: string;
  leaderName: string;
  leaderAvatar: string;
  joinMode: FamilyJoinMode;
  minJoinLevel: number;
  level: number;
  memberCount: number;
  maxMembers: number;
  activePoints: number;
  status: 'active' | 'disbanded';
  lastTxId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FamilyMember {
  uid: string;
  familyId: string;
  displayName: string;
  avatarUrl: string;
  yariId: string;
  level: number;
  vipTier: number;
  role: FamilyMemberRole;
  joinedAt: Timestamp | null;
}

export interface FamilyApplication {
  id: string;
  familyId: string;
  familyName: string;
  leaderUid: string;
  applicantUid: string;
  applicantName: string;
  applicantAvatar: string;
  applicantYariId: string;
  applicantLevel: number;
  applicantVipTier: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ReferralRecord {
  id: string;
  inviterUid: string;
  inviterYariId: string;
  inviterName: string;
  inviteeUid: string;
  inviteeYariId: string;
  inviteeName: string;
  inviteeAvatar: string;
  day3Login: boolean;
  inviteeRechargeCoins: number;
  inviteeGiftsSent: number;
  coinsRewardedTotal: number;
  coinsClaimed: number;
  cashRewardUsdCents: number;
  cashClaimedUsdCents: number;
  expiresAtMs: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MainTab = 'home' | 'friends' | 'messages' | 'profile';
export type SubView =
  | 'none'
  | 'wallet'
  | 'svip'
  | 'level'
  | 'store'
  | 'cp'
  | 'family'
  | 'rankings'
  | 'medals'
  | 'invite_friends'
  | 'notifications'
  | 'admin'
  | 'integrations';
