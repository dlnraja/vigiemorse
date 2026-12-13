export function watchUrl(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/watch/${code}`;
}

export function trustedSmsBody(input: { name: string; url: string; lat?: number; lng?: number; tagUrl?: string }): string {
  const where =
    input.lat != null && input.lng != null
      ? `\nPosition : ${input.lat.toFixed(5)}, ${input.lng.toFixed(5)}`
      : "";
  const tag = input.tagUrl ? `\nTag : ${input.tagUrl}` : "";
  return `[VigieMorse] Alerte de ${input.name}. Suivi en direct : ${input.url}${where}${tag}\nOuvrez le lien. Ne répondez pas à ce SMS.`;
}

export function sms114Body(input: { name: string; url: string; lat?: number; lng?: number }): string {
  const where =
    input.lat != null && input.lng != null
      ? `${input.lat.toFixed(5)}, ${input.lng.toFixed(5)}`
      : "position inconnue";
  return `URGENCE. ${input.name} est en danger. Position : ${where}. Suivi : ${input.url}`;
}

export function smsHref(phone: string, body: string): string {
  return `sms:${phone}?body=${encodeURIComponent(body)}`;
}
