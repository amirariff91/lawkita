/**
 * IndexNow ping CLI: tells IndexNow-enabled search engines that URLs changed.
 *
 * Usage:
 *   bun run indexnow:ping [--file urls.txt] [url ...]                     dry run (default)
 *   bun run indexnow:ping --dry-run [--file urls.txt] [url ...]           dry run (explicit)
 *   bun run indexnow:ping --apply --confirm-host lawkita.com [--file urls.txt] [url ...]
 *
 * Safety (same convention as scripts/claims-cli.ts):
 * - The default is a dry run: it validates the URLs, prints the exact JSON
 *   payload(s) that would be POSTed, and sends nothing.
 * - It sends only with --apply AND --confirm-host equal to the URL host AND
 *   INDEXNOW_KEY exported (8 to 128 chars of [A-Za-z0-9-]). The key file
 *   /<INDEXNOW_KEY>.txt must already be live on that host.
 * - Every URL must be https and on the site host (APP_URL, default
 *   https://lawkita.com). Duplicates are dropped; payloads hold at most
 *   10,000 URLs each, as the IndexNow protocol requires.
 *
 * The `indexnow:ping` package script runs with `bun --no-env-file`, so a stray
 * repo `.env` can never supply the key or the host: export them in the shell.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { getAppUrl, getIndexNowKey } from "@/lib/env";

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const MAX_URLS_PER_REQUEST = 10_000;
export const MAX_URL_LENGTH = 2048;

export const USAGE = `LawKita IndexNow ping
  indexnow:ping [--dry-run] [--file <path>] [url ...]
  indexnow:ping --apply --confirm-host <host> [--file <path>] [url ...]

  URLs come from arguments and/or a file (one per line; blank lines and # comments ignored).
  Every URL must be https and on the site host (APP_URL, default https://lawkita.com).
  Default is a dry run that prints the payload and sends nothing. Sending needs --apply,
  --confirm-host equal to the URL host, and INDEXNOW_KEY exported in the shell.
`;

export type IndexNowCliCommand =
  | { command: "help" }
  | { command: "ping"; urls: string[]; file: string | null; apply: boolean; confirmHost: string | null };

/** Pure argv parser/validator. Throws with a user-facing message on bad input. */
export function parseIndexNowArgs(argv: readonly string[]): IndexNowCliCommand {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    strict: true,
    options: {
      file: { type: "string" },
      apply: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      "confirm-host": { type: "string" },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) return { command: "help" };
  const apply = Boolean(values.apply);
  if (apply && values["dry-run"]) throw new Error("--apply and --dry-run cannot be combined");

  const rawConfirm = values["confirm-host"];
  if (rawConfirm !== undefined && !rawConfirm.trim()) throw new Error("--confirm-host cannot be empty");
  if (apply && rawConfirm === undefined) {
    throw new Error("--apply requires --confirm-host <host> (for example --confirm-host lawkita.com)");
  }

  const rawFile = values.file;
  if (rawFile !== undefined && !rawFile.trim()) throw new Error("--file cannot be empty");
  const file = rawFile?.trim() ?? null;
  if (positionals.length === 0 && file === null) {
    throw new Error("Give at least one URL or --file <path>");
  }

  return {
    command: "ping",
    urls: [...positionals],
    file,
    apply,
    confirmHost: rawConfirm?.trim().toLowerCase() ?? null,
  };
}

/** URLs from a list file: one per line, blank lines and `#` comments ignored. */
export function parseUrlList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

/** Host of the site origin; the origin itself must be https. */
export function siteHost(appUrl: string): string {
  let url: URL;
  try {
    url = new URL(appUrl);
  } catch {
    throw new Error("APP_URL is not a valid URL");
  }
  if (url.protocol !== "https:") throw new Error(`APP_URL must be https to ping IndexNow (got ${url.protocol}//${url.host})`);
  return url.host.toLowerCase();
}

/**
 * Validate and normalise URLs: https only, the site host only, no
 * credentials, no fragments (dropped), duplicates removed in order.
 */
