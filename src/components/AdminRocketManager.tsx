import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Minus,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  adminAdjustRoomRocket,
  adminSaveRocketSettings,
  buildRocketLevelConfigs,
  DEFAULT_ROCKET_SETTINGS,
  getRocketLevelConfig,
} from '../lib/firestoreService';
import { formatCompactCoins } from '../lib/roomGiftCatalog';
import type { PublicProfile, RocketEvent, RocketSettings, VoiceRoom } from '../types/yari';

interface AdminRocketManagerProps {
  adminProfile: PublicProfile;
  rooms: VoiceRoom[];
  onFlash: (msg: string) => void;
}

type RocketSettingsDraft = Omit<RocketSettings, 'id' | 'updatedAt'>;

const ROCKET_PRESETS: { label: string; desc: string; data: RocketSettingsDraft }[] = [
  {
    label: 'Standard (100M–1B)',
    desc: '10s timer · ₹100 = 50M default',
    data: { ...DEFAULT_ROCKET_SETTINGS, activeDurationSec: 10 },
  },
  {
    label: 'Fast Event (10M–100M)',
    desc: '10s timer · Quick busy rooms',
    data: {
      enabled: true,
      activeDurationSec: 10,
      lv1Name: 'Bronze Striker',
      lv1Target: 10_000_000,
      lv1LootPool: 2_000_000,
      lv1MinClaim: 50_000,
      lv1MaxClaim: 250_000,
      lv2Name: 'Silver Nova',
      lv2Target: 25_000_000,
      lv2LootPool: 5_000_000,
      lv2MinClaim: 100_000,
      lv2MaxClaim: 500_000,
      lv3Name: 'Golden Phoenix',
      lv3Target: 50_000_000,
      lv3LootPool: 10_000_000,
      lv3MinClaim: 250_000,
      lv3MaxClaim: 1_000_000,
      lv4Name: 'Amethyst Sovereign',
      lv4Target: 75_000_000,
      lv4LootPool: 15_000_000,
      lv4MinClaim: 500_000,
      lv4MaxClaim: 2_000_000,
      lv5Name: 'Mythic Emperor',
      lv5Target: 100_000_000,
      lv5LootPool: 20_000_000,
      lv5MinClaim: 1_000_000,
      lv5MaxClaim: 4_000_000,
    },
  },
  {
    label: 'Mini Promo (1M–10M)',
    desc: '10s timer · Starter rooms',
    data: {
      enabled: true,
      activeDurationSec: 10,
      lv1Name: 'Bronze Striker',
      lv1Target: 1_000_000,
      lv1LootPool: 200_000,
      lv1MinClaim: 10_000,
      lv1MaxClaim: 50_000,
      lv2Name: 'Silver Nova',
      lv2Target: 2_500_000,
      lv2LootPool: 500_000,
      lv2MinClaim: 25_000,
      lv2MaxClaim: 100_000,
      lv3Name: 'Golden Phoenix',
      lv3Target: 5_000_000,
      lv3LootPool: 1_000_000,
      lv3MinClaim: 50_000,
      lv3MaxClaim: 200_000,
      lv4Name: 'Amethyst Sovereign',
      lv4Target: 7_500_000,
      lv4LootPool: 1_500_000,
      lv4MinClaim: 75_000,
      lv4MaxClaim: 300_000,
      lv5Name: 'Mythic Emperor',
      lv5Target: 10_000_000,
      lv5LootPool: 2_000_000,
      lv5MinClaim: 100_000,
      lv5MaxClaim: 500_000,
    },
  },
  {
    label: 'Instant Test (100K–1M)',
    desc: '10s timer · Fast custom test',
    data: {
      enabled: true,
      activeDurationSec: 10,
      lv1Name: 'Bronze Striker',
      lv1Target: 100_000,
      lv1LootPool: 20_000,
      lv1MinClaim: 1_000,
      lv1MaxClaim: 5_000,
      lv2Name: 'Silver Nova',
      lv2Target: 250_000,
      lv2LootPool: 50_000,
      lv2MinClaim: 2_500,
      lv2MaxClaim: 10_000,
      lv3Name: 'Golden Phoenix',
      lv3Target: 500_000,
      lv3LootPool: 100_000,
      lv3MinClaim: 5_000,
      lv3MaxClaim: 20_000,
      lv4Name: 'Amethyst Sovereign',
      lv4Target: 750_000,
      lv4LootPool: 150_000,
      lv4MinClaim: 10_000,
      lv4MaxClaim: 35_000,
      lv5Name: 'Mythic Emperor',
      lv5Target: 1_000_000,
      lv5LootPool: 250_000,
      lv5MinClaim: 15_000,
      lv5MaxClaim: 60_000,
    },
  },
];

