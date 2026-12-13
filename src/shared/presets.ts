export type PresetId = "quotidien" | "nuit" | "isole" | "ado" | "temoin";

export interface UsagePreset {
  id: PresetId;
  title: string;
  audience: string;
  sensitivity: number;
  escalationDelayMs: number;
  persist48h: boolean;
  idleCutoffMs: number;
  detail: string;
}

export const USAGE_PRESETS: UsagePreset[] = [
  {
    id: "quotidien",
    title: "Usage quotidien",
    audience: "Femmes, hommes, entourage",
    sensitivity: 0.35,
    escalationDelayMs: 30_000,
    persist48h: true,
    idleCutoffMs: 1600,
    detail: "Réglage équilibré pour un trajet habituel.",
  },
  {
    id: "nuit",
    title: "Trajet de nuit",
    audience: "Retour tardif",
    sensitivity: 0.2,
    escalationDelayMs: 30_000,
    persist48h: true,
    idleCutoffMs: 1800,
    detail: "Micro plus sensible, rétention 48 h active.",
  },
  {
    id: "isole",
    title: "Travailleur isolé",
    audience: "Intervention seule",
    sensitivity: 0.55,
    escalationDelayMs: 45_000,
    persist48h: true,
    idleCutoffMs: 1600,
    detail: "Moins de faux positifs en mouvement, délai un peu plus long.",
  },
  {
    id: "ado",
    title: "Adolescent",
    audience: "Sortie, trajet scolaire",
    sensitivity: 0.3,
    escalationDelayMs: 30_000,
    persist48h: true,
    idleCutoffMs: 1400,
    detail: "Même dispositif, formulé pour un usage simple.",
  },
  {
    id: "temoin",
    title: "Témoin",
    audience: "Personne qui voit une agression",
    sensitivity: 0.4,
    escalationDelayMs: 30_000,
    persist48h: true,
    idleCutoffMs: 1600,
    detail: "Prépare un signalement témoin, pas une alerte pour soi.",
  },
];

export function presetById(id: PresetId): UsagePreset {
  const found = USAGE_PRESETS.find((preset) => preset.id === id);
  if (!found) throw new Error("Profil inconnu");
  return found;
}
