type Accent = {
  text: string; 
  soft: string;  
  softBorder: string; 
  solid: string; 
  solidText: string; 
  ring: string
};

const PALETTE: Accent[] = [
  {
    text: "text-sky-400",
    soft: "bg-sky-500/10",
    softBorder: "border-sky-500/25",
    solid: "bg-sky-800",
    solidText: "text-white",
    ring: "focus:ring-sky-500/40",
  },
  {
    text: "text-violet-400",
    soft: "bg-violet-500/10",
    softBorder: "border-violet-500/25",
    solid: "bg-violet-800",
    solidText: "text-white",
    ring: "focus:ring-violet-500/40",
  },
  {
    text: "text-emerald-400",
    soft: "bg-emerald-500/10",
    softBorder: "border-emerald-500/25",
    solid: "bg-emerald-800",
    solidText: "text-white",
    ring: "focus:ring-emerald-500/40",
  },
  {
    text: "text-amber-400",
    soft: "bg-amber-500/10",
    softBorder: "border-amber-500/25",
    solid: "bg-amber-800",
    solidText: "text-black",
    ring: "focus:ring-amber-500/40",
  },
  {
    text: "text-rose-400",
    soft: "bg-rose-500/10",
    softBorder: "border-rose-500/25",
    solid: "bg-rose-800",
    solidText: "text-white",
    ring: "focus:ring-rose-500/40",
  },
  {
    text: "text-cyan-400",
    soft: "bg-cyan-500/10",
    softBorder: "border-cyan-500/25",
    solid: "bg-cyan-800",
    solidText: "text-black",
    ring: "focus:ring-cyan-500/40",
  },
  {
    text: "text-orange-400",
    soft: "bg-orange-500/10",
    softBorder: "border-orange-500/25",
    solid: "bg-orange-800",
    solidText: "text-white",
    ring: "focus:ring-orange-500/40",
  },
  {
    text: "text-fuchsia-400",
    soft: "bg-fuchsia-500/10",
    softBorder: "border-fuchsia-500/25",
    solid: "bg-fuchsia-800",
    solidText: "text-white",
    ring: "focus:ring-fuchsia-500/40",
  },
];

const FIXED_CATEGORY_INDEX: Record<string, number> = {
  notes: 0, 
  me: 1, 
};

const hashString = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
};

export const getCategoryAccent = (categoryName?: string): Accent => {
  const key = (categoryName || "notes").trim().toLowerCase();
  const index =
    key in FIXED_CATEGORY_INDEX
      ? FIXED_CATEGORY_INDEX[key]
      : hashString(key) % PALETTE.length;
  return PALETTE[index];
};

export const getTagAccent = (tag: string): Accent => {
  const index = hashString(tag.trim().toLowerCase()) % PALETTE.length;
  return PALETTE[index];
};
