import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Minus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_SVIP_SETTINGS,
  DEFAULT_VIP_TIERS,
  formatCompactCoins,
  subscribeLiveSvipSettings,
} from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import { adminAssignUserSvip, adminSaveSvipSettings } from '../lib/firestoreService';
import type { PublicProfile, SvipSettings } from '../types/yari';

interface AdminSvipManagerProps {
  adminProfile: PublicProfile;
  onFlash: (msg: string) => void;
}

type ThresholdField =
  | 'vipPlusThreshold'
  | 'svip1Threshold'
  | 'svip2Threshold'
  | 'svip3Threshold'
  | 'svip4Threshold'
  | 'svip5Threshold'
  | 'svip6Threshold'
  | 'svip7Threshold'
  | 'svip8Threshold'
  | 'svip9Threshold';

const THRESHOLD_ROWS: Array<{
  tier: number;
  key: ThresholdField;
  label: string;
  subtitle: string;
  accent: string;
}> = [
  {
    tier: 0,
    key: 'vipPlusThreshold',
    label: 'VIP+',
    subtitle: 'Entry VIP Tier',
    accent: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
  },
  ...DEFAULT_VIP_TIERS.map((spec) => ({
    tier: spec.tier,
    key: `svip${spec.tier}Threshold` as ThresholdField,
    label: `SVIP ${spec.tier}`,
    subtitle: `${spec.shortName} · ${spec.guardianName}`,
    accent:
      spec.tier >= 8
        ? 'text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-500/15'
        : spec.tier >= 6
          ? 'text-emerald-200 border-emerald-400/35 bg-emerald-500/10'
          : 'text-[#F3D27A] border-[#D4AF37]/35 bg-[#D4AF37]/10',
  })),
];

const BUDGET_PRESET: Omit<SvipSettings, 'id' | 'updatedAt'> = {
  vipPlusThreshold: 100_000,
  svip1Threshold: 500_000,
  svip2Threshold: 1_000_000,
  svip3Threshold: 2_000_000,
  svip4Threshold: 5_000_000,
  svip5Threshold: 10_000_000,
  svip6Threshold: 20_000_000,
  svip7Threshold: 35_000_000,
  svip8Threshold: 60_000_000,
  svip9Threshold: 100_000_000,
  validityDays: 30,
  autoUnlockOnRecharge: true,
  autoGrantBagItems: true,
  autoEquipOnUnlock: true,
};

const MEDIUM_PRESET: Omit<SvipSettings, 'id' | 'updatedAt'> = {
  vipPlusThreshold: 5_000_000,
  svip1Threshold: 10_000_000,
  svip2Threshold: 25_000_000,
  svip3Threshold: 50_000_000,
  svip4Threshold: 100_000_000,
  svip5Threshold: 200_000_000,
  svip6Threshold: 400_000_000,
  svip7Threshold: 700_000_000,
  svip8Threshold: 1_200_000_000,
  svip9Threshold: 2_000_000_000,
  validityDays: 30,
  autoUnlockOnRecharge: true,
  autoGrantBagItems: true,
  autoEquipOnUnlock: true,
};

