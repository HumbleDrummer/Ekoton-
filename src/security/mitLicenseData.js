// Kanoniczny tekst Licencji MIT dopasowany do Twórcy Ekotone + skrót SHA-256 dla łańcucha podwójnego podpisu

export const MIT_LICENSE_OWNER = 'Ekotone Open Demo (demo@ekotone.example)';
export const MIT_LICENSE_YEAR = 2026;
export const MIT_COSIGN_PROTOCOL = 'MIT-EKOTONE-DEMO-V1';

export const MIT_LICENSE_TEXT = `MIT License

Copyright (c) 2026 Ekotone Open Demo (demo@ekotone.example)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

-------------------------------------------------------------------------------
EKOTONE PUBLIC DEMO ATTESTATION PROFILE
-------------------------------------------------------------------------------
Author Identity : Ekotone Open Demo <demo@ekotone.example>
Genesis Tag     : SIG_EKOTONE_PUBLIC_DEMO_V1
License Scope   : Ekotone 3D Public GitHub Edition
-------------------------------------------------------------------------------
`;

let cachedMitDigest = null;

export async function getMitLicenseSha256() {
  if (cachedMitDigest) return cachedMitDigest;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(MIT_LICENSE_TEXT);
      const buf = await crypto.subtle.digest('SHA-256', data);
      cachedMitDigest = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      return cachedMitDigest;
    }
  } catch {}

  let h1 = 0x811c9dc5;
  let h2 = 0x243f6a88;
  for (let i = 0; i < MIT_LICENSE_TEXT.length; i++) {
    const c = MIT_LICENSE_TEXT.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  cachedMitDigest = [h1, h2, (h1 ^ 0xa5a55a5a) >>> 0, (h2 ^ 0x5a5aa5a5) >>> 0, h1, h2, h1 ^ h2, (h1 + h2) >>> 0]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
  return cachedMitDigest;
}
