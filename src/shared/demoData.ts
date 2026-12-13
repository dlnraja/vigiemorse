import type { TrustedContact } from "./escalation";

export interface Helper {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  status: "pending" | "verified" | "reported" | "banned";
  note: string;
}

export interface SafePlace {
  id: string;
  name: string;
  kind: "commerce" | "association" | "particulier";
  city: string;
  address: string;
  details: string;
  hours: string;
  lat: number;
  lng: number;
  status: "pending" | "verified";
}

export interface Verification {
  id: string;
  deviceId: string;
  legalName: string;
  phone: string;
  selfie: "camera" | "simulation";
  document: "fichier" | "simulation";
  lat: number;
  lng: number;
  status: "pending" | "verified" | "reported" | "banned";
  createdAt: number;
  updatedAt: number;
}

export const CITIES = {
  paris: { name: "Paris", lat: 48.8566, lng: 2.3522 },
  montpellier: { name: "Montpellier", lat: 43.6108, lng: 3.8767 },
} as const;

export type DemoCity = keyof typeof CITIES;

export const DEFAULT_CONTACTS: TrustedContact[] = [
  { id: "marie", name: "Marie Dupont", phone: "0612345678", order: 1 },
  { id: "julien", name: "Julien Bernard", phone: "0698765432", order: 2 },
  { id: "nadia", name: "Nadia Khelifi", phone: "0655443322", order: 3 },
];

export const DEFAULT_PROFILE = {
  displayName: "Camille",
  phone: "0677889900",
  note: "Groupe O+. Allergie à la pénicilline. Appartement au 3e étage.",
  escalationDelayMs: 30_000,
  persist48h: true,
};

export const HELPER_REMINDER =
  "N'intervenez jamais seul·e. Appelez la personne par son prénom. Si le danger est immédiat, composez le 17 ou le 112.";

export const HELPERS: Helper[] = [
  { id: "amina", name: "Amina Benali", city: "Paris", lat: 48.8534, lng: 2.3488, status: "verified", note: "Disponible en soirée" },
  { id: "lea", name: "Léa Martin", city: "Paris", lat: 48.8642, lng: 2.3621, status: "verified", note: "Se déplace à pied dans le quartier" },
  { id: "ines", name: "Inès Costa", city: "Paris", lat: 48.8601, lng: 2.3394, status: "verified", note: "Formation premiers secours" },
  { id: "chloe", name: "Chloé Bernard", city: "Paris", lat: 48.8492, lng: 2.3744, status: "verified", note: "Peut accueillir brièvement" },
  { id: "sofia", name: "Sofia El Amrani", city: "Paris", lat: 48.8712, lng: 2.3318, status: "verified", note: "Répond vite par message" },
  { id: "nora", name: "Nora Petit", city: "Paris", lat: 48.8448, lng: 2.3372, status: "verified", note: "Quartier Latin" },
  { id: "jade", name: "Jade Morel", city: "Paris", lat: 48.8588, lng: 2.3811, status: "verified", note: "À vélo" },
  { id: "camille-r", name: "Camille Roux", city: "Paris", lat: 48.8675, lng: 2.3512, status: "verified", note: "Accueil de jour" },
  { id: "maya", name: "Maya Cohen", city: "Paris", lat: 48.8572, lng: 2.3535, status: "pending", note: "Dossier en attente" },
  { id: "suspendu", name: "Profil suspendu", city: "Paris", lat: 48.855, lng: 2.35, status: "banned", note: "Ne pas solliciter" },
  { id: "manon", name: "Manon Fabre", city: "Montpellier", lat: 43.6102, lng: 3.8769, status: "verified", note: "Centre-ville" },
  { id: "julie", name: "Julie Serrano", city: "Montpellier", lat: 43.6044, lng: 3.8692, status: "verified", note: "Écusson" },
  { id: "emma", name: "Emma Vidal", city: "Montpellier", lat: 43.6155, lng: 3.8881, status: "verified", note: "Disponible le week-end" },
  { id: "clara", name: "Clara Benoit", city: "Montpellier", lat: 43.5991, lng: 3.8824, status: "verified", note: "Peut appeler les secours" },
  { id: "inaya", name: "Inaya Rahmani", city: "Montpellier", lat: 43.6082, lng: 3.8604, status: "verified", note: "À proximité de la gare" },
  { id: "pauline", name: "Pauline Mercier", city: "Montpellier", lat: 43.6204, lng: 3.8706, status: "verified", note: "Boutonnet" },
];

