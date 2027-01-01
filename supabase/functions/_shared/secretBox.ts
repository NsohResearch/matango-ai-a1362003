// Encrypts channel access keys before they are stored, and signs the value that
// ties a channel sign-in to the person who started it.
const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function secret() {
  const value = Deno.env.get("SOCIAL_TOKEN_SECRET");
  if (!value) throw new Error("SOCIAL_TOKEN_SECRET is not set");
  return value;
}
const aes = async () => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(`tokens:${secret()}`)), "AES-GCM", false, ["encrypt", "decrypt"]);
const hmac = () => crypto.subtle.importKey("raw", enc.encode(`state:${secret()}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export async function encrypt(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(), enc.encode(text)));
  return `${b64(iv)}.${b64(body)}`;
}
export async function decrypt(stored: string) {
  const [iv, body] = stored.split(".").map(unb64);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await aes(), body));
}

export interface SignInState { user: string; platform: "facebook" | "instagram"; origin: string; expires: number }

export async function signState(state: SignInState) {
  const body = b64(enc.encode(JSON.stringify(state)));
  return `${body}.${b64(new Uint8Array(await crypto.subtle.sign("HMAC", await hmac(), enc.encode(body))))}`;
}
export async function readState(value: string): Promise<SignInState | null> {
  try {
    const [body, signature] = value.split(".");
    if (!await crypto.subtle.verify("HMAC", await hmac(), unb64(signature), enc.encode(body))) return null;
    const state = JSON.parse(new TextDecoder().decode(unb64(body))) as SignInState;
    return state.expires > Date.now() ? state : null;
  } catch {
    return null;
  }
}
