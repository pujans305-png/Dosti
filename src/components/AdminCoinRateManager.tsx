import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Coins,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Store,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  adminSaveCoinRateSettings,
  buildCoinRatePackages,
  DEFAULT_COIN_RATE_SETTINGS,
  formatCompactMillionLabel,
  formatIndianCoinLabel,
} from '../lib/firestoreService';
import type { CoinRateSettings } from '../types/yari';

interface AdminCoinRateManagerProps {
  onFlash: (msg: string) => void;
}

type CoinRateForm = Omit<CoinRateSettings, 'id' | 'updatedAt'>;

interface PackKeySet {
  index: 1 | 2 | 3 | 4 | 5;
  label: string;
  inrKey: 'p1Inr' | 'p2Inr' | 'p3Inr' | 'p4Inr' | 'p5Inr';
  coinsKey: 'p1Coins' | 'p2Coins' | 'p3Coins' | 'p4Coins' | 'p5Coins';
  sellerKey: 'p1SellerCoins' | 'p2SellerCoins' | 'p3SellerCoins' | 'p4SellerCoins' | 'p5SellerCoins';
  tagKey: 'p1Tag' | 'p2Tag' | 'p3Tag' | 'p4Tag' | 'p5Tag';
}

const PACK_KEYS: PackKeySet[] = [
  { index: 1, label: 'Pack 1 (Starter)', inrKey: 'p1Inr', coinsKey: 'p1Coins', sellerKey: 'p1SellerCoins', tagKey: 'p1Tag' },
  { index: 2, label: 'Pack 2 (Standard)', inrKey: 'p2Inr', coinsKey: 'p2Coins', sellerKey: 'p2SellerCoins', tagKey: 'p2Tag' },
  { index: 3, label: 'Pack 3 (Popular)', inrKey: 'p3Inr', coinsKey: 'p3Coins', sellerKey: 'p3SellerCoins', tagKey: 'p3Tag' },
  { index: 4, label: 'Pack 4 (Pro)', inrKey: 'p4Inr', coinsKey: 'p4Coins', sellerKey: 'p4SellerCoins', tagKey: 'p4Tag' },
  { index: 5, label: 'Pack 5 (VIP Bulk)', inrKey: 'p5Inr', coinsKey: 'p5Coins', sellerKey: 'p5SellerCoins', tagKey: 'p5Tag' },
];

const RATE_PRESETS: { label: string; sub: string; basePriceInr: number; coinsPerBase: number; sellerBonusPercent: number }[] = [
  { label: '₹100 = 1M', sub: 'Compact Economy', basePriceInr: 100, coinsPerBase: 1_000_000, sellerBonusPercent: 10 },
  { label: '₹100 = 10M (1 Cr)', sub: 'Default DOSTI Rate', basePriceInr: 100, coinsPerBase: 10_000_000, sellerBonusPercent: 10 },
  { label: '₹100 = 25M (2.5 Cr)', sub: '2.5x Promo Rate', basePriceInr: 100, coinsPerBase: 25_000_000, sellerBonusPercent: 10 },
  { label: '₹100 = 50M (5 Cr)', sub: '5x Mega Promo', basePriceInr: 100, coinsPerBase: 50_000_000, sellerBonusPercent: 10 },
  { label: '₹100 = 100M (10 Cr)', sub: '10x Festival Offer', basePriceInr: 100, coinsPerBase: 100_000_000, sellerBonusPercent: 15 },
];

function scaleFormPacks(
  current: CoinRateForm,
  basePriceInr: number,
  coinsPerBase: number,
  sellerBonusPercent: number
): CoinRateForm {
  const safeBasePrice = Math.max(1, Math.floor(basePriceInr || 100));
  const safeCoinsPerBase = Math.max(100, Math.floor(coinsPerBase || 100));
  const safeBonus = Math.max(0, Math.min(200, Math.floor(sellerBonusPercent || 0)));

  const next: CoinRateForm = {
    ...current,
    basePriceInr: safeBasePrice,
    coinsPerBase: safeCoinsPerBase,
    sellerBonusPercent: safeBonus,
  };

  for (const pk of PACK_KEYS) {
    const packInr = Math.max(1, Math.floor(next[pk.inrKey] || 100));
    const scaledCoins = Math.max(100, Math.round((packInr / safeBasePrice) * safeCoinsPerBase));
    const scaledSeller = Math.max(
      scaledCoins,
      Math.round(scaledCoins * (1 + safeBonus / 100))
    );
    next[pk.coinsKey] = scaledCoins;
    next[pk.sellerKey] = scaledSeller;
  }

  return next;
}

