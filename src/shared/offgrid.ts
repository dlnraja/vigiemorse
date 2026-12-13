/** Liens d'ouverture uniquement. VigieMorse n'émet pas sur Find My ni Find Hub. */
export function findMyUrl(): string {
  return "https://www.icloud.com/find";
}

export function findHubUrl(): string {
  return "https://www.google.com/android/find";
}

export function findHubIntent(): string {
  return "intent://www.google.com/android/find#Intent;scheme=https;package=com.google.android.apps.adm;end";
}

export const TAG_ONBOARDING = [
  "AirTag : dans Localiser (iOS), associez le tag au compte Apple. VigieMorse ouvre Localiser, il n'écrit pas sur le réseau Find My.",
  "SmartTag, Chipolo ou tag Find Hub : associez-le dans l'application du fabricant ou Find Hub. Collez ensuite le lien de suivi dans VigieMorse.",
  "Le lien de suivi est transmis aux proches avec l'alerte. Il n'est pas une émission VigieMorse sur ces réseaux.",
];

export function briarText(input: { code: string; url: string; note: string }): string {
  return `VigieMorse ${input.code}\n${input.url}\n${input.note}`;
}

export function briarIntent(text: string): string {
  return `intent:#Intent;action=android.intent.action.SEND;type=text/plain;package=org.briarproject.briar.android;S.android.intent.extra.TEXT=${encodeURIComponent(text)};end`;
}

/** Reticulum/LXMF n'est pas embarqué : la pile est un runtime Python séparé. */
export function lxmfDraft(text: string): string {
  return `Message à coller dans un client LXMF / Reticulum. VigieMorse ne rejoint pas ce réseau.\n${text}`;
}

export function dossierForContacts(input: { url: string; tagUrl?: string; channels: string }): string {
  const tag = input.tagUrl ? `\nTag : ${input.tagUrl}` : "";
  return `Suivi : ${input.url}${tag}\nCanaux : ${input.channels}`;
}
