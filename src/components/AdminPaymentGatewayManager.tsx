import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  CreditCard,
  Gem,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  adminApprovePaymentOrder,
  adminRejectPaymentOrder,
  adminSavePaymentGatewaySettings,
  buildDiamondExchangeTiers,
  DEFAULT_PAYMENT_GATEWAY_SETTINGS,
  formatIndianCoinLabel,
} from '../lib/firestoreService';
import { formatDisplayId } from '../lib/crypto';
import type {
  PaymentGatewaySettings,
  PaymentOrder,
  PublicProfile,
} from '../types/yari';

interface AdminPaymentGatewayManagerProps {
  adminProfile: PublicProfile;
  onFlash: (msg: string) => void;
}

export function AdminPaymentGatewayManager({
  adminProfile,
  onFlash,
}: AdminPaymentGatewayManagerProps) {
  const [form, setForm] = useState<Omit<PaymentGatewaySettings, 'id' | 'updatedAt'>>(
    DEFAULT_PAYMENT_GATEWAY_SETTINGS
  );
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [saving, setSaving] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<'all' | 'submitted' | 'pending' | 'completed' | 'rejected'>('all');
  const [razorpayServerReady, setRazorpayServerReady] = useState(false);

  useEffect(() => {
    const unsubCfg = onSnapshot(
      doc(db, 'app_config', 'payment_gateway'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PaymentGatewaySettings>;
          setForm({
            ...DEFAULT_PAYMENT_GATEWAY_SETTINGS,
            ...data,
          });
        }
      },
      () => undefined
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'payment_orders'), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PaymentOrder)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setOrders(list);
      },
      () => setOrders([])
    );

    return () => {
      unsubCfg();
      unsubOrders();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const checkServerGateway = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const resp = await fetch('/api/payments/config', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok || cancelled) return;
        const body = (await resp.json()) as { razorpayConfigured?: boolean };
        if (!cancelled) {
          setRazorpayServerReady(Boolean(body.razorpayConfigured));
        }
      } catch {
        // Ignore transient status fetch issues
      }
    };
    void checkServerGateway();
    return () => {
      cancelled = true;
    };
  }, []);

  const diamondTiersPreview = useMemo(
    () => buildDiamondExchangeTiers(form.diamondToCoinPercent),
    [form.diamondToCoinPercent]
  );

  const pendingReviewCount = useMemo(
    () => orders.filter((o) => o.status === 'submitted' || o.status === 'pending').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSavePaymentGatewaySettings({
        ...form,
        mode: 'razorpay_server',
        merchantUpiId: '',
        customQrImageUrl: '',
        useCustomQr: false,
        qrNote: '',
        enablePhonePe: false,
        enablePaytm: false,
        enableGpay: false,
        enableOtherUpi: false,
      });
      onFlash('Payment Gateway & Diamond Exchange settings saved live!');
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to save payment gateway settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveOrder = async (order: PaymentOrder) => {
    setBusyOrderId(order.id);
    try {
      const res = await adminApprovePaymentOrder({
        adminProfile,
        order,
      });
      onFlash(
        `Credited +${order.totalCoins.toLocaleString()} coins to ${order.userName} (Order ${order.orderCode})${
          res.autoUnlockedVipTier > 0 ? ` + Auto SVIP ${res.autoUnlockedVipTier}!` : '.'
        }`
      );
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to approve order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRejectOrder = async (order: PaymentOrder) => {
    setBusyOrderId(order.id);
    try {
      await adminRejectPaymentOrder({
        adminProfile,
        order,
        reason: 'Manual UPI/UTR disabled or payment unverified',
      });
      onFlash(`Order ${order.orderCode} marked as rejected.`);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to reject order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* CONFIGURATION PANEL */}
      <form
        onSubmit={handleSave}
        className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-[#D4AF37]/30 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#F3D27A]" />
              Online Payment Gateway &amp; Diamond Converter
            </h2>
            <p className="text-xs text-[#A59BBF] mt-1">
              Manual UPI / QR / UTR is permanently disabled to prevent scams. Only verified Razorpay checkout and Official Sellers are active.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
              form.enabled && razorpayServerReady
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : 'bg-white/5 border-white/15 text-[#9C92B3]'
            }`}
          >
            {form.enabled && razorpayServerReady ? 'Razorpay Active' : 'Official Seller Only'}
          </span>
        </div>

        {/* Verified Razorpay Gateway Toggle & Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <label className="p-3.5 rounded-2xl bg-[#0B0913] border border-white/10 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm font-bold text-white">Enable Verified Razorpay Checkout</p>
              <p className="text-[11px] text-[#9C92B3]">
                Shows automated signature-verified Razorpay option in Wallet (when server keys are set).
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-5 h-5 accent-[#F59E0B]"
            />
          </label>

          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
              razorpayServerReady
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-amber-500/10 border-amber-400/30 text-amber-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {razorpayServerReady
                  ? 'Razorpay Server Keys Active'
                  : 'Razorpay Server Keys Not Configured'}
              </p>
              <p className="text-[11px] opacity-85 mt-0.5">
                {razorpayServerReady
                  ? 'Automatic HMAC-SHA256 verification is active. Manual UPI/UTR is disabled.'
                  : 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment secrets to enable automated online checkout. Until then, users recharge safely via Official Sellers.'}
              </p>
            </div>
          </div>
        </div>

        {/* Display Name + Support + Bonus */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#D8D2E8] block">Merchant Display Name</label>
            <input
              type="text"
              maxLength={50}
              value={form.merchantName}
              onChange={(e) => setForm((prev) => ({ ...prev, merchantName: e.target.value }))}
              placeholder="DOSTI Official"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-white/15 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#D8D2E8] block">Support Email</label>
            <input
              type="email"
              maxLength={120}
              value={form.supportEmail}
              onChange={(e) => setForm((prev) => ({ ...prev, supportEmail: e.target.value }))}
              placeholder="support@dosti.app"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-white/15 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#D8D2E8] block">Online Bonus (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.onlineBonusPercent}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  onlineBonusPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-white/15 text-sm font-mono text-emerald-300"
            />
          </div>
        </div>

        {/* Diamond -> Coin Converter Rate */}
        <div className="p-4 rounded-2xl bg-[#1A1330]/80 border border-purple-400/25 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gem className="w-4 h-4 text-purple-300" />
              <h3 className="text-sm font-extrabold text-white">
                Diamonds → Coins Exchange Rate
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.diamondExchangeEnabled}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, diamondExchangeEnabled: e.target.checked }))
                }
                className="w-4 h-4 accent-purple-400"
              />
              Exchange Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="space-y-1">
              <label className="text-xs text-[#C8BFE0] block">
                Coins per 100 Diamonds (Default: 33 = 33%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.diamondToCoinPercent}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    diamondToCoinPercent: Math.max(1, Math.min(100, Number(e.target.value) || 33)),
                  }))
                }
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-purple-400/35 text-sm font-mono font-bold text-[#F3D27A]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {diamondTiersPreview.slice(0, 3).map((tier) => (
                <div
                  key={tier.diamonds}
                  className="p-2 rounded-xl bg-[#0B0913]/80 border border-white/10 text-center"
                >
                  <p className="text-[10px] text-purple-200 font-mono">
                    {formatIndianCoinLabel(tier.diamonds)} 💎
                  </p>
                  <p className="text-xs font-extrabold text-[#F3D27A] font-mono">
                    → {formatIndianCoinLabel(tier.coins)} 🪙
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] text-sm font-extrabold flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Settings...' : 'Save Gateway & Exchange Settings'}
          </button>
        </div>
      </form>

      {/* VERIFIED ONLINE PAYMENT ORDERS QUEUE */}
      <section className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-emerald-300" />
              Verified Online Orders Queue
              {pendingReviewCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-xs font-mono text-amber-300">
                  {pendingReviewCount} Pending
                </span>
              )}
            </h3>
            <p className="text-xs text-[#9C92B3] mt-0.5">
              Only cryptographically verified Razorpay orders can be credited. Legacy manual UPI/UTR orders are blocked.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'submitted', 'pending', 'completed', 'rejected'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setOrderFilter(status)}
                className={`min-h-[32px] px-3 rounded-xl text-xs font-bold capitalize ${
                  orderFilter === status
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-white/[0.06] text-[#B8AED0] hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#8E84A8] rounded-2xl bg-[#0B0913] border border-white/[0.06]">
            No online payment orders in this filter yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredOrders.map((order) => {
              const isBusy = busyOrderId === order.id;
              const isRazorpay =
                order.channel === 'razorpay' &&
                /^pay_[A-Za-z0-9]{10,32}$/.test(order.razorpayPaymentId || order.utr || '');
              const canApprove = order.status === 'submitted' && isRazorpay;

              return (
                <div
                  key={order.id}
                  className="p-3.5 rounded-2xl bg-[#0B0913] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold text-[#F3D27A]">
                        {order.orderCode}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase text-white">
                        {order.channel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          order.status === 'completed'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : order.status === 'submitted'
                              ? 'bg-amber-500/20 text-amber-300'
                              : order.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white truncate">
                      {order.userName}{' '}
                      <span className="font-mono text-xs text-[#9C92B3]">
                        (ID: {formatDisplayId(order.yariId)})
                      </span>
                    </p>
                    <p className="text-xs font-mono text-[#D8D2E8]">
                      ₹{order.amountInr.toLocaleString()} →{' '}
                      <span className="text-[#F3D27A] font-bold">
                        {order.totalCoins.toLocaleString()} Coins
                      </span>{' '}
                      {order.razorpayPaymentId && (
                        <span className="text-sky-300">· {order.razorpayPaymentId}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {order.status !== 'completed' && (
                      <>
                        {canApprove ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApproveOrder(order)}
                            className="min-h-[38px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-[#04140A] text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            Credit Verified Order
                          </button>
                        ) : (
                          <span className="px-2.5 py-1.5 rounded-xl bg-white/5 text-[11px] font-semibold text-[#9C92B3]">
                            {isRazorpay ? 'Awaiting Payment' : 'UPI Disabled · Reject'}
                          </span>
                        )}
                        {order.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRejectOrder(order)}
                            className="min-h-[38px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </>
                    )}
                    {order.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                        <Sparkles className="w-3.5 h-3.5" />
                        Credited
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

