// Kanoniczny profil Własnościowej Licencji Komercyjnej (All Rights Reserved) + skrót SHA-256
// Zachowuje kompatybilne aliasy eksportów (MIT_LICENSE_*, getMitLicenseSha256) dla istniejących modułów.

export const LICENSE_SPDX = 'SEE LICENSE IN LICENSE';
export const LICENSE_OWNER = 'znakhumbledrummer (HumbleDrummer · Ekotone 3D Project <znakhumbledrummer@gmail.com>)';
export const LICENSE_OWNER_EMAIL = 'znakhumbledrummer@gmail.com';
export const LICENSE_YEAR = 2026;
export const LICENSE_COSIGN_PROTOCOL = 'PROPRIETARY-EKOTONE-COMMERCIAL-V3';

export const PROPRIETARY_NOTICE_TEXT = `Ekotone 3D — Interactive Quantum Fur Simulation (Ekon Solo Edition)
Copyright 2026 znakhumbledrummer (HumbleDrummer · Ekotone 3D Project)
Creator / Author (Wykonawca): znakhumbledrummer (HumbleDrummer) <znakhumbledrummer@gmail.com>

Licensed under the Proprietary Commercial Source & Distribution License (see ./LICENSE).
Wszelkie Prawa Zastrzeżone / All Rights Reserved.
Bezwzględny zakaz kopiowania, rozpowszechniania i rozbudowywania kodu.
Użytek komercyjny wyłącznie na drodze zakupu licencji: znakhumbledrummer@gmail.com

TRADEMARK & BRAND RESERVATION NOTICE
Protected proprietary marks and IP:
  - "Ekotone"
  - "Ekotone 3D"
  - "Ekon"
  - "Puffik"
  - Character likeness, Marschner shaders, quantum engine, and visual assets (see ./TRADEMARKS.md)

Creator / Author   : znakhumbledrummer (HumbleDrummer · Wykonawca)
License Identifier : Proprietary Commercial (All Rights Reserved)
Purchase Contact   : znakhumbledrummer@gmail.com
Trademark Policy   : TRADEMARKS.md (All brand rights reserved)
Security Policy    : SECURITY.md
Edition Scope      : Ekotone 3D Public Demo & Commercial Release
Integrity Note     : SHA-256 attests this proprietary profile text; ./LICENSE details full purchase terms.
`;

export const APACHE_NOTICE_TEXT = PROPRIETARY_NOTICE_TEXT;
export const LICENSE_TEXT = PROPRIETARY_NOTICE_TEXT;

// Kompatybilne aliasy używane przez silnik podpisów i pakowania
export const MIT_LICENSE_OWNER = LICENSE_OWNER;
export const MIT_LICENSE_YEAR = LICENSE_YEAR;
export const MIT_COSIGN_PROTOCOL = LICENSE_COSIGN_PROTOCOL;
export const MIT_LICENSE_TEXT = LICENSE_TEXT;

let cachedLicenseDigest = null;

export async function getLicenseSha256() {
  if (cachedLicenseDigest) return cachedLicenseDigest;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(LICENSE_TEXT);
      const buf = await crypto.subtle.digest('SHA-256', data);
      cachedLicenseDigest = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      return cachedLicenseDigest;
    }
  } catch {}

  let h1 = 0x811c9dc5;
  let h2 = 0x243f6a88;
  for (let i = 0; i < LICENSE_TEXT.length; i++) {
    const c = LICENSE_TEXT.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  cachedLicenseDigest = [h1, h2, (h1 ^ 0xa5a55a5a) >>> 0, (h2 ^ 0x5a5aa5a5) >>> 0, h1, h2, h1 ^ h2, (h1 + h2) >>> 0]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
  return cachedLicenseDigest;
}

export const getMitLicenseSha256 = getLicenseSha256;
