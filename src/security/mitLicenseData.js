// Kanoniczny profil Licencji Apache 2.0 + NOTICE (ochrona znaku Ekotone & Puffik) + skrót SHA-256
// Zachowuje kompatybilne aliasy eksportów (MIT_LICENSE_*, getMitLicenseSha256) dla istniejących modułów.

export const LICENSE_SPDX = 'Apache-2.0';
export const LICENSE_OWNER = 'znakhumbledrummer (HumbleDrummer · Ekotone 3D Project <znakhumbledrummer@gmail.com>)';
export const LICENSE_OWNER_EMAIL = 'znakhumbledrummer@gmail.com';
export const LICENSE_YEAR = 2026;
export const LICENSE_COSIGN_PROTOCOL = 'APACHE2-EKOTONE-TRADEMARK-V2';

export const APACHE_NOTICE_TEXT = `Ekotone 3D — Interactive Quantum Fur Simulation & Companion
Copyright 2026 znakhumbledrummer (HumbleDrummer · Ekotone 3D Project)
Creator / Author (Wykonawca): znakhumbledrummer (HumbleDrummer) <znakhumbledrummer@gmail.com>

Licensed under the Apache License, Version 2.0 (see ./LICENSE).
This NOTICE file is distributed pursuant to Section 4(d) of the Apache License,
Version 2.0, and MUST be preserved in all redistributions and Derivative Works.

TRADEMARK & BRAND RESERVATION NOTICE (Apache-2.0 Section 6)
Protected marks NOT licensed under Apache-2.0:
  - "Ekotone"
  - "Ekotone 3D"
  - "Puffik"
  - Character likeness, preview artwork, gallery, icons, and logos (see ./TRADEMARKS.md)

Creator / Author   : znakhumbledrummer (HumbleDrummer · Wykonawca)
License Identifier : Apache-2.0 (Sections 1-9 preserved verbatim in ./LICENSE)
Trademark Policy   : TRADEMARKS.md (All brand rights reserved)
Security Policy    : SECURITY.md
Rights Contact     : znakhumbledrummer@gmail.com
Edition Scope      : Ekotone 3D Public GitHub Edition
Integrity Note     : SHA-256 attests this NOTICE profile text; ./LICENSE stays standard Apache-2.0.
`;

export const LICENSE_TEXT = `${APACHE_NOTICE_TEXT}
Full license text: https://www.apache.org/licenses/LICENSE-2.0 (and ./LICENSE)
`;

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