const QUICK_DURATION_OPTIONS = [10, 15, 30, 60, 120, 180] as const;

const QUICK_TARGET_PILLS = [
  { label: '100K', val: 100_000 },
  { label: '1M', val: 1_000_000 },
  { label: '10M', val: 10_000_000 },
  { label: '50M', val: 50_000_000 },
  { label: '100M', val: 100_000_000 },
] as const;

const LEVEL_KEYS: {
  lvl: 1 | 2 | 3 | 4 | 5;
  nameKey: keyof RocketSettingsDraft;
  targetKey: keyof RocketSettingsDraft;
  poolKey: keyof RocketSettingsDraft;
  minKey: keyof RocketSettingsDraft;
  maxKey: keyof RocketSettingsDraft;
}[] = [
  {
    lvl: 1,
    nameKey: 'lv1Name',
    targetKey: 'lv1Target',
    poolKey: 'lv1LootPool',
    minKey: 'lv1MinClaim',
    maxKey: 'lv1MaxClaim',
  },
  {
    lvl: 2,
    nameKey: 'lv2Name',
    targetKey: 'lv2Target',
    poolKey: 'lv2LootPool',
    minKey: 'lv2MinClaim',
    maxKey: 'lv2MaxClaim',
  },
  {
    lvl: 3,
    nameKey: 'lv3Name',
    targetKey: 'lv3Target',
    poolKey: 'lv3LootPool',
    minKey: 'lv3MinClaim',
    maxKey: 'lv3MaxClaim',
  },
  {
    lvl: 4,
    nameKey: 'lv4Name',
    targetKey: 'lv4Target',
    poolKey: 'lv4LootPool',
    minKey: 'lv4MinClaim',
    maxKey: 'lv4MaxClaim',
  },
  {
    lvl: 5,
    nameKey: 'lv5Name',
    targetKey: 'lv5Target',
    poolKey: 'lv5LootPool',
    minKey: 'lv5MinClaim',
    maxKey: 'lv5MaxClaim',
  },
];

function extractDraftFromSettings(data: RocketSettings): RocketSettingsDraft {
  return {
    enabled: data.enabled !== false,
    activeDurationSec: data.activeDurationSec ?? 10,
    lv1Name: data.lv1Name || DEFAULT_ROCKET_SETTINGS.lv1Name,
    lv1Target: data.lv1Target ?? DEFAULT_ROCKET_SETTINGS.lv1Target,
    lv1LootPool: data.lv1LootPool ?? DEFAULT_ROCKET_SETTINGS.lv1LootPool,
    lv1MinClaim: data.lv1MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv1MinClaim,
    lv1MaxClaim: data.lv1MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv1MaxClaim,
    lv2Name: data.lv2Name || DEFAULT_ROCKET_SETTINGS.lv2Name,
    lv2Target: data.lv2Target ?? DEFAULT_ROCKET_SETTINGS.lv2Target,
    lv2LootPool: data.lv2LootPool ?? DEFAULT_ROCKET_SETTINGS.lv2LootPool,
    lv2MinClaim: data.lv2MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv2MinClaim,
    lv2MaxClaim: data.lv2MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv2MaxClaim,
    lv3Name: data.lv3Name || DEFAULT_ROCKET_SETTINGS.lv3Name,
    lv3Target: data.lv3Target ?? DEFAULT_ROCKET_SETTINGS.lv3Target,
    lv3LootPool: data.lv3LootPool ?? DEFAULT_ROCKET_SETTINGS.lv3LootPool,
    lv3MinClaim: data.lv3MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv3MinClaim,
    lv3MaxClaim: data.lv3MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv3MaxClaim,
    lv4Name: data.lv4Name || DEFAULT_ROCKET_SETTINGS.lv4Name,
    lv4Target: data.lv4Target ?? DEFAULT_ROCKET_SETTINGS.lv4Target,
    lv4LootPool: data.lv4LootPool ?? DEFAULT_ROCKET_SETTINGS.lv4LootPool,
    lv4MinClaim: data.lv4MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv4MinClaim,
    lv4MaxClaim: data.lv4MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv4MaxClaim,
    lv5Name: data.lv5Name || DEFAULT_ROCKET_SETTINGS.lv5Name,
    lv5Target: data.lv5Target ?? DEFAULT_ROCKET_SETTINGS.lv5Target,
    lv5LootPool: data.lv5LootPool ?? DEFAULT_ROCKET_SETTINGS.lv5LootPool,
    lv5MinClaim: data.lv5MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv5MinClaim,
    lv5MaxClaim: data.lv5MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv5MaxClaim,
  };
}

