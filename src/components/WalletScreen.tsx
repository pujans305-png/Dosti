import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Gem,
  Gift,
  Info,
  Loader2,
  MessageCircle,
  Pencil,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  adminAdjustUserCoins,
  adminSaveCoinRateSettings,
  adminSendCoinsByIdNumber,
  buildCoinRatePackages,
  buildDiamondExchangeTiers,
  createOnlinePaymentOrder,
  DEFAULT_COIN_RATE_SETTINGS,
  DEFAULT_PAYMENT_GATEWAY_SETTINGS,
  exchangeDiamondsToCoins,
  formatIndianCoinLabel,
  sellerTransferCoinsByYariId,
  submitUpiOrderUtr,
} from '../lib/firestoreService';
import {
  DEFAULT_SVIP_SETTINGS,
  formatCompactCoins,
  subscribeLiveSvipSettings,
} from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import type {
  CoinRateSettings,
  CoinSeller,
  CoinTransaction,
  PaymentGatewaySettings,
  PaymentOrder,
  PublicProfile,
  UserPrivate,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';

interface WalletScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  isAdmin: boolean;
  onBack: () => void;
  onOpenSvip: () => void;
  onStartDm: (peer: PublicProfile) => void;
  onOpenAdminSellers: () => void;
  onOpenAdminCoinRates?: () => void;
  onOpenAdminPaymentGateway?: () => void;
}

type WalletTab = 'coins' | 'diamonds';
type RechargeMethod = 'seller' | 'razorpay';
type RecordFilter = 'all' | 'seller' | 'online' | 'diamond' | 'gift' | 'vip' | 'admin';

function formatCountryFlag(country: string): string {
  const c = (country || '').trim().toLowerCase();
  if (c.includes('india')) return 'IN';
  if (c.includes('pakistan')) return 'PK';
  if (c.includes('bangladesh')) return 'BD';
  if (c.includes('nepal')) return 'NP';
  if (c.includes('uae') || c.includes('dubai') || c.includes('emirates')) return 'AE';
  if (c.includes('saudi')) return 'SA';
  if (c.includes('usa') || c.includes('united states')) return 'US';
  if (c.includes('uk') || c.includes('united kingdom')) return 'UK';
  return c.slice(0, 2).toUpperCase() || 'GL';
}