export function validateUrls(raw: readonly string[], host: string): string[] {
  if (raw.length === 0) throw new Error("No URLs to submit");
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of raw) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`Not an absolute URL: ${value}`);
    }
    if (url.protocol !== "https:") throw new Error(`Only https URLs are allowed: ${value}`);
    if (url.username || url.password) throw new Error(`URLs must not contain credentials: ${url.host}${url.pathname}`);
    if (url.host.toLowerCase() !== host) throw new Error(`URL is not on ${host}: ${value}`);
    url.hash = "";
    const normalised = url.toString();
    if (normalised.length > MAX_URL_LENGTH) throw new Error(`URL longer than ${MAX_URL_LENGTH} characters: ${normalised.slice(0, 80)}...`);
    if (!seen.has(normalised)) {
      seen.add(normalised);
      out.push(normalised);
    }
  }
  return out;
}

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

/** Split URLs into IndexNow payloads of at most `chunkSize` URLs each. */
export function buildPayloads(
  urls: readonly string[],
  host: string,
  key: string,
  chunkSize: number = MAX_URLS_PER_REQUEST,
): IndexNowPayload[] {
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_URLS_PER_REQUEST) {
    throw new Error(`chunk size must be between 1 and ${MAX_URLS_PER_REQUEST}`);
  }
  const keyLocation = `https://${host}/${key}.txt`;
  const payloads: IndexNowPayload[] = [];
  for (let i = 0; i < urls.length; i += chunkSize) {
    payloads.push({ host, key, keyLocation, urlList: urls.slice(i, i + chunkSize) });
  }
  return payloads;
}

/**
 * Every guard that must hold before anything is sent. Returns the key to use.
 * Throws with the first failing guard.
 */
export function assertSendAllowed(input: { apply: boolean; confirmHost: string | null; host: string; key: string | undefined }): string {
  if (!input.apply) throw new Error("Refusing to send without --apply");
  if (!input.confirmHost) throw new Error("Refusing to send without --confirm-host");
  if (input.confirmHost !== input.host) {
    throw new Error(`--confirm-host ${input.confirmHost} does not match the URL host ${input.host}`);
  }
  if (!input.key) throw new Error("Refusing to send: INDEXNOW_KEY is not exported or is not 8-128 chars of [A-Za-z0-9-]");
  return input.key;
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ status: number }>;

/** POST each payload to IndexNow. Only called after assertSendAllowed. */
export async function sendPayloads(payloads: readonly IndexNowPayload[], fetchImpl: FetchLike): Promise<number[]> {
  const statuses: number[] = [];
  for (const payload of payloads) {
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
    });
    statuses.push(res.status);
    // 200 OK and 202 Accepted are success; anything else stops further requests.
    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`IndexNow returned HTTP ${res.status} for a batch of ${payload.urlList.length} URLs; stopped.`);
    }
  }
  return statuses;
}

async function main(): Promise<void> {
  const cmd = parseIndexNowArgs(process.argv.slice(2));
  if (cmd.command === "help") {
    console.log(USAGE);
    return;
  }

  const host = siteHost(getAppUrl());
  const fromFile = cmd.file ? parseUrlList(readFileSync(cmd.file, "utf8")) : [];
  const urls = validateUrls([...cmd.urls, ...fromFile], host);
  const key = getIndexNowKey();

  if (!cmd.apply) {
    const payloads = buildPayloads(urls, host, key ?? "<INDEXNOW_KEY not set>");
    console.log(`DRY RUN: nothing sent. ${urls.length} URL(s) on ${host} in ${payloads.length} request(s) to ${INDEXNOW_ENDPOINT}.`);
    if (!key) console.log("INDEXNOW_KEY is not exported (or malformed); --apply would refuse to send.");
    for (const payload of payloads) console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const sendKey = assertSendAllowed({ apply: cmd.apply, confirmHost: cmd.confirmHost, host, key });
  const payloads = buildPayloads(urls, host, sendKey);
  console.log(`Sending ${urls.length} URL(s) on ${host} in ${payloads.length} request(s) to ${INDEXNOW_ENDPOINT}.`);
  const statuses = await sendPayloads(payloads, (url, init) => fetch(url, init));
  console.log(`Done. HTTP status per request: ${statuses.join(", ")}`);
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
