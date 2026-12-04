import type { AttractionCategory } from "@/services/types";
export const CATEGORIES: { id: AttractionCategory; label: string; emoji: string; desc: string }[] = [
  { id: "heritage", label: "Heritage", emoji: "🏰", desc: "Castles, abbeys and old towns" },
  { id: "nature", label: "Nature", emoji: "⛰️", desc: "Fells, moors and national parks" },
  { id: "museums", label: "Museums", emoji: "🏛️", desc: "Galleries and collections" },
  { id: "coast", label: "Coast", emoji: "🌊", desc: "Beaches, harbours and cliffs" },
  { id: "family", label: "Family", emoji: "🎡", desc: "Days out for all ages" },
  { id: "nightlife", label: "Nightlife", emoji: "🎷", desc: "Live music and late spots" },
];
