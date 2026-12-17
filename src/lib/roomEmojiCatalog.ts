export interface RoomEmojiItem {
  id: string;
  emoji: string;
  label: string;
  badge?: string;
  rollMode?: 'dice' | 'slot' | 'rps';
}

/**
 * Unified single-bag room emoji catalog.
 * Combines all standard expressive faces, lucky dice/777 games, royal lion/VIP reactions,
 * CP/friendship love reactions, and cute bear/party stickers in ONE accessible bag.
 */
export const UNIFIED_ROOM_EMOJIS: RoomEmojiItem[] = [
  // Expressive Faces
  { id: 'shy', emoji: '🤭', label: 'Shy' },
  { id: 'shh', emoji: '🤫', label: 'Shh' },
  { id: 'sleepy', emoji: '😪', label: 'Sleepy' },
  { id: 'money', emoji: '🤑', label: 'Rich' },
  { id: 'teary', emoji: '🥹', label: 'Aww' },
  { id: 'melt', emoji: '🫠', label: 'Melt' },
  { id: 'kiss', emoji: '😘', label: 'Kiss' },
  { id: 'cool', emoji: '😎', label: 'Cool' },
  { id: 'sneeze', emoji: '🤧', label: 'Achoo' },
  { id: 'shock', emoji: '😱', label: 'OMG' },
  { id: 'wink', emoji: '😉', label: 'Wink' },
  { id: 'plead', emoji: '🥺', label: 'Please' },
  { id: 'laugh', emoji: '😂', label: 'Haha' },
  { id: 'heart_eyes', emoji: '😍', label: 'Love' },
  { id: 'sad', emoji: '😔', label: 'Sad' },
  { id: 'angry', emoji: '😡', label: 'Angry' },
  { id: 'cry', emoji: '😭', label: 'Cry' },
  { id: 'hug', emoji: '🤗', label: 'Hug' },
  { id: 'angel', emoji: '😇', label: 'Angel' },
  { id: 'side_eye', emoji: '😒', label: 'Hmph' },
  { id: 'smooch', emoji: '😙', label: 'Mwah' },
  { id: 'dizzy', emoji: '🤢', label: 'Ugh' },
  { id: 'blush', emoji: '😳', label: 'Blush' },
  { id: 'eyeroll', emoji: '🙄', label: 'Really?' },
  { id: 'wave', emoji: '✋', label: 'Hi!' },
  { id: 'namaste', emoji: '🙏', label: 'Thanks' },
  { id: 'think', emoji: '🤔', label: 'Hmm' },
  { id: 'grin', emoji: '😁', label: 'Hehe' },

  // Interactive Lucky Rolls
  { id: 'dice', emoji: '🎲', label: 'Dice', badge: '1-6', rollMode: 'dice' },
  { id: 'slot777', emoji: '🎰', label: 'Lucky 777', badge: '777', rollMode: 'slot' },
  { id: 'rps', emoji: '✊', label: 'RPS', badge: 'PLAY', rollMode: 'rps' },

  // Royal / Mascot / Party / CP / Cute Sticker Reactions (All Free in One Bag)
  { id: 'lion_king', emoji: '🦁', label: 'King', badge: 'VIP' },
  { id: 'crown', emoji: '👑', label: 'Boss' },
  { id: 'party_face', emoji: '🥳', label: 'Party' },
  { id: 'star_struck', emoji: '🤩', label: 'Star' },
  { id: 'clap', emoji: '👏', label: 'Clap' },
  { id: 'handshake', emoji: '🤝', label: 'Deal' },
  { id: 'heart_hands', emoji: '🫶', label: 'Heart' },
  { id: 'cp_hearts', emoji: '💞', label: 'CP Love' },
  { id: 'couple', emoji: '💑', label: 'Couple' },
  { id: 'kiss_mark', emoji: '💋', label: 'Kiss' },
  { id: 'apple', emoji: '🍎', label: 'Apple' },
  { id: 'strawberry', emoji: '🍓', label: 'Sweet' },
  { id: 'bear_cute', emoji: '🐻', label: 'Cute', badge: 'OK!' },
  { id: 'gift_me', emoji: '💖', label: 'Gift Me' },
  { id: 'cheers', emoji: '🥂', label: 'Cheers' },
  { id: 'fire', emoji: '🔥', label: 'Fire' },
  { id: 'rose', emoji: '🌹', label: 'Rose' },
  { id: 'diamond', emoji: '💎', label: 'Gem' },
  { id: 'confetti', emoji: '🎉', label: 'Boom' },
];

export function rollRoomEmojiReaction(item: RoomEmojiItem): {
  emoji: string;
  badge?: string;
} {
  if (item.rollMode === 'dice') {
    const face = Math.floor(Math.random() * 6) + 1;
    return { emoji: '🎲', badge: `#${face}` };
  }
  if (item.rollMode === 'slot') {
    const outcomes = ['777', '888', 'VIP', '999', 'WIN'];
    const pick = outcomes[Math.floor(Math.random() * outcomes.length)];
    return { emoji: '🎰', badge: pick };
  }
  if (item.rollMode === 'rps') {
    const hands = ['✊', '✌️', '🖐️'];
    const pick = hands[Math.floor(Math.random() * hands.length)];
    return { emoji: pick };
  }
  return {
    emoji: item.emoji,
    badge: item.badge,
  };
}
