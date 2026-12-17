import {
  Crown,
  Diamond,
  Flame,
  Flower2,
  Mic,
  Sparkles,
  Castle,
  CarFront,
} from 'lucide-react';
import type { GiftIconKey } from '../types/yari';

export function GiftIcon({
  iconKey,
  className = 'w-6 h-6',
}: {
  iconKey: GiftIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'rose':
      return <Flower2 className={`${className} text-rose-400`} />;
    case 'crown':
      return <Crown className={`${className} text-[#F3D27A]`} />;
    case 'diamond':
      return <Diamond className={`${className} text-[#C4B5FD]`} />;
    case 'microphone':
      return <Mic className={`${className} text-amber-300`} />;
    case 'fireworks':
      return <Sparkles className={`${className} text-fuchsia-300`} />;
    case 'royal_car':
      return <CarFront className={`${className} text-[#F3D27A]`} />;
    case 'phoenix':
      return <Flame className={`${className} text-orange-400`} />;
    case 'castle':
      return <Castle className={`${className} text-[#F3D27A]`} />;
    default:
      return <Crown className={`${className} text-[#F3D27A]`} />;
  }
}

export const GIFT_ICON_OPTIONS: { key: GiftIconKey; label: string }[] = [
  { key: 'rose', label: 'Velvet Rose' },
  { key: 'microphone', label: 'Golden Mic' },
  { key: 'diamond', label: 'Amethyst Gem' },
  { key: 'crown', label: 'Sovereign Crown' },
  { key: 'fireworks', label: 'Midnight Gala' },
  { key: 'royal_car', label: 'Royal Carriage' },
  { key: 'phoenix', label: 'Solar Phoenix' },
  { key: 'castle', label: 'Imperial Palace' },
];
