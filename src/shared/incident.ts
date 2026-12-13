import { sms114Body } from "./sms";

export interface IncidentCard {
  title: string;
  body: string;
  sms114: string;
}

export function incidentCard(input: {
  name: string;
  phone: string;
  note: string;
  code: string;
  url: string;
  startedAt: number;
  role: "victim" | "witness";
  lat?: number;
  lng?: number;
  accuracy?: number;
}): IncidentCard {
  const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(input.startedAt));
  const where =
    input.lat != null && input.lng != null
      ? `${input.lat.toFixed(5)}, ${input.lng.toFixed(5)}${input.accuracy != null ? ` (±${Math.round(input.accuracy)} m)` : ""}`
      : "position inconnue";
  const who = input.role === "witness" ? `Témoin pour ${input.name}` : input.name;
  const body = [
    `Carte d'incident ${input.code}`,
    `Qui : ${who}, tél. ${input.phone || "non renseigné"}`,
    `Quand : ${when}`,
    `Où : ${where}`,
    `Infos : ${input.note || "aucune"}`,
    `Suivi : ${input.url}`,
    "Ne pas intervenir seul. Prévenir le 17 ou le 112 si le danger est immédiat.",
  ].join("\n");
  return {
    title: `Incident ${input.code}`,
    body,
    sms114: sms114Body({ name: input.name, url: input.url, lat: input.lat, lng: input.lng }),
  };
}