function formatTxTime(tx: CoinTransaction): string {
  if (!tx.createdAt || typeof tx.createdAt.toDate !== 'function') {
    return 'Just now';
  }
  return tx.createdAt.toDate().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function txTypeLabel(type: CoinTransaction['type'], isIncoming: boolean): string {
  switch (type) {
    case 'seller_transfer':
      return isIncoming ? 'Official Seller Top-Up' : 'Seller Coin Transfer';
    case 'online_recharge':
      return 'Online Gateway Recharge';
    case 'diamond_exchange':
      return 'Diamonds → Coins Exchange';
    case 'gift':
      return isIncoming ? 'Gift Diamonds' : 'Gift Sent';
    case 'coin_gift':
      return isIncoming ? 'Coin Gift (Diamonds)' : 'Sent Coins to User';
    case 'game_bet':
      return 'Mini-Game Play';
    case 'game_win':
      return 'Mini-Game Win';
    case 'vip_upgrade':
      return 'SVIP Upgrade';
    case 'admin_credit':
      return 'Admin Credit';
    case 'admin_debit':
      return 'Admin Adjustment';
    case 'level_reward':
      return 'EXP Level Coins Reward';
    case 'store_purchase':
      return 'Store Purchase';
    default:
      return 'Transaction';
  }
}

export function WalletScreen({
  profile,
  userPrivate,
  isAdmin,
  onBack,
  onOpenSvip,
  onStartDm,
  onOpenAdminSellers,
  onOpenAdminCoinRates,
  onOpenAdminPaymentGateway,
}: WalletScreenProps) {
  const [activeTab, setActiveTab] = useState<WalletTab>('coins');
  const [showRecord, setShowRecord] = useState(false);
  const [showDiamondExchange, setShowDiamondExchange] = useState(false);

  // Live Admin-managed Coin Rate, Payment Gateway & SVIP threshold settings
  const [coinRateSettings, setCoinRateSettings] = useState<Partial<CoinRateSettings> | null>(null);
  const [gatewaySettings, setGatewaySettings] = useState<Omit<PaymentGatewaySettings, 'id' | 'updatedAt'>>(
    DEFAULT_PAYMENT_GATEWAY_SETTINGS
  );
  const [svipSettings, setSvipSettings] = useState(DEFAULT_SVIP_SETTINGS);
  const [razorpayServerConfig, setRazorpayServerConfig] = useState<{
    razorpayConfigured: boolean;
    razorpayKeyId: string;
  }>({ razorpayConfigured: false, razorpayKeyId: '' });

  // Diamond -> Coin Exchange state
  const [selectedDiamondSpend, setSelectedDiamondSpend] = useState<number>(10_000);
  const [customDiamondInput, setCustomDiamondInput] = useState('');
  const [exchangeBusy, setExchangeBusy] = useState(false);

  // Online Recharge Gateway & Checkout state
  const [selectedMethod, setSelectedMethod] = useState<RechargeMethod>('seller');
  const [selectedPackId, setSelectedPackId] = useState<string>('pack_3');
  const [showPackDetails, setShowPackDetails] = useState(false);
  const [checkoutOrder, setCheckoutOrder] = useState<PaymentOrder | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [myPaymentOrders, setMyPaymentOrders] = useState<PaymentOrder[]>([]);

  // Official Sellers & Online presence
  const [sellers, setSellers] = useState<CoinSeller[]>([]);
  const [sellersLoading, setSellersLoading] = useState(true);
  const [ownSellerRecord, setOwnSellerRecord] = useState<CoinSeller | null>(null);
  const [sellerProfiles, setSellerProfiles] = useState<Record<string, PublicProfile>>({});
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [chatBusyUid, setChatBusyUid] = useState<string | null>(null);
  const [whatsappSeller, setWhatsappSeller] = useState<CoinSeller | null>(null);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  // Seller Desk transfer form (only active for admin-approved sellers)
  const [buyerYariId, setBuyerYariId] = useState('');
  const [transferAmount, setTransferAmount] = useState('10000000');
  const [transferTouched, setTransferTouched] = useState(false);
  const [transferNote, setTransferNote] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);

  // Admin quick coin credit (self & any user ID)
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminTargetId, setAdminTargetId] = useState(() => formatDisplayId(profile.yariId));
  const [adminSendAmount, setAdminSendAmount] = useState('80000000');
  const [adminSendNote, setAdminSendNote] = useState('');

  // Transaction Record state
  const [sentTxs, setSentTxs] = useState<CoinTransaction[]>([]);
  const [receivedTxs, setReceivedTxs] = useState<CoinTransaction[]>([]);
  const [recordFilter, setRecordFilter] = useState<RecordFilter>('all');
  const [recordSearch, setRecordSearch] = useState('');

  // Status banner
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => {
      setStatusMsg((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // Subscribe to live Admin-managed Coin Rate, Payment Gateway & SVIP settings
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'app_config', 'coin_rates'),
      (snap) => {
        if (snap.exists()) {
          setCoinRateSettings(snap.data() as CoinRateSettings);
        } else {
          setCoinRateSettings(null);
        }
      },
      () => setCoinRateSettings(null)
    );
    const unsubGateway = onSnapshot(
      doc(db, 'app_config', 'payment_gateway'),
      (snap) => {
        if (snap.exists()) {
          setGatewaySettings({
            ...DEFAULT_PAYMENT_GATEWAY_SETTINGS,
            ...(snap.data() as Partial<PaymentGatewaySettings>),
          });
        } else {
          setGatewaySettings(DEFAULT_PAYMENT_GATEWAY_SETTINGS);
        }
      },
      () => setGatewaySettings(DEFAULT_PAYMENT_GATEWAY_SETTINGS)
    );
    const unsubMyOrders = onSnapshot(
      query(collection(db, 'payment_orders'), where('uid', '==', profile.uid), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PaymentOrder)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setMyPaymentOrders(list);
      },
      () => setMyPaymentOrders([])
    );
    const unsubSvip = subscribeLiveSvipSettings(setSvipSettings);
    return () => {
      unsub();
      unsubGateway();
      unsubMyOrders();
      unsubSvip();
    };
  }, [profile.uid]);

  useEffect(() => {
    let cancelled = false;
    const fetchGatewayStatus = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const resp = await fetch('/api/payments/config', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok || cancelled) return;
        const body = (await resp.json()) as {
          razorpayConfigured?: boolean;
          razorpayKeyId?: string;
        };
        if (!cancelled) {
          setRazorpayServerConfig({
            razorpayConfigured: Boolean(body.razorpayConfigured),
            razorpayKeyId: body.razorpayKeyId || '',
          });
        }
      } catch {
        // Ignore transient status fetch failure
      }
    };
    void fetchGatewayStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const liveCoinRate = useMemo(
    () => ({ ...DEFAULT_COIN_RATE_SETTINGS, ...(coinRateSettings || {}) }),
    [coinRateSettings]
  );

  const livePackages = useMemo(
    () => buildCoinRatePackages(coinRateSettings),
    [coinRateSettings]
  );

  const showRazorpayOnline =
    gatewaySettings.enabled && razorpayServerConfig.razorpayConfigured;

  useEffect(() => {
    if (selectedMethod === 'razorpay' && !showRazorpayOnline) {
      setSelectedMethod('seller');
    }
  }, [selectedMethod, showRazorpayOnline]);

  const activePackage = useMemo(() => {
    return livePackages.find((p) => p.id === selectedPackId) || livePackages[0];
  }, [livePackages, selectedPackId]);

  const activePackBonusCoins = useMemo(() => {
    if (!activePackage) return 0;
    const pct = Math.max(0, Math.min(100, gatewaySettings.onlineBonusPercent || 0));
    return Math.floor((activePackage.coins * pct) / 100);
  }, [activePackage, gatewaySettings.onlineBonusPercent]);

  const activePackTotalCoins = (activePackage?.coins || 0) + activePackBonusCoins;

  const diamondTiers = useMemo(
    () => buildDiamondExchangeTiers(gatewaySettings.diamondToCoinPercent),
    [gatewaySettings.diamondToCoinPercent]
  );

  const quickTransferAmounts = useMemo(
    () =>
      livePackages.slice(0, 4).map((pack) => ({
        amount: pack.coins,
        label: pack.shortLabel,
      })),
    [livePackages]
  );

  useEffect(() => {
    if (!transferTouched && livePackages[0]?.coins) {
      setTransferAmount(String(livePackages[0].coins));
    }
  }, [livePackages, transferTouched]);

  // Subscribe to all active Official Sellers
  useEffect(() => {
    const q = query(collection(db, 'sellers'), where('isActive', '==', true), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CoinSeller)
          .sort((a, b) => (b.ordersCompleted || 0) - (a.ordersCompleted || 0));
        setSellers(list);
        setSellersLoading(false);
      },
      () => {
        setSellers([]);
        setSellersLoading(false);
      }
    );
    return unsub;
  }, []);

  // Subscribe to own Seller ID record (if Admin assigned one to this user)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'sellers', profile.uid),
      (snap) => {
        setOwnSellerRecord(snap.exists() ? (snap.data() as CoinSeller) : null);
      },
      () => setOwnSellerRecord(null)
    );
    return unsub;
  }, [profile.uid]);

  // Fetch live public profiles for active sellers so Online status & DM opening are real
  useEffect(() => {
    if (sellers.length === 0) {
      setSellerProfiles({});
      return;
    }
    let cancelled = false;
    const loadProfiles = async () => {
      const entries = await Promise.all(
        sellers.map(async (s) => {
          try {
            const snap = await getDoc(doc(db, 'public_profiles', s.uid));
            if (snap.exists()) {
              return [s.uid, snap.data() as PublicProfile] as const;
            }
          } catch {
            // Ignore transient read errors
          }
          return null;
        })
      );
      if (cancelled) return;
      const map: Record<string, PublicProfile> = {};
      for (const entry of entries) {
        if (entry) map[entry[0]] = entry[1];
      }
      setSellerProfiles(map);
    };
    void loadProfiles();
    return () => {
      cancelled = true;
    };
  }, [sellers]);

  // Subscribe to sent & received transactions for Record view
  useEffect(() => {
    const unsubSent = onSnapshot(
      query(collection(db, 'transactions'), where('senderUid', '==', profile.uid), limit(50)),
      (snap) => setSentTxs(snap.docs.map((d) => d.data() as CoinTransaction)),
      () => setSentTxs([])
    );

    const unsubReceived = onSnapshot(
      query(collection(db, 'transactions'), where('recipientUid', '==', profile.uid), limit(50)),
      (snap) => setReceivedTxs(snap.docs.map((d) => d.data() as CoinTransaction)),
      () => setReceivedTxs([])
    );

    return () => {
      unsubSent();
      unsubReceived();
    };
  }, [profile.uid]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>(['All', 'India']);
    for (const s of sellers) {
      if (s.country?.trim()) set.add(s.country.trim());
    }
    return Array.from(set);
  }, [sellers]);

  const filteredSellers = useMemo(() => {
    if (regionFilter === 'All') return sellers;
    const target = regionFilter.toLowerCase();
    return sellers.filter((s) => (s.country || 'India').toLowerCase() === target);
  }, [sellers, regionFilter]);

  const allTransactions = useMemo(() => {
    const map = new Map<string, CoinTransaction>();
    for (const t of [...sentTxs, ...receivedTxs]) {
      map.set(t.id, t);
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
    );
  }, [sentTxs, receivedTxs]);

  const filteredTransactions = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    return allTransactions.filter((tx) => {
      if (recordFilter === 'seller' && tx.type !== 'seller_transfer') return false;
      if (recordFilter === 'online' && tx.type !== 'online_recharge') return false;
      if (recordFilter === 'diamond' && tx.type !== 'diamond_exchange') return false;
      if (recordFilter === 'gift' && tx.type !== 'gift' && tx.type !== 'coin_gift') return false;
      if (recordFilter === 'vip' && tx.type !== 'vip_upgrade') return false;
      if (recordFilter === 'admin' && tx.type !== 'admin_credit' && tx.type !== 'admin_debit') {
        return false;
      }
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.senderName.toLowerCase().includes(q) ||
        tx.recipientName.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q)
      );
    });
  }, [allTransactions, recordFilter, recordSearch]);

  const handleChatWithSeller = async (seller: CoinSeller) => {
    if (seller.uid === profile.uid) return;
    setChatBusyUid(seller.uid);
    try {
      let peer = sellerProfiles[seller.uid];
      if (!peer) {
        const snap = await getDoc(doc(db, 'public_profiles', seller.uid));
        if (!snap.exists()) {
          throw new Error('Seller profile could not be loaded.');
        }
        peer = snap.data() as PublicProfile;
      }
      onStartDm(peer);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to open chat with seller.');
    } finally {
      setChatBusyUid(null);
    }
  };

  const handleSellerTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Math.floor(Number(transferAmount));
    if (!buyerYariId.trim()) {
      flash('err', 'Enter the buyer DOSTI ID.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      flash('err', 'Enter a valid coin amount.');
      return;
    }
    setTransferBusy(true);
    try {
      const res = await sellerTransferCoinsByYariId({
        sellerProfile: profile,
        targetYariId: buyerYariId,
        amount: parsedAmount,
        note: transferNote,
        isAdmin,
      });
      setBuyerYariId('');
      setTransferNote('');
      const svipSuffix =
        (res.autoUnlockedVipTier ?? 0) > 0
          ? ` 🎉 SVIP ${res.autoUnlockedVipTier} unlocked automatically!`
          : '';
      flash(
        'ok',
        (res.wasAdminDirect
          ? `Credited +${res.amount.toLocaleString()} coins to ${res.buyer.displayName} (ID: ${formatDisplayId(res.buyer.yariId)}) instantly!`
          : `Transferred ${res.amount.toLocaleString()} coins to ${res.buyer.displayName} (ID: ${formatDisplayId(res.buyer.yariId)}).`) +
          svipSuffix
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Coin transfer failed.');
    } finally {
      setTransferBusy(false);
    }
  };

  const handleAdminSelfCredit = async (amount: number) => {
    setAdminBusy(true);
    try {
      const res = await adminAdjustUserCoins({
        adminProfile: profile,
        targetProfile: profile,
        deltaCoins: amount,
        note: 'Admin virtual coin stock credit',
      });
      const svipSuffix =
        (res.autoUnlockedVipTier ?? 0) > 0
          ? ` 🎉 SVIP ${res.autoUnlockedVipTier} unlocked automatically!`
          : '';
      flash(
        'ok',
        `Added +${res.actualAmount.toLocaleString()} coins to your ID (${formatDisplayId(profile.yariId)}). Balance: ${res.newBalance.toLocaleString()}.${svipSuffix}`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to credit coins.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminFastSendById = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.trunc(Number(adminSendAmount));
    if (!adminTargetId.trim()) {
      flash('err', 'Enter a DOSTI ID number (your own ID or any user ID).');
      return;
    }
    if (!Number.isFinite(parsed) || parsed === 0) {
      flash('err', 'Enter a valid non-zero coin amount.');
      return;
    }
    setAdminBusy(true);
    try {
      const res = await adminSendCoinsByIdNumber({
        adminProfile: profile,
        targetIdInput: adminTargetId,
        deltaCoins: parsed,
        note: adminSendNote || 'Admin instant coin credit',
      });
      const svipSuffix =
        (res.autoUnlockedVipTier ?? 0) > 0
          ? ` 🎉 SVIP ${res.autoUnlockedVipTier} unlocked automatically!`
          : '';
      flash(
        'ok',
        `${parsed > 0 ? 'Credited +' : 'Deducted -'}${res.actualAmount.toLocaleString()} coins to ${res.targetProfile.displayName} (ID: ${formatDisplayId(res.targetProfile.yariId)}) · New Balance: ${res.newBalance.toLocaleString()}${svipSuffix}`
      );
      setAdminSendNote('');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to send coins to this ID.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleApplyDefault10MRate = async () => {
    setAdminBusy(true);
    try {
      await adminSaveCoinRateSettings(DEFAULT_COIN_RATE_SETTINGS);
      flash('ok', 'Live Coin Rate updated to ₹100 = 10M Coins (SVIP 1 Auto at ₹800 = 80M)!');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update Coin Rate.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'From', 'To', 'Amount', 'Description'];
    const rows = filteredTransactions.map((tx) => [
      formatTxTime(tx),
      tx.type,
      tx.senderName,
      tx.recipientName,
      String(tx.amount),
      `"${tx.description.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yari-wallet-record-${formatDisplayId(profile.yariId)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyWhatsapp = async (digits: string) => {
    try {
      await navigator.clipboard.writeText(`+${digits}`);
      setCopiedWhatsapp(true);
      window.setTimeout(() => setCopiedWhatsapp(false), 2000);
    } catch {
      // Clipboard blocked in iframe fallback
    }
  };

  const handleExchangeDiamonds = async (diamondsAmount: number) => {
    const clean = Math.floor(Number(diamondsAmount));
    if (!Number.isFinite(clean) || clean < 100) {
      flash('err', 'Select or enter at least 100 Diamonds to exchange.');
      return;
    }
    if (userPrivate.diamondBalance < clean) {
      flash(
        'err',
        `Insufficient Diamonds. You have ${userPrivate.diamondBalance.toLocaleString()} Diamonds.`
      );
      return;
    }
    setExchangeBusy(true);
    try {
      const res = await exchangeDiamondsToCoins({
        profile,
        diamondsToSpend: clean,
      });
      setCustomDiamondInput('');
      flash(
        'ok',
        `Exchanged ${res.diamondsSpent.toLocaleString()} Diamonds → +${res.coinsGained.toLocaleString()} Coins!`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Diamond exchange failed.');
    } finally {
      setExchangeBusy(false);
    }
  };

  const launchRazorpayCheckout = async (order: PaymentOrder) => {
    if (!showRazorpayOnline) {
      flash('err', 'Verified online checkout is not configured.');
      return;
    }
    setGatewayBusy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in again to pay.');
      const createRes = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amountInr: order.amountInr,
          receiptId: order.orderCode,
        }),
      });
      const orderPayload = (await createRes.json()) as {
        keyId?: string;
        razorpayOrderId?: string;
        amountPaise?: number;
        currency?: string;
        error?: string;
      };
      if (!createRes.ok || !orderPayload.razorpayOrderId || !orderPayload.keyId) {
        throw new Error(orderPayload.error || 'Could not start Razorpay checkout.');
      }

      const loadRzpScript = () =>
        new Promise<boolean>((resolve) => {
          if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
            resolve(true);
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });

      const loaded = await loadRzpScript();
      const RzpCtor = (window as unknown as {
        Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
      }).Razorpay;
      if (!loaded || !RzpCtor) {
        throw new Error('Could not load Razorpay Checkout. Please retry or use an Official Seller.');
      }

      const rzp = new RzpCtor({
        key: orderPayload.keyId,
        amount: orderPayload.amountPaise,
        currency: orderPayload.currency || 'INR',
        name: gatewaySettings.merchantName || 'DOSTI Official',
        description: `${order.totalCoins.toLocaleString()} DOSTI Coins (${order.orderCode})`,
        order_id: orderPayload.razorpayOrderId,
        prefill: {
          name: profile.displayName,
          email: userPrivate.email || undefined,
          contact: userPrivate.phoneNumber || undefined,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            if (!verifyRes.ok) {
              throw new Error('Signature verification failed.');
            }
            await submitUpiOrderUtr({
              orderId: order.id,
              utr: response.razorpay_payment_id,
              razorpayPaymentId: response.razorpay_payment_id,
              channel: 'razorpay',
            });
            setCheckoutOrder((prev) =>
              prev
                ? {
                    ...prev,
                    status: 'submitted',
                    utr: response.razorpay_payment_id,
                    razorpayPaymentId: response.razorpay_payment_id,
                  }
                : null
            );
            flash('ok', 'Razorpay payment verified! Order submitted for coin credit.');
          } catch (err) {
            flash('err', err instanceof Error ? err.message : 'Payment verification failed.');
          } finally {
            setGatewayBusy(false);
          }
        },
        modal: {
          ondismiss: () => setGatewayBusy(false),
        },
      });
      rzp.open();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to start Razorpay checkout.');
      setGatewayBusy(false);
    }
  };

  const handleOpenOnlineCheckout = async () => {
    if (!activePackage || selectedMethod !== 'razorpay') return;
    if (!showRazorpayOnline) {
      flash('err', 'Verified Online Payment Gateway is currently unavailable.');
      return;
    }
    setGatewayBusy(true);
    try {
      const order = await createOnlinePaymentOrder({
        profile,
        amountInr: activePackage.inr,
        baseCoins: activePackage.coins,
        bonusCoins: activePackBonusCoins,
        channel: 'razorpay',
        merchantUpiId: '',
      });
      setCheckoutOrder(order);
      await launchRazorpayCheckout(order);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to create recharge order.');
      setGatewayBusy(false);
    }
  };

  // ==================== EXCHANGE DIAMONDS TO COINS SUB-VIEW ====================
  if (showDiamondExchange) {
    const ratePct = Math.max(1, Math.min(100, gatewaySettings.diamondToCoinPercent || 33));
    const parsedCustom = Math.floor(Number(customDiamondInput) || 0);
    const activeSpend =
      parsedCustom >= 100 ? parsedCustom : selectedDiamondSpend;
    const expectedCoins = Math.floor((activeSpend * ratePct) / 100);
    const allDiamonds = userPrivate.diamondBalance;
    const allCoins = Math.floor((allDiamonds * ratePct) / 100);

    return (
      <div className="min-h-screen lg:min-h-0 bg-[#F7F8FC] lg:rounded-[28px] lg:shadow-2xl text-[#1A1A24] pb-24 lg:pb-8 overflow-hidden">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#EFEFF5] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowDiamondExchange(false)}
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#1A1A24]"
            aria-label="Back to Diamonds"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[17px] font-bold tracking-tight text-[#1A1A24]">
            Exchange diamonds to coins
          </h1>
          <button
            type="button"
            onClick={() => {
              setShowDiamondExchange(false);
              setRecordFilter('diamond');
              setShowRecord(true);
            }}
            className="min-h-[40px] px-2 text-xs font-bold text-[#7C3AED]"
          >
            History
          </button>
        </header>

        <div className="px-4 pt-4 space-y-4">
          {statusMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Current Diamonds Pill */}
          <div className="rounded-2xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] p-4 text-white flex items-center justify-between shadow-md">
            <div>
              <p className="text-xs font-medium text-white/85">Current Diamonds</p>
              <p className="font-mono tabular-nums text-2xl font-black mt-0.5 flex items-center gap-1.5">
                <Gem className="w-5 h-5 text-[#FDE047]" />
                {userPrivate.diamondBalance.toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                Rate: {ratePct}%
              </span>
              <p className="text-[10px] text-white/80 mt-1">10,000 💎 = {(100 * ratePct).toLocaleString()} 🪙</p>
            </div>
          </div>

          {/* Preset Conversion Tiers matching reference */}
          <div className="rounded-2xl bg-white border border-[#EFEFF5] divide-y divide-[#F3F4F8] overflow-hidden shadow-xs">
            {diamondTiers.map((tier) => {
              const isSelected = parsedCustom < 100 && selectedDiamondSpend === tier.diamonds;
              const affordable = userPrivate.diamondBalance >= tier.diamonds;
              return (
                <button
                  key={tier.diamonds}
                  type="button"
                  disabled={exchangeBusy}
                  onClick={() => {
                    setCustomDiamondInput('');
                    setSelectedDiamondSpend(tier.diamonds);
                  }}
                  className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition ${
                    isSelected ? 'bg-[#FFF9DC]' : 'hover:bg-[#FAFAFD]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FDE047] to-[#F59E0B] text-[#5C2D00] flex items-center justify-center shrink-0">
                      <Coins className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-mono tabular-nums text-[15px] font-extrabold text-[#1A1A24]">
                        {tier.coins.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#7E7E90]">DOSTI Coins</p>
                    </div>
                  </div>

                  <span
                    className={`min-h-[34px] px-3.5 rounded-full font-mono tabular-nums text-xs font-extrabold inline-flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#FFE01B] text-[#1A1608] ring-2 ring-[#F59E0B]/40'
                        : affordable
                          ? 'bg-[#F3EEFF] text-[#6D28D9]'
                          : 'bg-[#F4F4F8] text-[#9A9AAA]'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" />
                    {tier.diamonds.toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Exchange ALL Diamonds Quick Row */}
          <button
            type="button"
            disabled={exchangeBusy || allDiamonds < 100}
            onClick={() => void handleExchangeDiamonds(allDiamonds)}
            className="w-full rounded-2xl bg-gradient-to-r from-[#FFE01B] via-[#FACC15] to-[#F59E0B] hover:brightness-105 p-4 flex items-center justify-between text-[#1A1608] shadow-sm disabled:opacity-50 transition"
          >
            <div className="text-left">
              <p className="text-sm font-black flex items-center gap-1.5">
                <ArrowRightLeft className="w-4 h-4" />
                All — Exchange All Diamonds
              </p>
              <p className="text-xs font-mono font-bold text-[#5C2D00] mt-0.5">
                {allDiamonds.toLocaleString()} 💎 → +{allCoins.toLocaleString()} 🪙
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-[#1A1608] text-[#FFE01B] text-xs font-extrabold">
              {exchangeBusy ? '...' : 'Convert All'}
            </span>
          </button>

          {/* Custom Diamond Amount */}
          <div className="rounded-2xl bg-white border border-[#EFEFF5] p-4 space-y-2.5">
            <label className="text-xs font-bold text-[#555566] block">
              Or Enter Custom Diamond Amount (Min 100 💎)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={100}
                max={userPrivate.diamondBalance || 100000000000}
                value={customDiamondInput}
                onChange={(e) => setCustomDiamondInput(e.target.value)}
                placeholder="Enter diamonds to convert..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#F7F8FC] border border-[#E6E6F0] text-sm font-mono font-bold text-[#1A1A24] focus:outline-none focus:border-[#7C3AED]"
              />
              <button
                type="button"
                disabled={exchangeBusy || activeSpend < 100 || userPrivate.diamondBalance < activeSpend}
                onClick={() => void handleExchangeDiamonds(activeSpend)}
                className="min-h-[42px] px-5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-extrabold disabled:opacity-45 shrink-0"
              >
                {exchangeBusy ? 'Converting...' : `Get +${formatCompactCoins(expectedCoins)} 🪙`}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== DOSTI VERIFIED ONLINE CHECKOUT SUB-VIEW ====================
  if (checkoutOrder) {
    const liveMatchingOrder =
      myPaymentOrders.find((o) => o.id === checkoutOrder.id) || checkoutOrder;

    return (
      <div className="min-h-screen lg:min-h-0 bg-[#F7F8FC] lg:rounded-[28px] lg:shadow-2xl text-[#1A1A24] pb-24 lg:pb-8 overflow-hidden">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#EFEFF5] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCheckoutOrder(null)}
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#1A1A24]"
            aria-label="Back to Wallet"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[17px] font-bold tracking-tight text-[#1A1A24]">
            DOSTI Checkout
          </h1>
          <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            Verified
          </span>
        </header>

        <div className="px-4 pt-4 space-y-4 max-w-lg mx-auto">
          {statusMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Amount & Order ID Card */}
          <div className="rounded-3xl bg-white border border-[#EFEFF5] p-5 text-center space-y-1.5 shadow-xs">
            <p className="text-xs font-semibold text-[#7E7E90]">Payable Amount</p>
            <p className="font-mono tabular-nums text-4xl font-black text-[#1A1A24]">
              {liveCoinRate.currencySymbol}{liveMatchingOrder.amountInr.toLocaleString()}
            </p>
            <p className="text-xs font-extrabold text-[#D97706]">
              + {liveMatchingOrder.totalCoins.toLocaleString()} DOSTI Coins
            </p>
            <p className="text-[11px] font-mono text-[#8E8E9E] pt-1">
              Order ID: {liveMatchingOrder.orderCode}
            </p>
          </div>

          {liveMatchingOrder.status === 'completed' ? (
            <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="text-lg font-extrabold text-emerald-900">
                Coins Credited Successfully!
              </h2>
              <p className="text-xs text-emerald-800">
                +{liveMatchingOrder.totalCoins.toLocaleString()} DOSTI Coins added to ID{' '}
                {formatDisplayId(profile.yariId)} with automatic SVIP progress.
              </p>
              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="min-h-[42px] px-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold"
              >
                Back to Wallet
              </button>
            </div>
          ) : liveMatchingOrder.status === 'submitted' ? (
            <div className="rounded-3xl bg-white border border-[#EFEFF5] p-5 space-y-4 text-center shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-[#1A1A24]">
                  Verified Payment Submitted
                </h2>
                {liveMatchingOrder.razorpayPaymentId && (
                  <p className="text-xs text-[#6E6E80]">
                    Payment Ref:{' '}
                    <span className="font-mono font-bold text-[#1A1A24]">
                      {liveMatchingOrder.razorpayPaymentId}
                    </span>
                  </p>
                )}
                <p className="text-[11px] text-[#7E7E90]">
                  Your Razorpay signature has been verified. Coins &amp; SVIP 1–9 benefits unlock once credited.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="w-full min-h-[42px] rounded-2xl bg-[#F4F5F8] text-[#1A1A24] text-xs font-bold"
              >
                Return to Wallet
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#EFEFF5] p-5 space-y-4 text-center shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-[#FFFDF0] text-[#D97706] flex items-center justify-center mx-auto border border-[#F3E2A6]">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-[#1A1A24]">
                  Verified Razorpay Gateway
                </h2>
                <p className="text-xs text-[#6E6E80]">
                  Protected by server-side cryptographic signature verification.
                </p>
              </div>
              {showRazorpayOnline && liveMatchingOrder.channel === 'razorpay' ? (
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => void launchRazorpayCheckout(liveMatchingOrder)}
                  className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFE01B] via-[#FACC15] to-[#F59E0B] hover:brightness-105 text-[#1A1608] text-sm font-black shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {gatewayBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  Pay {liveCoinRate.currencySymbol}{liveMatchingOrder.amountInr.toLocaleString()}
                </button>
              ) : (
                <p className="text-xs font-semibold text-rose-600">
                  This checkout channel is disabled. Use an Official Seller from the Wallet screen.
                </p>
              )}
              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="w-full min-h-[40px] rounded-2xl bg-[#F4F5F8] text-[#555566] text-xs font-bold"
              >
                Cancel &amp; Return
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== TRANSACTION RECORD SUB-VIEW ====================
  if (showRecord) {
    return (
      <div className="min-h-screen lg:min-h-0 bg-white lg:rounded-[28px] lg:shadow-2xl text-[#1A1A24] pb-24 lg:pb-8 overflow-hidden">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#F1F1F5] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowRecord(false)}
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#1A1A24]"
            aria-label="Back to Wallet"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[18px] font-bold tracking-tight text-[#1A1A24]">Record</h1>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredTransactions.length === 0}
            className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-[#5A5A6E] hover:text-[#1A1A24] disabled:opacity-40 flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </header>

        <div className="px-4 pt-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8E8E9E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={recordSearch}
              onChange={(e) => setRecordSearch(e.target.value)}
              placeholder="Search seller, user, or note..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F5F6F8] border border-[#ECECF2] text-sm text-[#1A1A24] placeholder:text-[#8E8E9E] focus:outline-none focus:border-[#FF9F2E]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'online', label: 'Online Pay' },
                { id: 'diamond', label: 'Diamond Swap' },
                { id: 'seller', label: 'Official Seller' },
                { id: 'gift', label: 'Gifts' },
                { id: 'vip', label: 'SVIP' },
                { id: 'admin', label: 'Admin' },
              ] as { id: RecordFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRecordFilter(tab.id)}
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  recordFilter === tab.id
                    ? 'bg-[#1A1A24] text-white'
                    : 'bg-[#F5F6F8] text-[#66667A] hover:text-[#1A1A24]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFF6E5] text-[#FF9820] flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[#1A1A24]">No coin records yet</p>
              <p className="text-xs text-[#7E7E90]">
                Transfers from Official Sellers, online recharges, diamond swaps, and gifts appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F2F2F7] rounded-2xl border border-[#EFEFF5] bg-white overflow-hidden">
              {filteredTransactions.map((tx) => {
                const isIncoming =
                  (tx.type === 'admin_credit' && tx.recipientUid === profile.uid) ||
                  (tx.type === 'seller_transfer' && tx.recipientUid === profile.uid) ||
                  (tx.type === 'online_recharge' && tx.recipientUid === profile.uid) ||
                  (tx.type === 'diamond_exchange' && tx.recipientUid === profile.uid) ||
                  (tx.type === 'level_reward' && tx.recipientUid === profile.uid) ||
                  (tx.type === 'game_win' && tx.recipientUid === profile.uid) ||
                  ((tx.type === 'gift' || tx.type === 'coin_gift') &&
                    tx.recipientUid === profile.uid &&
                    tx.senderUid !== profile.uid);
                return (
                  <div key={tx.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isIncoming
                            ? 'bg-emerald-50 text-emerald-600'
                            : tx.type === 'gift' || tx.type === 'coin_gift'
                              ? 'bg-amber-50 text-amber-600'
                              : 'bg-orange-50 text-orange-600'
                        }`}
                      >
                        {tx.type === 'gift' || tx.type === 'coin_gift' ? (
                          <Gift className="w-4 h-4" />
                        ) : tx.type === 'vip_upgrade' ? (
                          <Crown className="w-4 h-4" />
                        ) : tx.type === 'diamond_exchange' ? (
                          <ArrowRightLeft className="w-4 h-4" />
                        ) : isIncoming ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1A1A24] truncate">
                          {txTypeLabel(tx.type, isIncoming)}
                        </p>
                        <p className="text-xs text-[#7A7A8C] truncate">{tx.description}</p>
                        <p className="text-[11px] text-[#A0A0B0] mt-0.5">{formatTxTime(tx)}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono tabular-nums text-sm font-bold ${
                          isIncoming ? 'text-emerald-600' : 'text-[#E56A15]'
                        }`}
                      >
                        {isIncoming ? '+' : '-'}
                        {tx.amount.toLocaleString()}
                      </p>
                      <p className="text-[10px] font-medium text-[#9A9AAA]">
                        {(tx.type === 'gift' || tx.type === 'coin_gift') && isIncoming
                          ? 'Diamonds'
                          : 'Coins'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== MAIN WALLET VIEW ====================
  return (
    <div className="min-h-screen lg:min-h-0 bg-white lg:rounded-[28px] lg:shadow-2xl text-[#1A1A24] pb-24 lg:pb-8 overflow-hidden">
      {/* Top Bar: < Back | Wallet | Record */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-4 h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#1A1A24]"
          aria-label="Back"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[19px] font-bold tracking-tight text-[#1A1A24]">Wallet</h1>
        <button
          type="button"
          onClick={() => setShowRecord(true)}
          className="min-h-[44px] px-1 text-[15px] font-medium text-[#555566] hover:text-[#1A1A24] transition"
        >
          Record
        </button>
      </header>

      {/* Coins | Diamonds Tabs */}
      <div className="grid grid-cols-2 border-b border-[#F1F1F5] bg-white">
        <button
          type="button"
          onClick={() => setActiveTab('coins')}
          className={`relative py-3 text-[16px] font-bold transition ${
            activeTab === 'coins' ? 'text-[#1A1A24]' : 'text-[#8C8C9E]'
          }`}
        >
          Coins
          {activeTab === 'coins' && (
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-[#FACC15]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('diamonds')}
          className={`relative py-3 text-[16px] font-bold transition ${
            activeTab === 'diamonds' ? 'text-[#1A1A24]' : 'text-[#8C8C9E]'
          }`}
        >
          Diamonds
          {activeTab === 'diamonds' && (
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-[#FACC15]" />
          )}
        </button>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {statusMsg && (
          <div
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold border ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {activeTab === 'coins' ? (
          <>
            {/* Radiant Warm Orange-Gold My Coins Balance Card */}
            <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#FF8C1A] via-[#FFA52F] to-[#FFCA47] p-5 text-white shadow-[0_10px_28px_-10px_rgba(255,148,34,0.65)]">
              <div className="relative z-10 flex items-start justify-between">
                <div className="space-y-2 pt-1">
                  <p className="text-[15px] font-medium text-white/95">My Coins</p>
                  <p className="font-mono tabular-nums text-[38px] leading-none font-extrabold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(165,78,0,0.28)]">
                    {userPrivate.coinBalance.toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRecord(true)}
                  className="min-h-[30px] px-3 rounded-full bg-[#7A4400]/20 hover:bg-[#7A4400]/30 backdrop-blur-sm text-[12px] font-semibold text-white/95 flex items-center gap-0.5 transition"
                >
                  <span>History</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Embossed 3D Golden Coin Relief Artwork */}
              <svg
                viewBox="0 0 140 140"
                className="pointer-events-none select-none absolute -right-3 -bottom-6 w-36 h-36 opacity-95"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="yariCoinOuter" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFF08A" />
                    <stop offset="50%" stopColor="#FFC933" />
                    <stop offset="100%" stopColor="#E68A00" />
                  </linearGradient>
                  <linearGradient id="yariCoinInner" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFD94A" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <circle cx="70" cy="70" r="62" fill="url(#yariCoinOuter)" />
                <circle cx="70" cy="70" r="50" fill="url(#yariCoinInner)" stroke="#FFF3A6" strokeWidth="3.5" />
                <path
                  d="M44 82 L50 54 L63 66 L70 46 L77 66 L90 54 L96 82 Z"
                  fill="#FFF29C"
                  opacity="0.92"
                />
                <rect x="46" y="86" width="48" height="7" rx="3.5" fill="#FFF29C" opacity="0.9" />
              </svg>
            </section>

            {/* Slim Festive Daily Benefits / SVIP Banner Strip */}
            <button
              type="button"
              onClick={onOpenSvip}
              className="w-full relative overflow-hidden rounded-[14px] px-4 py-3 bg-gradient-to-r from-[#2D5A27] via-[#9D174D] to-[#B45309] border border-[#F5D061]/70 flex items-center justify-between text-left shadow-sm active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-2.5 relative z-10">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FFF199] to-[#E69B00] flex items-center justify-center shadow">
                  <Crown className="w-4 h-4 text-[#78350F]" />
                </div>
                <div>
                  <p className="text-[16px] font-extrabold tracking-tight text-[#FFF3B0] leading-tight drop-shadow">
                    Daily Benefits · SVIP
                  </p>
                  <p className="text-[11px] font-medium text-white/85">
                    {profile.vipTier > 0
                      ? `SVIP ${profile.vipTier} Active · Auto-unlocked on recharge`
                      : `${liveCoinRate.currencySymbol}${liveCoinRate.basePriceInr} = ${formatCompactCoins(liveCoinRate.coinsPerBase)} Coins · Auto SVIP 1 at ${formatCompactCoins(svipSettings.svip1Threshold)}`}
                  </p>
                </div>
              </div>
              <span className="relative z-10 min-h-[28px] px-3 rounded-full bg-[#FFE259] text-[#5C2D00] text-xs font-extrabold flex items-center gap-0.5 shrink-0">
                Open
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            {/* OFFICIAL SELLER DESK — ONLY shown when Admin has assigned a Seller ID to this user */}
            {ownSellerRecord && (
              <section className="rounded-[18px] bg-[#FFFDF5] border border-[#F6D66B] p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white flex items-center justify-center shrink-0">
                      <Store className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-sm font-extrabold text-[#1A1A24]">Seller Desk</h2>
                        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-[10px] font-extrabold text-white tracking-wide">
                          SID · {ownSellerRecord.sellerCode}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#7A6B45] font-mono tabular-nums">
                        Orders: {ownSellerRecord.ordersCompleted.toLocaleString()} · Sent:{' '}
                        {ownSellerRecord.totalCoinsTransferred.toLocaleString()} coins
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      ownSellerRecord.isActive
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {ownSellerRecord.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>

                {ownSellerRecord.isActive ? (
                  <form onSubmit={handleSellerTransfer} className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          required
                          value={buyerYariId}
                          onChange={(e) => setBuyerYariId(e.target.value)}
                          placeholder={
                            isAdmin
                              ? `Any ID or My ID (${formatDisplayId(profile.yariId)})`
                              : 'Buyer ID number (e.g. 334433)'
                          }
                          className={`w-full min-h-[42px] pl-3.5 ${isAdmin ? 'pr-20' : 'pr-3.5'} rounded-xl bg-white border border-[#E7DEC0] text-sm text-[#1A1A24] placeholder:text-[#9A9380] focus:outline-none focus:border-[#F59E0B]`}
                        />
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setBuyerYariId(formatDisplayId(profile.yariId))}
                            className="absolute right-1.5 min-h-[30px] px-2.5 rounded-lg bg-[#FFF3C4] hover:bg-[#FDE68A] text-[#78350F] text-[11px] font-extrabold"
                          >
                            My ID
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        required
                        min={1}
                        max={10000000000000}
                        value={transferAmount}
                        onChange={(e) => {
                          setTransferTouched(true);
                          setTransferAmount(e.target.value);
                        }}
                        placeholder={`Coins to send (e.g. ${liveCoinRate.coinsPerBase})`}
                        className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E7DEC0] text-sm font-mono text-[#1A1A24] placeholder:text-[#9A9380] focus:outline-none focus:border-[#F59E0B]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {quickTransferAmounts.map((item) => (
                        <button
                          key={item.amount}
                          type="button"
                          onClick={() => {
                            setTransferTouched(true);
                            setTransferAmount(String(item.amount));
                          }}
                          className={`min-h-[30px] px-2.5 rounded-lg text-xs font-mono font-bold transition ${
                            Number(transferAmount) === item.amount
                              ? 'bg-[#FF9F1C] text-white'
                              : 'bg-[#F8F2DC] text-[#7A5C12] hover:bg-[#F3E6BC]'
                          }`}
                        >
                          {item.label} ({item.amount.toLocaleString()})
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={transferNote}
                        onChange={(e) => setTransferNote(e.target.value)}
                        placeholder="Order note (optional)"
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E7DEC0] text-sm text-[#1A1A24] placeholder:text-[#9A9380] focus:outline-none focus:border-[#F59E0B]"
                      />
                      <button
                        type="submit"
                        disabled={transferBusy}
                        className="min-h-[42px] px-5 rounded-xl bg-[#FFE01B] hover:bg-[#F5D200] text-[#1A1608] text-sm font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 transition shrink-0"
                      >
                        <Send className="w-4 h-4" />
                        {transferBusy ? 'Sending...' : 'Send Coins'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-[#8A6212] bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Your Seller ID is currently paused by Admin. Coin transfers are disabled until reactivated.
                  </p>
                )}
              </section>
            )}

            {/* ADMIN INSTANT COIN SEND BAR — ONLY visible to Admin */}
            {isAdmin && (
              <section className="rounded-[18px] bg-[#F7F5FF] border border-[#DDD4FE] p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#4C1D95]">
                    <Shield className="w-4 h-4 text-[#7C3AED]" />
                    <span>Admin Instant Coin Send (Own ID or Any User ID)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { amt: liveCoinRate.coinsPerBase, label: `Me +${formatCompactCoins(liveCoinRate.coinsPerBase)}` },
                      { amt: svipSettings.svip1Threshold, label: `Me +${formatCompactCoins(svipSettings.svip1Threshold)} (SVIP 1)` },
                    ].map((item) => (
                      <button
                        key={item.amt}
                        type="button"
                        disabled={adminBusy}
                        onClick={() => void handleAdminSelfCredit(item.amt)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-white border border-[#DDD4FE] text-[11px] font-mono font-bold text-[#5B21B6] hover:bg-[#EFEAFF] disabled:opacity-50"
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onOpenAdminSellers}
                      className="min-h-[30px] px-3 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      Seller IDs
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAdminFastSendById} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        required
                        value={adminTargetId}
                        onChange={(e) => setAdminTargetId(e.target.value)}
                        placeholder={`Target ID (My ID: ${formatDisplayId(profile.yariId)})`}
                        className="w-full min-h-[42px] pl-3.5 pr-20 rounded-xl bg-white border border-[#DDD4FE] text-sm font-mono font-bold text-[#1A1A24] placeholder:text-[#8E84A8] focus:outline-none focus:border-[#7C3AED]"
                      />
                      <button
                        type="button"
                        onClick={() => setAdminTargetId(formatDisplayId(profile.yariId))}
                        className="absolute right-1.5 min-h-[30px] px-2.5 rounded-lg bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B21B6] text-[11px] font-extrabold"
                      >
                        My ID
                      </button>
                    </div>
                    <input
                      type="number"
                      required
                      value={adminSendAmount}
                      onChange={(e) => setAdminSendAmount(e.target.value)}
                      placeholder="Coins (+ add / - deduct)"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#DDD4FE] text-sm font-mono font-bold text-[#1A1A24] placeholder:text-[#8E84A8] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: `+${formatCompactCoins(liveCoinRate.coinsPerBase)}`, val: String(liveCoinRate.coinsPerBase) },
                      { label: '+50M', val: '50000000' },
                      { label: `+${formatCompactCoins(svipSettings.svip1Threshold)} (SVIP 1)`, val: String(svipSettings.svip1Threshold) },
                      { label: `+${formatCompactCoins(svipSettings.svip2Threshold)} (SVIP 2)`, val: String(svipSettings.svip2Threshold) },
                      { label: '-10M', val: '-10000000' },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setAdminSendAmount(p.val)}
                        className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-mono font-bold transition ${
                          adminSendAmount === p.val
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-white border border-[#DDD4FE] text-[#5B21B6] hover:bg-[#EFEAFF]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={adminSendNote}
                      onChange={(e) => setAdminSendNote(e.target.value)}
                      placeholder="Note (optional, e.g. Fast test credit)"
                      className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#DDD4FE] text-xs text-[#1A1A24] placeholder:text-[#8E84A8] focus:outline-none focus:border-[#7C3AED]"
                    />
                    <button
                      type="submit"
                      disabled={adminBusy}
                      className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {adminBusy ? 'Sending...' : 'Send Coins Instantly'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* RECHARGE METHODS HEADER + REGION FILTER */}
            <section className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[17px] font-extrabold tracking-tight text-[#1A1A24]">
                  Recharge Methods
                </h2>
                <div className="relative">
                  <select
                    aria-label="Filter sellers by region"
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    className="appearance-none min-h-[34px] pl-3 pr-7 rounded-lg bg-white text-sm font-medium text-[#525264] focus:outline-none cursor-pointer"
                  >
                    {availableRegions.map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#7E7E90] pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Recharge Method Selector Pills: Official Seller + Verified Online Pay (only when Razorpay configured) */}
              <div className="flex items-center gap-2.5 overflow-x-auto pt-2 pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('seller')}
                  className={`relative inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl shrink-0 transition ${
                    selectedMethod === 'seller'
                      ? 'bg-[#FFFDF2] border-2 border-[#FACC15] shadow-xs'
                      : 'bg-[#F7F8FA] border border-[#EAEAEF] text-[#555566]'
                  }`}
                >
                  <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#FF4D4F] text-[9px] font-bold text-white leading-tight shadow-xs">
                    Cheaper
                  </span>
                  <div className="w-6 h-6 rounded-full bg-[#FF6B35] text-white flex items-center justify-center shrink-0">
                    <Store className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-extrabold text-[#1A1A24] whitespace-nowrap">
                    Official Seller
                  </span>
                </button>

                {showRazorpayOnline && (
                  <button
                    type="button"
                    onClick={() => setSelectedMethod('razorpay')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl shrink-0 transition ${
                      selectedMethod === 'razorpay'
                        ? 'bg-[#FFFDF2] border-2 border-[#FACC15] shadow-xs'
                        : 'bg-[#F7F8FA] border border-[#EAEAEF] hover:border-[#D4D4E0]'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-[#1A1A24] text-[#FFE01B] flex items-center justify-center shrink-0">
                      <CreditCard className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-extrabold text-[#1A1A24] whitespace-nowrap">
                      Online Pay (Verified)
                    </span>
                  </button>
                )}
              </div>

              {/* Live Admin-Controlled Coin Rate Guide + Gateway Settings Shortcut */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="px-3.5 py-2 rounded-2xl bg-[#FFF7E0] border border-[#F5D061]">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#9A5B00]">
                    {liveCoinRate.rateHeadline || 'Official Coin Rate'}
                  </p>
                  <p className="text-xs sm:text-sm font-extrabold text-[#1A1A24] font-mono tabular-nums">
                    {liveCoinRate.currencySymbol}{liveCoinRate.basePriceInr.toLocaleString()} ={' '}
                    {liveCoinRate.coinsPerBase.toLocaleString()} Coins{' '}
                    <span className="text-[#D97706]">
                      ({formatIndianCoinLabel(liveCoinRate.coinsPerBase)})
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isAdmin && liveCoinRate.coinsPerBase !== 10_000_000 && (
                    <button
                      type="button"
                      disabled={adminBusy}
                      onClick={() => void handleApplyDefault10MRate()}
                      className="min-h-[38px] px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-xs disabled:opacity-50"
                    >
                      <span>Apply ₹100 = 10M</span>
                    </button>
                  )}
                  {isAdmin && onOpenAdminCoinRates && (
                    <button
                      type="button"
                      onClick={onOpenAdminCoinRates}
                      className="min-h-[38px] px-3 rounded-2xl bg-[#1A1608] hover:bg-[#2B2410] text-[#FDE047] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Rate</span>
                    </button>
                  )}
                  {isAdmin && onOpenAdminPaymentGateway && (
                    <button
                      type="button"
                      onClick={onOpenAdminPaymentGateway}
                      className="min-h-[38px] px-3 rounded-2xl bg-[#4C1D95] hover:bg-[#5B21B6] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Gateway</span>
                    </button>
                  )}
                </div>
              </div>

              {selectedMethod !== 'seller' ? (
                /* ==================== ONLINE PAYMENT GATEWAY PACKAGES & RECHARGE CTA ==================== */
                <div className="space-y-3.5 pt-1">
                  {/* Recharge Rewards Strip */}
                  <div className="rounded-2xl bg-gradient-to-r from-[#FFF6D6] via-[#FFF9E6] to-[#FEF3C7] border border-[#F5D061] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
                      <p className="text-xs font-extrabold text-[#78350F] truncate">
                        Recharge Rewards · Auto SVIP 1–9 + Bag Rides &amp; Frames
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFE01B] text-[10px] font-black text-[#1A1608] shrink-0">
                      Verified Pay
                    </span>
                  </div>

                  {/* Selectable Packages */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {livePackages.map((pack) => {
                      const bonus = Math.floor(
                        (pack.coins * Math.max(0, gatewaySettings.onlineBonusPercent || 0)) / 100
                      );
                      const isActive = activePackage?.id === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => setSelectedPackId(pack.id)}
                          className={`relative rounded-2xl p-3.5 text-center transition active:scale-[0.98] ${
                            isActive
                              ? 'bg-[#FFFDF0] border-2 border-[#FACC15] shadow-sm'
                              : 'bg-[#F8F8FB] border border-[#ECECF2] hover:border-[#D6D6E2]'
                          }`}
                        >
                          {pack.tag && (
                            <span className="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-[#FF4D4F] text-[9px] font-extrabold text-white leading-none">
                              {pack.tag}
                            </span>
                          )}
                          <p className="text-sm font-black text-[#1A1A24] flex items-center justify-center gap-1">
                            <span className="text-[#F59E0B]">🪙</span>
                            {pack.shortLabel}
                          </p>
                          <p className="font-mono tabular-nums text-[10px] text-[#7A6F55] mt-0.5">
                            {pack.coins.toLocaleString()} Coins
                          </p>
                          {bonus > 0 && (
                            <p className="text-[10px] font-extrabold text-emerald-600 mt-0.5">
                              +{formatIndianCoinLabel(bonus)} Bonus
                            </p>
                          )}
                          <p className="mt-2 font-mono tabular-nums text-sm font-black text-[#1A1A24] pt-1.5 border-t border-[#EFEFF4]">
                            {liveCoinRate.currencySymbol}{pack.inr.toLocaleString()}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Total & Recharge CTA Bar */}
                  {activePackage && (
                    <div className="rounded-2xl bg-[#FFFDF5] border border-[#F3E2A6] p-3.5 space-y-2.5">
                      {showPackDetails && (
                        <div className="text-[11px] text-[#5E5E70] bg-white rounded-xl p-2.5 border border-[#EFEFF4] space-y-1">
                          <div className="flex justify-between">
                            <span>Base Package ({liveCoinRate.currencySymbol}{activePackage.inr})</span>
                            <span className="font-mono font-bold text-[#1A1A24]">
                              {activePackage.coins.toLocaleString()} Coins
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Online Bonus ({gatewaySettings.onlineBonusPercent}%)</span>
                            <span className="font-mono font-bold text-emerald-600">
                              +{activePackBonusCoins.toLocaleString()} Coins
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#555566]">Total:</span>
                            <span className="font-mono tabular-nums text-base font-black text-[#1A1A24]">
                              🪙 {activePackTotalCoins.toLocaleString()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowPackDetails((v) => !v)}
                            className="text-[11px] font-semibold text-[#7E7E90] inline-flex items-center gap-1 hover:text-[#1A1A24]"
                          >
                            <Info className="w-3 h-3" />
                            Details
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={gatewayBusy}
                          onClick={() => void handleOpenOnlineCheckout()}
                          className="min-h-[44px] px-6 rounded-full bg-gradient-to-r from-[#FFE01B] via-[#FACC15] to-[#F59E0B] hover:brightness-105 text-[#1A1608] text-sm font-black shadow-sm disabled:opacity-50"
                        >
                          {gatewayBusy
                            ? 'Starting...'
                            : `Recharge ${liveCoinRate.currencySymbol}${activePackage.inr.toLocaleString()}`}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* User's Recent Online Recharge Orders */}
                  {myPaymentOrders.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-extrabold text-[#555566]">Recent Online Orders</p>
                      <div className="space-y-2">
                        {myPaymentOrders.slice(0, 4).map((ord) => (
                          <div
                            key={ord.id}
                            className="rounded-2xl bg-[#F7F8FA] border border-[#EFEFF4] px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-[#1A1A24] truncate">
                                {liveCoinRate.currencySymbol}{ord.amountInr.toLocaleString()} ·{' '}
                                {ord.totalCoins.toLocaleString()} Coins
                              </p>
                              <p className="text-[10px] font-mono text-[#7E7E90] truncate">
                                {ord.orderCode} {ord.razorpayPaymentId ? `· Ref ${ord.razorpayPaymentId}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                  ord.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : ord.status === 'submitted'
                                      ? 'bg-amber-100 text-amber-700'
                                      : ord.status === 'rejected'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-sky-100 text-sky-700'
                                }`}
                              >
                                {ord.status}
                              </span>
                              {ord.channel === 'razorpay' &&
                                ord.status !== 'completed' &&
                                ord.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => setCheckoutOrder(ord)}
                                    className="px-2.5 py-1 rounded-full bg-[#1A1A24] text-white text-[10px] font-bold"
                                  >
                                    {ord.status === 'submitted' ? 'View' : 'Pay Now'}
                                  </button>
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Official Seller Packages Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {livePackages.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => {
                          if (ownSellerRecord?.isActive) {
                            setTransferTouched(true);
                            setTransferAmount(String(pack.sellerBonusCoins));
                            flash(
                              'ok',
                              `Loaded ${pack.sellerBonusCoins.toLocaleString()} coins (${liveCoinRate.currencySymbol}${pack.inr} Seller pack) in Seller Desk.`
                            );
                          } else {
                            flash(
                              'ok',
                              `${liveCoinRate.currencySymbol}${pack.inr} Pack = ${pack.coins.toLocaleString()} Coins (${pack.sellerBonusCoins.toLocaleString()} via Official Seller). Tap Chat on any seller below!`
                            );
                          }
                        }}
                        className="relative rounded-2xl bg-[#FFFDF7] hover:bg-[#FFF9E6] border border-[#EFE3BA] p-2.5 text-left transition active:scale-[0.98]"
                      >
                        {pack.tag && (
                          <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#FF4D4F] text-[9px] font-extrabold text-white leading-none">
                            {pack.tag}
                          </span>
                        )}
                        <p className="font-mono tabular-nums text-[15px] font-black text-[#1A1A24]">
                          {liveCoinRate.currencySymbol}{pack.inr.toLocaleString()}
                        </p>
                        <p className="text-xs font-extrabold text-[#D97706] mt-0.5">
                          {pack.shortLabel}
                        </p>
                        <p className="font-mono tabular-nums text-[10px] text-[#7A6F55] truncate">
                          {pack.coins.toLocaleString()}
                        </p>
                        <p className="font-mono tabular-nums text-[9px] font-bold text-emerald-700 mt-0.5 truncate">
                          Seller: {formatIndianCoinLabel(pack.sellerBonusCoins)}
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* LIVE OFFICIAL SELLERS LIST */}
              <div className="space-y-3 pt-1">
                {sellersLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-[104px] rounded-[18px] bg-[#F5F6F8] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredSellers.length === 0 ? (
                  <div className="rounded-[18px] bg-[#F7F8FA] border border-[#ECECF2] p-6 text-center space-y-2.5">
                    <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FFF4D6] text-[#D97706] flex items-center justify-center">
                      <BadgeCheck className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-[#1A1A24]">No Official Sellers Active Yet</p>
                    <p className="text-xs text-[#78788A] max-w-xs mx-auto leading-relaxed">
                      Only verified accounts assigned a Seller ID by Admin appear here and can transfer coins.
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenAdminSellers}
                        className="mt-1 inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#FFE01B] hover:bg-[#F5D200] text-[#1A1608] text-xs font-extrabold"
                      >
                        <BadgeCheck className="w-4 h-4" />
                        Assign Seller ID in Admin
                      </button>
                    )}
                  </div>
                ) : (
                  filteredSellers.map((seller) => {
                    const liveProfile = sellerProfiles[seller.uid];
                    const isOnline = liveProfile?.isOnline ?? false;
                    const isSelf = seller.uid === profile.uid;
                    const displayName = liveProfile?.displayName || seller.displayName;
                    const avatarUrl = liveProfile?.avatarUrl || seller.avatarUrl;
                    const hasWhatsapp = Boolean(seller.whatsappNumber && seller.whatsappNumber.length >= 6);

                    return (
                      <div
                        key={seller.uid}
                        className="rounded-[18px] bg-[#F7F8FA] border border-[#EFEFF4] p-3.5 flex items-center justify-between gap-3"
                      >
                        {/* Left: Avatar + Online Badge */}
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative shrink-0 pb-1.5">
                            <UserAvatar
                              name={displayName}
                              avatarUrl={avatarUrl}
                              vipTier={liveProfile?.vipTier || 0}
                              isOnline={false}
                              size="lg"
                            />
                            <span
                              className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-bold leading-none whitespace-nowrap shadow-xs ${
                                isOnline
                                  ? 'bg-[#65C435] text-white'
                                  : 'bg-[#D6D6E0] text-[#555566]'
                              }`}
                            >
                              {isOnline ? 'Online' : 'Offline'}
                            </span>
                          </div>

                          {/* Center: Name, SID Crest Badge, Real Order Count */}
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5E5EE] text-[10px] font-extrabold text-[#555566] shrink-0">
                                {formatCountryFlag(seller.country)}
                              </span>
                              <p className="text-[15px] font-extrabold text-[#1A1A24] truncate">
                                {displayName}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-l-full bg-gradient-to-r from-[#F59E0B] via-[#FBBF24] to-[#D97706] text-[10px] font-black text-[#2B1400] tracking-tight shadow-xs">
                                SID
                              </span>
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-r-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#A855F7] text-[10px] font-extrabold text-white tracking-wide uppercase shadow-xs">
                                {seller.badgeLabel}
                              </span>
                            </div>

                            <p className="text-[12px] text-[#8E8E9E] font-medium truncate">
                              Orders:{' '}
                              <span className="font-mono tabular-nums text-[#5E5E70] font-semibold">
                                {(seller.ordersCompleted || 0).toLocaleString()}
                              </span>{' '}
                              · ID: <span className="font-mono">{seller.sellerCode}</span>
                            </p>
                          </div>
                        </div>

                        {/* Right: Chat + Optional WhatsApp Buttons */}
                        <div className="flex flex-col gap-2 shrink-0 w-[104px]">
                          {isSelf ? (
                            <span className="min-h-[34px] px-2 rounded-full bg-[#FFF2B2] text-[#7A5400] text-[11px] font-extrabold flex items-center justify-center text-center">
                              Your ID
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={chatBusyUid === seller.uid}
                              onClick={() => void handleChatWithSeller(seller)}
                              className="w-full min-h-[36px] rounded-full bg-[#FFE01B] hover:bg-[#F5D200] active:scale-[0.98] text-[#1D1A0C] text-[13px] font-extrabold flex items-center justify-center gap-1 transition disabled:opacity-50 shadow-xs"
                            >
                              {chatBusyUid === seller.uid ? '...' : 'Chat'}
                            </button>
                          )}

                          {hasWhatsapp && (
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedWhatsapp(false);
                                setWhatsappSeller(seller);
                              }}
                              className="w-full min-h-[36px] rounded-full bg-[#68BE36] hover:bg-[#5AAD2B] active:scale-[0.98] text-white text-[13px] font-extrabold flex items-center justify-center transition shadow-xs"
                            >
                              WhatsApp
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                </div>
                </>
              )}
            </section>
          </>
        ) : (
          /* ==================== COIN EXCHANGE TAB (ONLY EXCHANGE OPTION) ==================== */
          <div className="space-y-4">
            <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#C084FC] p-5 text-white shadow-[0_10px_28px_-10px_rgba(124,58,237,0.55)]">
              <div className="relative z-10 flex items-start justify-between">
                <div className="space-y-2 pt-1">
                  <p className="text-[15px] font-medium text-white/95">My Diamonds</p>
                  <p className="font-mono tabular-nums text-[38px] leading-none font-extrabold tracking-tight text-white">
                    {userPrivate.diamondBalance.toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRecordFilter('diamond');
                    setShowRecord(true);
                  }}
                  className="min-h-[30px] px-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-[12px] font-semibold text-white flex items-center gap-0.5 transition"
                >
                  <span>History</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <Gem className="pointer-events-none absolute -right-2 -bottom-4 w-32 h-32 text-white/15" />
            </section>

            {/* Exchange diamonds to coins CTA */}
            {gatewaySettings.diamondExchangeEnabled ? (
              <button
                type="button"
                onClick={() => setShowDiamondExchange(true)}
                className="w-full rounded-[16px] bg-gradient-to-r from-[#FFE01B] via-[#FACC15] to-[#F59E0B] hover:brightness-105 px-4 py-4 flex items-center justify-between text-[#1A1608] shadow-sm active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/85 text-[#D97706] flex items-center justify-center shadow-xs shrink-0">
                    <ArrowRightLeft className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-[15px] font-extrabold leading-tight">
                      Exchange diamonds to coins
                    </p>
                    <p className="text-[11px] font-semibold text-[#5C2D00] mt-0.5">
                      Convert Diamonds to Coins ({gatewaySettings.diamondToCoinPercent}% rate)
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#1A1608] shrink-0" />
              </button>
            ) : (
              <div className="rounded-2xl bg-[#F7F8FA] border border-[#EFEFF4] p-4 text-center text-xs font-semibold text-[#6E6E80]">
                Coin Exchange is currently paused by Admin.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Safe In-App WhatsApp Contact Modal (no window.open) */}
      {whatsappSeller && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setWhatsappSeller(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#68BE36]/15 text-[#49961D] flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#1A1A24]">
                    {whatsappSeller.displayName}
                  </h3>
                  <p className="text-xs text-[#7E7E90] font-mono">
                    Official Seller · {whatsappSeller.sellerCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappSeller(null)}
                className="w-8 h-8 rounded-full bg-[#F3F4F6] text-[#555566] flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F7F8FA] border border-[#ECECF2] p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-[#8A8A9C]">WhatsApp Contact</p>
                <p className="font-mono text-base font-bold text-[#1A1A24]">
                  +{whatsappSeller.whatsappNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyWhatsapp(whatsappSeller.whatsappNumber)}
                className="min-h-[36px] px-3 rounded-xl bg-white border border-[#E2E2EC] text-xs font-bold text-[#1A1A24] flex items-center gap-1"
              >
                {copiedWhatsapp ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {whatsappSeller.uid !== profile.uid && (
                <button
                  type="button"
                  onClick={() => {
                    const target = whatsappSeller;
                    setWhatsappSeller(null);
                    void handleChatWithSeller(target);
                  }}
                  className="min-h-[42px] rounded-full bg-[#FFE01B] hover:bg-[#F5D200] text-[#1A1608] text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  In-App Chat
                </button>
              )}
              <a
                href={`https://wa.me/${whatsappSeller.whatsappNumber}?text=${encodeURIComponent(
                  `Hi ${whatsappSeller.displayName} (${whatsappSeller.sellerCode}), my ID is ${formatDisplayId(profile.yariId)}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[42px] rounded-full bg-[#68BE36] hover:bg-[#5AAD2B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                  whatsappSeller.uid === profile.uid ? 'col-span-2' : ''
                }`}
              >
                <span>Open WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
