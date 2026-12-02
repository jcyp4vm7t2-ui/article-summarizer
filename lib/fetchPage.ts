import "server-only";
import { lookup } from "node:dns/promises";
import net from "node:net";
import { AppError } from "./errors";

const MAX_BYTES = 3_000_000; // download cap: we stop reading here and use what we have
const MAX_TEXT_CHARS = 60_000; // readable text beyond this is cut off before the LLM
const MIN_TEXT_CHARS = 200;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

/** True for loopback, private, link-local, CGNAT, multicast and unspecified addresses. */
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v === "::" || v === "::1") return true;
  if (/^(fc|fd|fe8|fe9|fea|feb)/.test(v)) return true; // ULA + link-local
  if (v.startsWith("::ffff:")) {
    const rest = v.slice(7);
    return net.isIPv4(rest) ? isPrivateIp(rest) : true; // hex form: just block
  }
  return false;
}

/** SSRF guard: only public http(s) hosts. */
async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AppError("INVALID_URL", 400, "That doesn't look like a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new AppError("INVALID_URL", 400, "Only http and https URLs are supported.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new AppError("BLOCKED_URL", 400, "That address is not allowed.");
  }
  let addresses: string[];
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new AppError("FETCH_FAILED", 502, "Could not find that website.");
    }
  }
  if (addresses.length === 0 || addresses.some(isPrivateIp)) {
    throw new AppError("BLOCKED_URL", 400, "That address is not allowed.");
  }
  return url;
}

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
    if (total > MAX_BYTES) {
      // Huge page: keep what we have and stop downloading (we summarize the start).
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchPageText(rawUrl: string): Promise<{ url: string; text: string }> {
  let url = await assertPublicUrl(rawUrl.trim());
  const submitted = url.toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual", // re-check every hop so a redirect can't reach a private IP
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": "ArticleSummarizerBot/1.0", accept: "text/html,text/plain" },
      });
    } catch {
      throw new AppError("FETCH_FAILED", 502, "Could not load that page (timeout or network error).");
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new AppError("FETCH_FAILED", 502, "Bad redirect from that page.");
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }
    if (!res.ok) {
      throw new AppError("FETCH_FAILED", 502, `The page responded with an error (${res.status}).`);
    }
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) {
      throw new AppError("NOT_HTML", 415, "That URL is not a web page or text document.");
    }
    const body = await readCapped(res);
    const text = /html/i.test(type) ? htmlToText(body) : body.trim();
    if (text.length < MIN_TEXT_CHARS) {
      throw new AppError("NO_CONTENT", 422, "Not enough readable text on that page (it may need JavaScript to load).");
    }
    // Long article: summarize the first part instead of failing.
    return { url: submitted, text: text.slice(0, MAX_TEXT_CHARS) };
  }
  throw new AppError("FETCH_FAILED", 502, "Too many redirects.");
}
