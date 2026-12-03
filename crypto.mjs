const encode = new TextEncoder();
const decode = new TextDecoder();
export const iterations = 600_000;

export function bytesToBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 16_384) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 16_384));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export function randomSalt() {
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function deriveKeys(username, password, salt) {
  const saltBytes = base64ToBytes(salt);
  if (saltBytes.length !== 16) throw new Error("Invalid salt");
  const normalizedName = username.trim().normalize("NFC").toLowerCase();
  const material = await crypto.subtle.importKey(
    "raw", encode.encode(JSON.stringify([normalizedName, password])), "PBKDF2", false, ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations }, material, 256,
  );
  const input = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  new Uint8Array(bits).fill(0);
  const compute = (role) => crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: saltBytes, info: encode.encode(`private-journal-v1/${role}`) },
    input, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
  const [site, records, backup] = await Promise.all([compute("site"), compute("records"), compute("backup")]);
  return { site, records, backup };
}

export async function encryptJson(key, context, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encode.encode(context) },
    key, encode.encode(JSON.stringify(value)),
  );
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(data)) };
}

export async function decryptJson(key, context, envelope) {
  const iv = base64ToBytes(envelope.iv);
  if (iv.length !== 12) throw new Error("Invalid IV");
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: encode.encode(context) },
    key, base64ToBytes(envelope.data),
  );
  return JSON.parse(decode.decode(clear));
}