export function AdminSvipManager({ adminProfile, onFlash }: AdminSvipManagerProps) {
  const [form, setForm] = useState<Omit<SvipSettings, 'id' | 'updatedAt'>>(() => ({
    ...DEFAULT_SVIP_SETTINGS,
  }));
  const [saving, setSaving] = useState(false);

  // Direct SVIP + Bag Assign tool
  const [targetIdInput, setTargetIdInput] = useState(() => formatDisplayId(adminProfile.yariId));
  const [assignTier, setAssignTier] = useState('6');
  const [assignDays, setAssignDays] = useState('30');
  const [syncMonthlyPoints, setSyncMonthlyPoints] = useState(true);
  const [assignBusy, setAssignBusy] = useState(false);

  useEffect(() => {
    return subscribeLiveSvipSettings((live) => {
      setForm({
        vipPlusThreshold: live.vipPlusThreshold,
        svip1Threshold: live.svip1Threshold,
        svip2Threshold: live.svip2Threshold,
        svip3Threshold: live.svip3Threshold,
        svip4Threshold: live.svip4Threshold,
        svip5Threshold: live.svip5Threshold,
        svip6Threshold: live.svip6Threshold,
        svip7Threshold: live.svip7Threshold,
        svip8Threshold: live.svip8Threshold,
        svip9Threshold: live.svip9Threshold,
        validityDays: live.validityDays,
        autoUnlockOnRecharge: live.autoUnlockOnRecharge,
        autoGrantBagItems: live.autoGrantBagItems,
        autoEquipOnUnlock: live.autoEquipOnUnlock,
      });
    });
  }, []);

  const scaleAllThresholds = (factor: number) => {
    setForm((prev) => {
      const scale = (v: number) => Math.max(100, Math.round((v * factor) / 100) * 100);
      return {
        ...prev,
        vipPlusThreshold: scale(prev.vipPlusThreshold),
        svip1Threshold: scale(prev.svip1Threshold),
        svip2Threshold: scale(prev.svip2Threshold),
        svip3Threshold: scale(prev.svip3Threshold),
        svip4Threshold: scale(prev.svip4Threshold),
        svip5Threshold: scale(prev.svip5Threshold),
        svip6Threshold: scale(prev.svip6Threshold),
        svip7Threshold: scale(prev.svip7Threshold),
        svip8Threshold: scale(prev.svip8Threshold),
        svip9Threshold: scale(prev.svip9Threshold),
      };
    });
  };

  const scaleSingleThreshold = (key: ThresholdField, factor: number) => {
    setForm((prev) => ({
      ...prev,
      [key]: Math.max(100, Math.round((prev[key] * factor) / 100) * 100),
    }));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveSvipSettings(form);
      onFlash(
        `Saved live SVIP 1–9 coin thresholds! SVIP 1 = ${formatCompactCoins(form.svip1Threshold)}, SVIP 6 = ${formatCompactCoins(form.svip6Threshold)}, SVIP 9 = ${formatCompactCoins(form.svip9Threshold)}.`
      );
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to save SVIP threshold settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPreset = async (
    label: string,
    preset: Omit<SvipSettings, 'id' | 'updatedAt'>
  ) => {
    setForm(preset);
    setSaving(true);
    try {
      await adminSaveSvipSettings(preset);
      onFlash(`Applied ${label} live for all users!`);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to apply preset.');
    } finally {
      setSaving(false);
    }
  };

  const handleDirectAssignSvip = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignBusy(true);
    try {
      const res = await adminAssignUserSvip({
        adminProfile,
        targetIdInput,
        vipTier: Number(assignTier),
        days: Number(assignDays) || form.validityDays || 30,
        syncMonthlyPointsToTier: syncMonthlyPoints,
      });
      onFlash(
        res.vipTier > 0
          ? `Activated SVIP ${res.vipTier} on ${res.targetProfile.displayName} (ID: ${formatDisplayId(res.targetProfile.yariId)}) & added ${res.grantedItemsCount} Rides/Frames to Bag!`
          : `Reset SVIP status for ${res.targetProfile.displayName} (ID: ${formatDisplayId(res.targetProfile.yariId)}).`
      );
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to assign SVIP tier.');
    } finally {
      setAssignBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Presets */}
      <div className="rounded-3xl bg-[#120F1C] border border-[#D4AF37]/30 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#F3D27A]" />
              SVIP 1–9 Dynamic Coin & Auto-Bag Control Panel
            </h2>
            <p className="text-xs text-[#A59BBF] mt-1">
              Increase or decrease recharge coin thresholds for VIP+ and SVIP 1–9. Recharges via Official Seller or Admin Coin Credit automatically unlock the matching SVIP tier and drop its Ride & Frame into the user&apos;s Bag.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleApplyPreset('Budget Mode (100K–100M)', BUDGET_PRESET)}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-bold text-emerald-200 disabled:opacity-50"
            >
              Budget (500K–100M)
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleApplyPreset('Medium Mode (10M–2B)', MEDIUM_PRESET)}
              className="min-h-[36px] px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-200 disabled:opacity-50"
            >
              Medium (10M–2B)
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const { id: _id, updatedAt: _u, ...rest } = DEFAULT_SVIP_SETTINGS;
                void handleApplyPreset('Official Default (80M–13.5B)', rest);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/40 text-xs font-bold text-[#F3D27A] flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Official Default
            </button>
          </div>
        </div>

        {/* Global Nudge & Automation Toggles */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#0B0913] border border-white/[0.08] p-4 space-y-2.5">
            <p className="text-xs font-bold text-[#F3D27A] flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              Bulk Adjust All Tier Coin Thresholds
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: '-50% Cut Half', factor: 0.5, cls: 'bg-rose-500/15 text-rose-200 border-rose-400/30' },
                { label: '-10% Lower', factor: 0.9, cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
                { label: '+10% Raise', factor: 1.1, cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' },
                { label: '+50% Boost', factor: 1.5, cls: 'bg-purple-500/20 text-purple-200 border-purple-400/35' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => scaleAllThresholds(btn.factor)}
                  className={`min-h-[34px] px-3 rounded-xl border text-xs font-bold transition hover:brightness-110 ${btn.cls}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 pt-1">
              <label className="text-xs text-[#B8AED0] shrink-0">SVIP Validity (Days):</label>
              <input
                type="number"
                min={1}
                max={3650}
                value={form.validityDays}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    validityDays: Math.max(1, Math.min(3650, Number(e.target.value) || 30)),
                  }))
                }
                className="w-24 min-h-[36px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0913] border border-white/[0.08] p-4 space-y-2.5">
            <p className="text-xs font-bold text-[#F3D27A] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Recharge &amp; Bag Automation Rules
            </p>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoUnlockOnRecharge}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, autoUnlockOnRecharge: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>Auto-unlock SVIP tier when user recharges coins</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoGrantBagItems}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, autoGrantBagItems: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>Automatically drop SVIP 1–N Entrance Rides &amp; Frames into Bag</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoEquipOnUnlock}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, autoEquipOnUnlock: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>Auto-equip unlocked Ride &amp; Frame (preserves Official Private Frames)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Thresholds Form */}
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {THRESHOLD_ROWS.map((row) => {
              const val = Number(form[row.key] || 0);
              return (
                <div
                  key={row.key}
                  className="rounded-2xl bg-[#0B0913] border border-white/[0.08] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${row.accent}`}
                      >
                        {row.label}
                      </span>
                      <span className="text-xs text-[#9C92B3] truncate">{row.subtitle}</span>
                      <span className="ml-auto text-xs font-mono font-bold text-[#F3D27A] shrink-0">
                        {formatCompactCoins(val)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => scaleSingleThreshold(row.key, 0.9)}
                        aria-label={`Decrease ${row.label} coins by 10%`}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.06] hover:bg-rose-500/20 text-rose-200 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={100}
                        max={10_000_000_000_000}
                        step={1000}
                        value={val}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            [row.key]: Math.max(100, Math.floor(Number(e.target.value) || 100)),
                          }))
                        }
                        className="flex-1 min-w-0 min-h-[36px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono font-bold text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                      <button
                        type="button"
                        onClick={() => scaleSingleThreshold(row.key, 1.1)}
                        aria-label={`Increase ${row.label} coins by 10%`}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.06] hover:bg-emerald-500/20 text-emerald-200 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] text-sm font-extrabold flex items-center gap-2 shadow-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Thresholds...' : 'Save Live SVIP 1–9 Thresholds'}
            </button>
          </div>
        </form>
      </div>

      {/* Quick Direct SVIP Grant + Bag Drop */}
      <form
        onSubmit={handleDirectAssignSvip}
        className="rounded-3xl bg-[#120F1C] border border-emerald-400/25 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-300" />
              Instant Grant SVIP 0–9 + Drop Ride &amp; Frame to User Bag
            </h3>
            <p className="text-xs text-[#9C92B3] mt-0.5">
              Assign any tier (including SVIP 6–9) directly to any DOSTI ID. All SVIP 1..Tier Entrance Rides &amp; Frames are automatically placed into their Bag.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-[#B8AED0]">Target DOSTI ID</label>
            <div className="relative flex items-center">
              <input
                type="text"
                required
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value)}
                placeholder="e.g. 334433"
                className="w-full min-h-[42px] pl-3.5 pr-16 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-[#F3D27A]"
              />
              <button
                type="button"
                onClick={() => setTargetIdInput(formatDisplayId(adminProfile.yariId))}
                className="absolute right-1.5 min-h-[30px] px-2.5 rounded-lg bg-[#D4AF37]/20 text-[#F3D27A] text-[11px] font-bold"
              >
                My ID
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#B8AED0]">SVIP Tier (0–9)</label>
            <select
              value={assignTier}
              onChange={(e) => setAssignTier(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
            >
              <option value="0">None (0)</option>
              {DEFAULT_VIP_TIERS.map((t) => (
                <option key={t.tier} value={String(t.tier)}>
                  SVIP {t.tier} · {t.shortName} ({t.guardianName})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#B8AED0]">Duration (Days)</label>
            <input
              type="number"
              min={1}
              max={3650}
              value={assignDays}
              onChange={(e) => setAssignDays(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#D8D2E8] cursor-pointer">
            <input
              type="checkbox"
              checked={syncMonthlyPoints}
              onChange={(e) => setSyncMonthlyPoints(e.target.checked)}
              className="w-4 h-4 accent-emerald-400"
            />
            <span>Sync user&apos;s monthly SVIP progress meter to match selected tier</span>
          </label>

          <button
            type="submit"
            disabled={assignBusy}
            className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-[#04150E] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {assignBusy ? (
              <span>Applying SVIP &amp; Bag...</span>
            ) : (
              <>
                <UserCheck className="w-4 h-4" />
                <span>Grant SVIP + Drop Bag Gear</span>
                <CheckCircle2 className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