export const PLACES: SafePlace[] = [
  {
    id: "beffroi",
    name: "Pharmacie du Beffroi",
    kind: "commerce",
    city: "Paris",
    address: "8 rue du Beffroi, 75001 Paris",
    details: "Comptoir visible depuis la rue. Dites que vous venez de la part de Vigie.",
    hours: "Lun–sam 8 h–22 h",
    lat: 48.8579,
    lng: 2.3471,
    status: "verified",
  },
  {
    id: "veilleuse",
    name: "Librairie La Veilleuse",
    kind: "commerce",
    city: "Paris",
    address: "14 rue des Écritures, 75004 Paris",
    details: "Vous pouvez vous asseoir au fond de la salle, près de la sortie de service.",
    hours: "Mar–sam 10 h–19 h",
    lat: 48.8638,
    lng: 2.3614,
    status: "verified",
  },
  {
    id: "calme",
    name: "Café Comptoir Calme",
    kind: "commerce",
    city: "Paris",
    address: "3 passage des Halles, 75001 Paris",
    details: "Salle éclairée, issue directe sur la rue.",
    hours: "Tous les jours 8 h–20 h",
    lat: 48.8611,
    lng: 2.3448,
    status: "verified",
  },
  {
    id: "eclaircie",
    name: "Local L'Éclaircie",
    kind: "association",
    city: "Paris",
    address: "22 rue de l'Éclaircie, 75010 Paris",
    details: "Accueil associatif. Sonnette « Éclaircie », rez-de-chaussée.",
    hours: "Lun–ven 9 h–18 h",
    lat: 48.8694,
    lng: 2.3558,
    status: "verified",
  },
  {
    id: "republique",
    name: "Relais République",
    kind: "particulier",
    city: "Paris",
    address: "Quartier République, 75011 Paris",
    details: "Particulier volontaire. 2e étage, nom sur la boîte : Martin.",
    hours: "Soirs, sur message",
    lat: 48.8671,
    lng: 2.3638,
    status: "verified",
  },
  {
    id: "comedie",
    name: "Pharmacie de la Place",
    kind: "commerce",
    city: "Montpellier",
    address: "Place de la Comédie, 34000 Montpellier",
    details: "Comptoir ouvert sur la place, personnel informé du dispositif de démonstration.",
    hours: "Lun–sam 9 h–20 h",
    lat: 43.6084,
    lng: 3.8796,
    status: "verified",
  },
  {
    id: "seuil",
    name: "Maison Le Seuil",
    kind: "association",
    city: "Montpellier",
    address: "6 rue du Seuil, 34000 Montpellier",
    details: "Accueil au rez-de-chaussée, salle d'attente côté cour.",
    hours: "Lun–ven 9 h–17 h",
    lat: 43.6061,
    lng: 3.8738,
    status: "verified",
  },
  {
    id: "midi",
    name: "Librairie du Midi",
    kind: "commerce",
    city: "Montpellier",
    address: "18 rue du Midi, 34000 Montpellier",
    details: "Rayon du fond. Le personnel peut appeler un proche avec vous.",
    hours: "Mar–sam 10 h–19 h",
    lat: 43.6114,
    lng: 3.8772,
    status: "verified",
  },
  {
    id: "boutonnet",
    name: "Studio Boutonnet",
    kind: "particulier",
    city: "Montpellier",
    address: "Quartier Boutonnet, 34090 Montpellier",
    details: "Particulier volontaire. Étiquette « Vigie » sur l'interphone.",
    hours: "Soirs et week-ends",
    lat: 43.6188,
    lng: 3.8715,
    status: "verified",
  },
];

export const KIND_LABEL = {
  commerce: "Commerce",
  association: "Association",
  particulier: "Particulier",
} as const;
