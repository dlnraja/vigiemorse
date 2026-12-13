import { describe, expect, it } from "vitest";
import { briarIntent, dossierForContacts, findHubIntent, findMyUrl, lxmfDraft } from "./offgrid";

describe("réseaux que l'on n'émet pas", () => {
  it("ouvre Localiser et Find Hub sans prétendre émettre", () => {
    expect(findMyUrl()).toContain("icloud.com/find");
    expect(findHubIntent()).toContain("android/find");
    expect(findHubIntent()).not.toContain("advertise");
  });

  it("prépare Briar, un brouillon LXMF, et le lien de tag pour les proches", () => {
    expect(briarIntent("alerte")).toContain("org.briarproject.briar.android");
    expect(lxmfDraft("sos")).toContain("ne rejoint pas");
    const dossier = dossierForContacts({
      url: "https://example.test/watch/VGM-4K9P#k=abc",
      tagUrl: "https://example.test/tag/1",
      channels: "sms,ble",
    });
    expect(dossier).toContain("https://example.test/tag/1");
    expect(dossier).toContain("#k=abc");
  });
});