export function AdminCoinRateManager({ onFlash }: AdminCoinRateManagerProps) {
  const [form, setForm] = useState<CoinRateForm>({ ...DEFAULT_COIN_RATE_SETTINGS });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoScaleOnMasterEdit, setAutoScaleOnMasterEdit] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'app_config', 'coin_rates'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<CoinRateSettings>;
          setForm({
            ...DEFAULT_COIN_RATE_SETTINGS,
            currencySymbol: data.currencySymbol ?? DEFAULT_COIN_RATE_SETTINGS.currencySymbol,
            basePriceInr: data.basePriceInr ?? DEFAULT_COIN_RATE_SETTINGS.basePriceInr,
            coinsPerBase: data.coinsPerBase ?? DEFAULT_COIN_RATE_SETTINGS.coinsPerBase,
            sellerBonusPercent: data.sellerBonusPercent ?? DEFAULT_COIN_RATE_SETTINGS.sellerBonusPercent,
            rateHeadline: data.rateHeadline ?? DEFAULT_COIN_RATE_SETTINGS.rateHeadline,
            p1Inr: data.p1Inr ?? DEFAULT_COIN_RATE_SETTINGS.p1Inr,
            p1Coins: data.p1Coins ?? DEFAULT_COIN_RATE_SETTINGS.p1Coins,
            p1SellerCoins: data.p1SellerCoins ?? DEFAULT_COIN_RATE_SETTINGS.p1SellerCoins,
            p1Tag: data.p1Tag ?? DEFAULT_COIN_RATE_SETTINGS.p1Tag,
            p2Inr: data.p2Inr ?? DEFAULT_COIN_RATE_SETTINGS.p2Inr,
            p2Coins: data.p2Coins ?? DEFAULT_COIN_RATE_SETTINGS.p2Coins,
            p2SellerCoins: data.p2SellerCoins ?? DEFAULT_COIN_RATE_SETTINGS.p2SellerCoins,
            p2Tag: data.p2Tag ?? DEFAULT_COIN_RATE_SETTINGS.p2Tag,
            p3Inr: data.p3Inr ?? DEFAULT_COIN_RATE_SETTINGS.p3Inr,
            p3Coins: data.p3Coins ?? DEFAULT_COIN_RATE_SETTINGS.p3Coins,
            p3SellerCoins: data.p3SellerCoins ?? DEFAULT_COIN_RATE_SETTINGS.p3SellerCoins,
            p3Tag: data.p3Tag ?? DEFAULT_COIN_RATE_SETTINGS.p3Tag,
            p4Inr: data.p4Inr ?? DEFAULT_COIN_RATE_SETTINGS.p4Inr,
            p4Coins: data.p4Coins ?? DEFAULT_COIN_RATE_SETTINGS.p4Coins,
            p4SellerCoins: data.p4SellerCoins ?? DEFAULT_COIN_RATE_SETTINGS.p4SellerCoins,
            p4Tag: data.p4Tag ?? DEFAULT_COIN_RATE_SETTINGS.p4Tag,
            p5Inr: data.p5Inr ?? DEFAULT_COIN_RATE_SETTINGS.p5Inr,
            p5Coins: data.p5Coins ?? DEFAULT_COIN_RATE_SETTINGS.p5Coins,
            p5SellerCoins: data.p5SellerCoins ?? DEFAULT_COIN_RATE_SETTINGS.p5SellerCoins,
            p5Tag: data.p5Tag ?? DEFAULT_COIN_RATE_SETTINGS.p5Tag,
          });
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const previewPackages = useMemo(() => buildCoinRatePackages(form), [form]);

  const applyMasterDelta = (deltaCoins: number) => {
    setForm((prev) => {
      const nextCoins = Math.max(100, Math.min(100_000_000_000, prev.coinsPerBase + deltaCoins));
      if (autoScaleOnMasterEdit) {
        return scaleFormPacks(prev, prev.basePriceInr, nextCoins, prev.sellerBonusPercent);
      }
      return { ...prev, coinsPerBase: nextCoins };
    });
  };

  const handleMasterCoinsChange = (raw: string) => {
    const num = Math.max(0, Math.floor(Number(raw) || 0));
    setForm((prev) => {
      if (autoScaleOnMasterEdit && num >= 100) {
        return scaleFormPacks(prev, prev.basePriceInr, num, prev.sellerBonusPercent);
      }
      return { ...prev, coinsPerBase: num };
    });
  };

  const handleMasterPriceChange = (raw: string) => {
    const num = Math.max(1, Math.floor(Number(raw) || 1));
    setForm((prev) => {
      if (autoScaleOnMasterEdit) {
        return scaleFormPacks(prev, num, prev.coinsPerBase, prev.sellerBonusPercent);
      }
      return { ...prev, basePriceInr: num };
    });
  };

  const handleSellerBonusChange = (bonusPct: number) => {
    const clamped = Math.max(0, Math.min(200, Math.floor(bonusPct || 0)));
    setForm((prev) => {
      if (autoScaleOnMasterEdit) {
        return scaleFormPacks(prev, prev.basePriceInr, prev.coinsPerBase, clamped);
      }
      return { ...prev, sellerBonusPercent: clamped };
    });
  };

  const handleAutoScaleNow = () => {
    setForm((prev) =>
      scaleFormPacks(prev, prev.basePriceInr, prev.coinsPerBase, prev.sellerBonusPercent)
    );
    onFlash('All 5 recharge packs auto-scaled to match your master Coin Rate.');
  };

  const handleResetDefaults = () => {
    setForm({ ...DEFAULT_COIN_RATE_SETTINGS });
    onFlash('Loaded default rate (₹100 = 10M Coins · SVIP 1 = ₹800 = 80M). Tap Save to publish.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveCoinRateSettings(form);
      onFlash(
        `Live Coin Rate saved: ${form.currencySymbol}${form.basePriceInr.toLocaleString()} = ${form.coinsPerBase.toLocaleString()} Coins (${formatIndianCoinLabel(form.coinsPerBase)})!`
      );
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to save Coin Rate settings.');
    } finally {
      setSaving(false);
    }
  };

  const sym = (form.currencySymbol || '₹').trim() || '₹';

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* HEADER + MASTER RATE SUMMARY */}
      <div className="rounded-3xl bg-gradient-to-br from-[#23190B] via-[#15101F] to-[#0E0B16] border border-[#D4AF37]/35 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[11px] font-bold text-[#FDE047]">
              <Coins className="w-3.5 h-3.5" />
              <span>Live Coin Rate &amp; Package Balance Control</span>
            </div>
            <h2 className="text-lg font-extrabold text-white">
              Coin Rate Control ({sym}{form.basePriceInr.toLocaleString()} = {formatCompactMillionLabel(form.coinsPerBase)} Coins)
            </h2>
            <p className="text-xs text-[#B8AED0]">
              Increase or decrease how many Coins users get per {sym}{form.basePriceInr}. Updates Wallet packages, Official Seller quick-transfer chips &amp; Level guide instantly for all users.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#D8D2E8] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Default (10M)</span>
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Live Rate'}</span>
            </button>
          </div>
        </div>

        {/* MASTER RATE INPUTS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0B0913] border border-white/10 p-3.5 space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#B8AED0]">
              Currency &amp; Base Price
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={6}
                value={form.currencySymbol}
                onChange={(e) => setForm((p) => ({ ...p, currencySymbol: e.target.value }))}
                aria-label="Currency symbol"
                className="w-14 min-h-[44px] px-2.5 rounded-xl bg-[#141022] border border-white/10 text-center text-base font-extrabold text-[#FDE047]"
              />
              <input
                type="number"
                min={1}
                max={1_000_000}
                value={form.basePriceInr}
                onChange={(e) => handleMasterPriceChange(e.target.value)}
                aria-label="Base price amount"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#141022] border border-white/10 text-base font-mono font-extrabold text-white"
              />
            </div>
            <p className="text-[11px] text-[#8E84A8]">Usually ₹100 base rate</p>
          </div>

          <div className="rounded-2xl bg-[#0B0913] border border-[#D4AF37]/40 p-3.5 space-y-2 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                Coins Given per {sym}{form.basePriceInr.toLocaleString()}
              </label>
              <span className="text-xs font-extrabold font-mono text-emerald-300">
                = {formatIndianCoinLabel(form.coinsPerBase)} ({formatCompactMillionLabel(form.coinsPerBase)})
              </span>
            </div>
            <input
              type="number"
              min={100}
              max={100_000_000_000}
              step={100_000}
              value={form.coinsPerBase}
              onChange={(e) => handleMasterCoinsChange(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141022] border border-[#D4AF37]/40 text-lg font-mono font-black text-[#FDE047]"
            />
            {/* 1-TAP INCREASE / DECREASE BUTTONS */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => applyMasterDelta(-10_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-[11px] font-mono font-extrabold text-rose-200 flex items-center gap-1"
              >
                <TrendingDown className="w-3 h-3" /> -10M
              </button>
              <button
                type="button"
                onClick={() => applyMasterDelta(-5_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-[11px] font-mono font-extrabold text-rose-200 flex items-center gap-1"
              >
                <Minus className="w-3 h-3" /> 5M
              </button>
              <button
                type="button"
                onClick={() => applyMasterDelta(-1_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-[11px] font-mono font-extrabold text-rose-200 flex items-center gap-1"
              >
                <Minus className="w-3 h-3" /> 1M
              </button>
              <button
                type="button"
                onClick={() => applyMasterDelta(1_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-mono font-extrabold text-emerald-200 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> 1M
              </button>
              <button
                type="button"
                onClick={() => applyMasterDelta(5_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-mono font-extrabold text-emerald-200 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> 5M
              </button>
              <button
                type="button"
                onClick={() => applyMasterDelta(10_000_000)}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-mono font-extrabold text-emerald-200 flex items-center gap-1"
              >
                <TrendingUp className="w-3 h-3" /> +10M
              </button>
            </div>
          </div>
        </div>

        {/* 1-TAP RATE PRESETS */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#D8D2E8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
              <span>1-Tap Coin Rate Presets</span>
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-[#C7BFD9] cursor-pointer">
              <input
                type="checkbox"
                checked={autoScaleOnMasterEdit}
                onChange={(e) => setAutoScaleOnMasterEdit(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4 rounded"
              />
              <span>Auto-scale all 5 packs when base rate changes</span>
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {RATE_PRESETS.map((preset) => {
              const isSelected =
                form.basePriceInr === preset.basePriceInr &&
                form.coinsPerBase === preset.coinsPerBase;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setForm((prev) =>
                      scaleFormPacks(
                        prev,
                        preset.basePriceInr,
                        preset.coinsPerBase,
                        preset.sellerBonusPercent
                      )
                    )
                  }
                  className={`p-2.5 rounded-2xl border text-left transition ${
                    isSelected
                      ? 'bg-[#D4AF37]/20 border-[#FDE047] text-white'
                      : 'bg-[#0B0913] border-white/10 hover:border-white/25 text-[#D8D2E8]'
                  }`}
                >
                  <p className="text-xs font-extrabold font-mono text-[#FDE047]">{preset.label}</p>
                  <p className="text-[10px] text-[#9C92B3] mt-0.5">{preset.sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* OFFICIAL SELLER BONUS % & HEADLINE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-2xl bg-[#0B0913] border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#D8D2E8] flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-400" />
                <span>Official Seller Extra Bonus (%)</span>
              </label>
              <span className="text-xs font-mono font-extrabold text-emerald-300">
                +{form.sellerBonusPercent}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={200}
                value={form.sellerBonusPercent}
                onChange={(e) => handleSellerBonusChange(Number(e.target.value))}
                className="w-24 min-h-[38px] px-3 rounded-xl bg-[#141022] border border-white/10 text-sm font-mono font-bold text-white"
              />
              <div className="flex flex-wrap gap-1.5">
                {[0, 5, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleSellerBonusChange(pct)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono font-bold border ${
                      form.sellerBonusPercent === pct
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-white/[0.05] border-white/10 text-[#B8AED0]'
                    }`}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0913] border border-white/10 p-3.5 space-y-2">
            <label className="text-xs font-bold text-[#D8D2E8]">
              Wallet Rate Label / Notice
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.rateHeadline}
              onChange={(e) => setForm((p) => ({ ...p, rateHeadline: e.target.value }))}
              placeholder="Official DOSTI Coin Rate · Instant Credit"
              className="w-full min-h-[38px] px-3 rounded-xl bg-[#141022] border border-white/10 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleAutoScaleNow}
              className="min-h-[32px] px-3 rounded-lg bg-[#7C3AED]/25 hover:bg-[#7C3AED]/35 border border-[#A78BFA]/35 text-[11px] font-bold text-[#DDD6FE] inline-flex items-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Recalculate All 5 Packs from Base Rate</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 RECHARGE PACKAGES FINE-TUNING EDITOR */}
      <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">
              Customize All 5 Wallet Recharge Packs
            </h3>
            <p className="text-xs text-[#9C92B3]">
              Fine-tune each pack&apos;s price, coin amount, seller bonus coins, and badge tag individually.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {PACK_KEYS.map((pk) => {
            const packInr = form[pk.inrKey];
            const packCoins = form[pk.coinsKey];
            const packSeller = form[pk.sellerKey];
            const packTag = form[pk.tagKey];
            const extraPct =
              packCoins > 0 ? Math.max(0, Math.round(((packSeller - packCoins) / packCoins) * 100)) : 0;

            return (
              <div
                key={pk.index}
                className="rounded-2xl bg-[#0B0913] border border-white/10 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#FDE047]">{pk.label}</span>
                  <span className="text-[11px] font-mono font-bold text-emerald-300">
                    {formatIndianCoinLabel(packCoins)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#9C92B3]">Price ({sym})</label>
                    <input
                      type="number"
                      min={1}
                      max={10_000_000}
                      value={packInr}
                      onChange={(e) => {
                        const nextInr = Math.max(1, Math.floor(Number(e.target.value) || 1));
                        setForm((prev) => {
                          if (!autoScaleOnMasterEdit) {
                            return { ...prev, [pk.inrKey]: nextInr };
                          }
                          const scaledCoins = Math.max(
                            100,
                            Math.round((nextInr / Math.max(1, prev.basePriceInr)) * prev.coinsPerBase)
                          );
                          const scaledSeller = Math.max(
                            scaledCoins,
                            Math.round(scaledCoins * (1 + prev.sellerBonusPercent / 100))
                          );
                          return {
                            ...prev,
                            [pk.inrKey]: nextInr,
                            [pk.coinsKey]: scaledCoins,
                            [pk.sellerKey]: scaledSeller,
                          };
                        });
                      }}
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#141022] border border-white/10 text-sm font-mono font-bold text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#9C92B3] flex items-center gap-1">
                      <Tag className="w-3 h-3" /> Badge Tag
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={packTag}
                      onChange={(e) => setForm((p) => ({ ...p, [pk.tagKey]: e.target.value }))}
                      placeholder="Optional"
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#141022] border border-white/10 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-[#9C92B3]">
                    <span>Base Coins</span>
                    <span className="font-mono text-[#F3D27A]">{formatCompactMillionLabel(packCoins)}</span>
                  </div>
                  <input
                    type="number"
                    min={100}
                    max={1_000_000_000_000}
                    value={packCoins}
                    onChange={(e) => {
                      const nextCoins = Math.max(100, Math.floor(Number(e.target.value) || 100));
                      setForm((prev) => ({
                        ...prev,
                        [pk.coinsKey]: nextCoins,
                        [pk.sellerKey]: Math.max(
                          nextCoins,
                          autoScaleOnMasterEdit
                            ? Math.round(nextCoins * (1 + prev.sellerBonusPercent / 100))
                            : prev[pk.sellerKey]
                        ),
                      }));
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#141022] border border-white/10 text-xs font-mono font-bold text-[#FDE047]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-[#9C92B3]">
                    <span>Seller Bonus Coins (+{extraPct}%)</span>
                    <span className="font-mono text-emerald-300">
                      {formatIndianCoinLabel(packSeller)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={packCoins}
                    max={1_000_000_000_000}
                    value={packSeller}
                    onChange={(e) => {
                      const nextSeller = Math.max(
                        packCoins,
                        Math.floor(Number(e.target.value) || packCoins)
                      );
                      setForm((prev) => ({ ...prev, [pk.sellerKey]: nextSeller }));
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#141022] border border-emerald-500/25 text-xs font-mono font-bold text-emerald-300"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* LIVE USER WALLET PREVIEW */}
      <div className="rounded-3xl bg-[#FFFDF7] border-2 border-[#F5D061] p-4 sm:p-5 space-y-3 text-[#1A1A24]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A5B00]">
              Live Wallet Preview (What Users See)
            </p>
            <p className="text-xs font-semibold text-[#5E5238]">
              {form.rateHeadline || 'Official DOSTI Coin Rate'}
            </p>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-[#FFF7E0] border border-[#F5D061] text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#9A5B00]">
              Official Coin Rate
            </p>
            <p className="text-xs sm:text-sm font-extrabold text-[#1A1A24] font-mono tabular-nums">
              {sym}{form.basePriceInr.toLocaleString()} = {form.coinsPerBase.toLocaleString()} Coins{' '}
              <span className="text-[#D97706]">({formatIndianCoinLabel(form.coinsPerBase)})</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {previewPackages.map((pack) => (
            <div
              key={pack.id}
              className="relative rounded-2xl bg-white border border-[#EFE3BA] p-2.5 text-left"
            >
              {pack.tag && (
                <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#FF4D4F] text-[9px] font-extrabold text-white leading-none">
                  {pack.tag}
                </span>
              )}
              <p className="font-mono tabular-nums text-[15px] font-black text-[#1A1A24]">
                {sym}{pack.inr.toLocaleString()}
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
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM SAVE BAR */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || loading}
          className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Publishing Live Coin Rates...' : 'Save & Publish Live Coin Rates'}</span>
        </button>
      </div>
    </form>
  );
}