export function AdminRocketManager({
  adminProfile,
  rooms,
  onFlash,
}: AdminRocketManagerProps) {
  const [draft, setDraft] = useState<RocketSettingsDraft>({ ...DEFAULT_ROCKET_SETTINGS });
  const [liveSettings, setLiveSettings] = useState<RocketSettings | null>(null);
  const [rockets, setRockets] = useState<RocketEvent[]>([]);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Manual Room Rocket Control State
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [roomLevel, setRoomLevel] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [roomFuelInput, setRoomFuelInput] = useState('0');
  const [roomBusyId, setRoomBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeRooms = rooms.filter((r) => r.status === 'active');

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    if (!selectedRoomId && activeRooms.length > 0) {
      setSelectedRoomId(activeRooms[0].id);
    }
  }, [activeRooms, selectedRoomId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'app_config', 'rocket_settings'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as RocketSettings;
          setLiveSettings(data);
          // Do not overwrite admin's unsaved edits while they are customizing fields
          if (!isDirtyRef.current) {
            setDraft(extractDraftFromSettings(data));
          }
        }
      },
      () => {
        // Default fallback already in state
      }
    );

    const unsubRockets = onSnapshot(
      query(collection(db, 'rocket_events'), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as RocketEvent)
          .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setRockets(list);
      },
      () => setRockets([])
    );

    return () => {
      unsubSettings();
      unsubRockets();
    };
  }, []);

  const notify = (type: 'success' | 'error', text: string) => {
    setStatusBanner({ type, text });
    onFlash(text);
  };

  const updateDraft = (updater: (prev: RocketSettingsDraft) => RocketSettingsDraft) => {
    setIsDirty(true);
    setDraft(updater);
  };

  const updateNum = (key: keyof RocketSettingsDraft, raw: string | number) => {
    const parsed = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9]/g, ''));
    updateDraft((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0,
    }));
  };

  const adjustTarget = (key: keyof RocketSettingsDraft, delta: number) => {
    updateDraft((prev) => {
      const current = Number(prev[key]) || 0;
      return { ...prev, [key]: Math.max(1_000, current + delta) };
    });
  };

  const applyTargetWithAutoLoot = (
    lk: (typeof LEVEL_KEYS)[number],
    newTarget: number
  ) => {
    const safeTarget = Math.max(1_000, Math.floor(newTarget));
    const autoPool = Math.max(1_000, Math.round(safeTarget * 0.2));
    const autoMin = Math.max(1_000, Math.round(autoPool * 0.025));
    const autoMax = Math.max(autoMin, Math.round(autoPool * 0.125));
    updateDraft((prev) => ({
      ...prev,
      [lk.targetKey]: safeTarget,
      [lk.poolKey]: autoPool,
      [lk.minKey]: autoMin,
      [lk.maxKey]: autoMax,
    }));
  };

  const saveDraftNow = async (nextDraft: RocketSettingsDraft, successLabel?: string) => {
    setSaving(true);
    setStatusBanner(null);
    try {
      const sanitized: RocketSettingsDraft = {
        ...nextDraft,
        activeDurationSec: Math.max(5, Math.min(1800, Math.floor(nextDraft.activeDurationSec || 10))),
      };
      await adminSaveRocketSettings(sanitized);
      setDraft(sanitized);
      setIsDirty(false);
      notify(
        'success',
        successLabel ||
          `Rocket settings LIVE! Timer: ${sanitized.activeDurationSec}s, Lv.1–Lv.5 updated for all rooms.`
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save Rocket settings.';
      notify('error', `Save failed: ${msg}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDraftNow(draft);
  };

  const handleQuickTimerSave = async (sec: number) => {
    const nextDraft: RocketSettingsDraft = { ...draft, activeDurationSec: sec };
    setDraft(nextDraft);
    await saveDraftNow(nextDraft, `Rocket timer instantly set to ${sec}s LIVE for all rooms!`);
  };

  const handleApplyPresetLive = async (preset: (typeof ROCKET_PRESETS)[number]) => {
    const nextDraft: RocketSettingsDraft = {
      ...preset.data,
      activeDurationSec: draft.activeDurationSec || 10,
    };
    setDraft(nextDraft);
    await saveDraftNow(
      nextDraft,
      `Applied "${preset.label}" (${nextDraft.activeDurationSec}s timer) LIVE!`
    );
  };

  const handleRoomControl = async (
    room: { id: string; title: string; roomNumber: string },
    level: 1 | 2 | 3 | 4 | 5,
    action: 'set_fuel' | 'force_launch' | 'reset',
    fuelCoins?: number
  ) => {
    setRoomBusyId(room.id);
    setStatusBanner(null);
    try {
      // If admin modified custom timer/targets and forgot to hit Save, save them first so room launch uses exact custom settings
      if (isDirty) {
        await adminSaveRocketSettings(draft);
        setIsDirty(false);
      }
      const effectiveSettings = draft;
      await adminAdjustRoomRocket({
        adminProfile,
        roomId: room.id,
        roomTitle: room.title,
        roomNumber: room.roomNumber,
        rocketLevel: level,
        action,
        fuelCoins,
        settings: effectiveSettings,
      });
      const sec = Math.max(5, Math.min(1800, effectiveSettings.activeDurationSec || 10));
      if (action === 'force_launch') {
        notify(
          'success',
          `Force-launched Lv.${level} Rocket in "${room.title}" for ${sec}s! Top Banner is LIVE!`
        );
      } else if (action === 'reset') {
        notify('success', `Reset Rocket to 0% (Lv.${level}) in "${room.title}".`);
      } else {
        notify(
          'success',
          `Updated "${room.title}" Rocket to Lv.${level} with ${formatCompactCoins(fuelCoins ?? 0)} fuel.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to adjust room Rocket.';
      notify('error', `Room Rocket action failed: ${msg}`);
    } finally {
      setRoomBusyId(null);
    }
  };

  const levelVisuals = buildRocketLevelConfigs(draft);

  return (
    <div className="space-y-5">
      {/* Inline Instant Feedback Banner */}
      {statusBanner && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
            statusBanner.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          )}
          <span className="flex-1">{statusBanner.text}</span>
        </div>
      )}

      {/* 1. 5-LEVEL ROCKET COIN SETTINGS FORM (noValidate prevents HTML5 step mismatch traps!) */}
      <form
        noValidate
        onSubmit={handleSaveSettings}
        className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-[#F59E0B]/40 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2 flex-wrap">
              <Rocket className="w-5 h-5 text-[#FDE047]" />
              <span>5-Level Rocket Fast Custom Control</span>
              {isDirty ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[#FDE047] text-[10px] font-black">
                  Unsaved Changes
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black">
                  LIVE · {liveSettings?.activeDurationSec ?? draft.activeDurationSec}s Timer
                </span>
              )}
            </h2>
            <p className="text-xs text-[#A59BBF] mt-0.5">
              1-tap timer (default 10s), custom coin target aur loot pool turant change karke live
              apply karein.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#0B0913] border border-white/10 text-xs font-bold text-[#FEF08A] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) =>
                updateDraft((p) => ({ ...p, enabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#F59E0B]"
            />
            <span>Rocket System {draft.enabled ? 'ON' : 'PAUSED'}</span>
          </label>
        </div>

        {/* 1-Tap Presets & 10s Fast Timer Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 p-3.5 rounded-2xl bg-[#0B0913] border border-white/[0.08] space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F3D27A] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              1-Tap Instant Apply Presets
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ROCKET_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={saving}
                  onClick={() => void handleApplyPresetLive(p)}
                  className="p-2.5 rounded-xl bg-white/[0.05] hover:bg-[#F59E0B]/20 border border-white/10 hover:border-[#FDE047]/70 text-left transition active:scale-[0.98] disabled:opacity-50"
                >
                  <p className="text-[11px] font-extrabold text-white leading-tight">{p.label}</p>
                  <p className="text-[9px] text-[#9C92B3] mt-0.5 leading-tight">{p.desc}</p>
                  <span className="inline-block mt-1.5 text-[9px] font-black text-[#FDE047]">
                    Tap to Apply Live →
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#0B0913] border border-[#FDE047]/30 space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#F3D27A] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5" />
                Rocket Timer (Sec)
              </span>
              <span className="font-mono text-emerald-300">{draft.activeDurationSec}s</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={5}
                max={1800}
                step={1}
                value={draft.activeDurationSec}
                onChange={(e) => updateNum('activeDurationSec', e.target.value)}
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#120F1C] border border-white/15 text-sm font-mono font-bold text-[#FEF08A]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleQuickTimerSave(draft.activeDurationSec || 10)}
                className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] text-xs font-black shrink-0 disabled:opacity-50"
              >
                Save
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {QUICK_DURATION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={saving}
                  onClick={() => void handleQuickTimerSave(sec)}
                  className={`py-1.5 rounded-lg text-[10px] font-mono font-black border transition ${
                    draft.activeDurationSec === sec
                      ? 'bg-[#F59E0B]/30 border-[#FDE047] text-[#FEF08A]'
                      : 'bg-white/[0.04] border-white/10 text-[#B8AED0] hover:bg-white/10'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5-Level Cards Grid */}
        <div className="space-y-3">
          {LEVEL_KEYS.map((lk, idx) => {
            const vis = levelVisuals[idx];
            const targetVal = Number(draft[lk.targetKey]) || 0;
            const poolVal = Number(draft[lk.poolKey]) || 0;
            const minVal = Number(draft[lk.minKey]) || 0;
            const maxVal = Number(draft[lk.maxKey]) || 0;

            return (
              <div
                key={lk.lvl}
                className="p-4 rounded-2xl bg-[#0B0913] border border-white/10 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-lg text-[#1A0D02] font-mono text-xs font-black"
                      style={{
                        background: `linear-gradient(90deg, ${vis.accentTo}, ${vis.accentFrom})`,
                      }}
                    >
                      {vis.badge}
                    </span>
                    <input
                      type="text"
                      maxLength={32}
                      value={String(draft[lk.nameKey])}
                      onChange={(e) =>
                        updateDraft((prev) => ({ ...prev, [lk.nameKey]: e.target.value }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#120F1C] border border-white/10 text-xs font-bold text-white w-44"
                    />
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {QUICK_TARGET_PILLS.map((pill) => (
                      <button
                        key={pill.label}
                        type="button"
                        onClick={() => applyTargetWithAutoLoot(lk, pill.val)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border transition ${
                          targetVal === pill.val
                            ? 'bg-[#FDE047]/25 border-[#FDE047] text-[#FEF08A]'
                            : 'bg-white/[0.05] border-white/10 text-[#D8D2E8] hover:bg-white/10'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => adjustTarget(lk.targetKey, -10_000_000)}
                      className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[10px] font-mono font-bold flex items-center gap-0.5"
                    >
                      <Minus className="w-2.5 h-2.5" />
                      10M
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustTarget(lk.targetKey, 10_000_000)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-mono font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      10M
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTargetWithAutoLoot(lk, targetVal)}
                      className="px-2 py-1 rounded-lg bg-[#F59E0B]/20 border border-[#FDE047]/40 text-[#FEF08A] text-[10px] font-bold"
                    >
                      Auto 20%
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#BEB5D4] flex items-center justify-between">
                      <span>Launch Target Coins</span>
                      <span className="font-mono font-bold text-[#FDE047]">
                        {formatCompactCoins(targetVal)}
                      </span>
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={100000000000}
                      step={1}
                      value={targetVal}
                      onChange={(e) => updateNum(lk.targetKey, e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#120F1C] border border-[#FDE047]/30 text-xs font-mono font-bold text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#BEB5D4] flex items-center justify-between">
                      <span>Room Loot Pool</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {formatCompactCoins(poolVal)}
                      </span>
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={100000000000}
                      step={1}
                      value={poolVal}
                      onChange={(e) => updateNum(lk.poolKey, e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono font-bold text-emerald-200"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#BEB5D4] flex items-center justify-between">
                      <span>Min User Loot</span>
                      <span className="font-mono text-white/80">{formatCompactCoins(minVal)}</span>
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={500000000}
                      step={1}
                      value={minVal}
                      onChange={(e) => updateNum(lk.minKey, e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#BEB5D4] flex items-center justify-between">
                      <span>Max User Loot</span>
                      <span className="font-mono text-white/80">{formatCompactCoins(maxVal)}</span>
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={500000000}
                      step={1}
                      value={maxVal}
                      onChange={(e) => updateNum(lk.maxKey, e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void saveDraftNow(
                { ...DEFAULT_ROCKET_SETTINGS, activeDurationSec: 10 },
                'Reset & saved default 100M–1B Rocket values with 10s timer!'
              )
            }
            className="min-h-[42px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/12 text-xs font-bold text-[#D8D2E8] flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default (10s)</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 rounded-2xl bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#FDE047] text-[#1A0D02] text-sm font-black flex items-center gap-2 shadow-lg active:scale-[0.98] transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Live...' : 'Save Live Rocket Settings'}</span>
          </button>
        </div>
      </form>

      {/* 2. LIVE ROOM ROCKETS MANUAL CONTROL CENTER */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-white/[0.08] space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#FDE047]" />
            Live Room Rockets — Manual Fuel / Level / Force Launch ({draft.activeDurationSec}s)
          </h3>
          <p className="text-xs text-[#9C92B3] mt-0.5">
            Kisi bhi Voice Room ka Rocket coin badhao, ghatao, Lv.1–Lv.5 set karo, ya direct Force
            Launch karke {draft.activeDurationSec}s Top Banner chalao.
          </p>
        </div>

        {/* Quick Control Any Active Room */}
        <div className="p-4 rounded-2xl bg-[#0B0913] border border-[#F59E0B]/30 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-[#BEB5D4]">Select Voice Room</label>
              <select
                value={selectedRoomId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedRoomId(id);
                  const existing = rockets.find((r) => r.roomId === id);
                  if (existing) {
                    setRoomLevel((existing.rocketLevel || 1) as 1 | 2 | 3 | 4 | 5);
                    setRoomFuelInput(String(existing.fuelCoins || 0));
                  }
                }}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs text-white"
              >
                <option value="">-- Choose an active Voice Room --</option>
                {activeRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} (Room ID {r.roomNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#BEB5D4]">Set Rocket Level</label>
              <select
                value={roomLevel}
                onChange={(e) => setRoomLevel(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs text-white"
              >
                {[1, 2, 3, 4, 5].map((lvl) => {
                  const c = getRocketLevelConfig(lvl, draft);
                  return (
                    <option key={lvl} value={lvl}>
                      Lv.{lvl} {c.name} ({formatCompactCoins(c.targetCoins)})
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#BEB5D4]">Exact Fuel Coins</label>
              <input
                type="number"
                min={0}
                step={1}
                value={roomFuelInput}
                onChange={(e) => setRoomFuelInput(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-mono text-[#FEF08A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedRoomId || roomBusyId === selectedRoomId}
              onClick={() => {
                const rm = activeRooms.find((r) => r.id === selectedRoomId);
                if (!rm) return;
                void handleRoomControl(rm, roomLevel, 'set_fuel', Number(roomFuelInput) || 0);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white disabled:opacity-40"
            >
              Update Fuel &amp; Level
            </button>
            <button
              type="button"
              disabled={!selectedRoomId || roomBusyId === selectedRoomId}
              onClick={() => {
                const rm = activeRooms.find((r) => r.id === selectedRoomId);
                if (!rm) return;
                void handleRoomControl(rm, roomLevel, 'force_launch');
              }}
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#FDE047] text-[#1A0D02] text-xs font-black flex items-center gap-1.5 disabled:opacity-40"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Force Launch ({draft.activeDurationSec}s)</span>
            </button>
            <button
              type="button"
              disabled={!selectedRoomId || roomBusyId === selectedRoomId}
              onClick={() => {
                const rm = activeRooms.find((r) => r.id === selectedRoomId);
                if (!rm) return;
                void handleRoomControl(rm, roomLevel, 'reset');
              }}
              className="min-h-[38px] px-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-bold disabled:opacity-40"
            >
              Reset 0%
            </button>
          </div>
        </div>

        {/* Live Active Rockets List */}
        {rockets.length === 0 ? (
          <p className="text-xs text-[#9C92B3] py-4 text-center">
            No room Rockets have started yet. Pick a room above or send gifts in any room!
          </p>
        ) : (
          <div className="space-y-2.5">
            {rockets.map((rk) => {
              const cfg = getRocketLevelConfig(rk.rocketLevel || 1, draft);
              const isFlying =
                rk.status === 'launched' && nowMs < rk.endsAtMs && rk.lootPoolRemaining >= 1_000;
              const secLeft = isFlying ? Math.max(0, Math.ceil((rk.endsAtMs - nowMs) / 1000)) : 0;
              const pct = isFlying
                ? 100
                : Math.min(100, Math.round((rk.fuelCoins / Math.max(1, cfg.targetCoins)) * 100));
              const busy = roomBusyId === rk.roomId;
              const roomStub = {
                id: rk.roomId,
                title: rk.roomTitle,
                roomNumber: rk.roomNumber,
              };
              const stepDelta = Math.max(10_000, Math.round(cfg.targetCoins * 0.1));

              return (
                <div
                  key={rk.id}
                  className="p-3.5 rounded-2xl bg-[#0D0A17] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-mono font-black text-[#1A0D02]"
                        style={{
                          background: `linear-gradient(90deg, ${cfg.accentTo}, ${cfg.accentFrom})`,
                        }}
                      >
                        Lv.{cfg.level}
                      </span>
                      <p className="text-sm font-extrabold text-white truncate">{rk.roomTitle}</p>
                      <span className="font-mono text-[10px] text-[#9C92B3]">
                        ID {rk.roomNumber}
                      </span>
                      {isFlying && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-black font-mono">
                          FLYING · {secLeft}s · {formatCompactCoins(rk.lootPoolRemaining)} Loot
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#F59E0B] to-[#EC4899]"
                          style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-[#FEF08A] shrink-0">
                        {formatCompactCoins(rk.fuelCoins)} / {formatCompactCoins(cfg.targetCoins)} ({pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleRoomControl(
                          roomStub,
                          cfg.level,
                          'set_fuel',
                          Math.max(0, rk.fuelCoins - stepDelta)
                        )
                      }
                      className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[11px] font-mono font-bold"
                    >
                      -{formatCompactCoins(stepDelta)}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleRoomControl(
                          roomStub,
                          cfg.level,
                          'set_fuel',
                          rk.fuelCoins + stepDelta
                        )
                      }
                      className="min-h-[34px] px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[11px] font-mono font-bold"
                    >
                      +{formatCompactCoins(stepDelta)}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRoomControl(roomStub, cfg.level, 'force_launch')}
                      className="min-h-[34px] px-3 rounded-lg bg-[#F59E0B] text-[#1A0D02] text-[11px] font-black"
                    >
                      Launch {draft.activeDurationSec}s
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRoomControl(roomStub, cfg.level, 'reset')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/10 text-[#D8D2E8] text-[11px] font-bold"
                    >
                      Reset
                    </button>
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
