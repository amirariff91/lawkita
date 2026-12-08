import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getIndexNowKey, INDEXNOW_KEY_PATTERN } from "@/lib/env";
import {
  INDEXNOW_ENDPOINT,
  MAX_URLS_PER_REQUEST,
  assertSendAllowed,
  buildPayloads,
  parseIndexNowArgs,
  parseUrlList,
  sendPayloads,
  siteHost,
  validateUrls,
} from "./indexnow-ping";

const HOST = "lawkita.com";
const KEY = "test-key-12345678";

describe("parseIndexNowArgs", () => {
  test("defaults to a dry run with URLs from arguments", () => {
    expect(parseIndexNowArgs(["https://lawkita.com/lawyers"])).toEqual({
      command: "ping",
      urls: ["https://lawkita.com/lawyers"],
      file: null,
      apply: false,
      confirmHost: null,
    });
    expect(parseIndexNowArgs(["--dry-run", "--file", "urls.txt"])).toMatchObject({ apply: false, file: "urls.txt" });
  });

  test("--apply needs --confirm-host and cannot be combined with --dry-run", () => {
    expect(() => parseIndexNowArgs(["--apply", "https://lawkita.com/"])).toThrow("--apply requires --confirm-host");
    expect(() => parseIndexNowArgs(["--apply", "--dry-run", "--confirm-host", HOST, "https://lawkita.com/"])).toThrow(
      "cannot be combined",
    );
    expect(parseIndexNowArgs(["--apply", "--confirm-host", "LawKita.com", "https://lawkita.com/"])).toMatchObject({
      apply: true,
      confirmHost: "lawkita.com",
    });
  });

  test("rejects empty flags, missing URLs and unknown options", () => {
    expect(() => parseIndexNowArgs([])).toThrow("at least one URL");
    expect(() => parseIndexNowArgs(["--confirm-host", "", "https://lawkita.com/"])).toThrow("cannot be empty");
    expect(() => parseIndexNowArgs(["--file", " "])).toThrow("cannot be empty");
    expect(() => parseIndexNowArgs(["--yes", "https://lawkita.com/"])).toThrow();
    expect(parseIndexNowArgs(["--help"])).toEqual({ command: "help" });
  });
});

describe("URL list and validation", () => {
  test("parseUrlList skips blank lines and comments", () => {
    expect(parseUrlList("# changed today\nhttps://lawkita.com/a\r\n\n  https://lawkita.com/b  \n")).toEqual([
      "https://lawkita.com/a",
      "https://lawkita.com/b",
    ]);
  });

  test("siteHost requires an https origin", () => {
    expect(siteHost("https://lawkita.com")).toBe(HOST);
    expect(() => siteHost("http://127.0.0.1:4321")).toThrow("must be https");
    expect(() => siteHost("not a url")).toThrow("not a valid URL");
  });

  test("accepts same-host https URLs, drops fragments and duplicates", () => {
    expect(
      validateUrls(
        ["https://lawkita.com/lawyers/a", "https://lawkita.com/lawyers/a#contact", "https://LAWKITA.com/firms?page=2"],
        HOST,
      ),
    ).toEqual(["https://lawkita.com/lawyers/a", "https://lawkita.com/firms?page=2"]);
  });

  test("rejects http, other hosts, subdomains, credentials and relative URLs", () => {
    expect(() => validateUrls(["http://lawkita.com/lawyers"], HOST)).toThrow("Only https");
    expect(() => validateUrls(["https://example.com/lawyers"], HOST)).toThrow("not on lawkita.com");
    expect(() => validateUrls(["https://www.lawkita.com/lawyers"], HOST)).toThrow("not on lawkita.com");
    expect(() => validateUrls(["https://lawkita.com.evil.test/x"], HOST)).toThrow("not on lawkita.com");
    expect(() => validateUrls(["https://user:pw@lawkita.com/x"], HOST)).toThrow("credentials");
    expect(() => validateUrls(["/lawyers"], HOST)).toThrow("Not an absolute URL");
    expect(() => validateUrls(["ftp://lawkita.com/x"], HOST)).toThrow("Only https");
    expect(() => validateUrls([], HOST)).toThrow("No URLs");
  });
});

describe("payload chunking", () => {
  test("builds host, key, keyLocation and urlList", () => {
    expect(buildPayloads(["https://lawkita.com/a"], HOST, KEY)).toEqual([
      { host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: ["https://lawkita.com/a"] },
    ]);
  });

  test("splits at 10,000 URLs per request without losing or reordering any", () => {
    const urls = Array.from({ length: 25_001 }, (_, i) => `https://lawkita.com/p/${i}`);
    const payloads = buildPayloads(urls, HOST, KEY);
    expect(MAX_URLS_PER_REQUEST).toBe(10_000);
    expect(payloads.map((p) => p.urlList.length)).toEqual([10_000, 10_000, 5_001]);
    expect(payloads.flatMap((p) => p.urlList)).toEqual(urls);
    expect(buildPayloads(urls.slice(0, 10_000), HOST, KEY)).toHaveLength(1);
    expect(buildPayloads(urls.slice(0, 5), HOST, KEY, 2).map((p) => p.urlList.length)).toEqual([2, 2, 1]);
  });

  test("refuses chunk sizes outside 1..10,000", () => {
    expect(() => buildPayloads(["https://lawkita.com/a"], HOST, KEY, 0)).toThrow();
    expect(() => buildPayloads(["https://lawkita.com/a"], HOST, KEY, 10_001)).toThrow();
  });
});

describe("send guards", () => {
  test("sends only with --apply, a matching --confirm-host and a key", () => {
    expect(() => assertSendAllowed({ apply: false, confirmHost: HOST, host: HOST, key: KEY })).toThrow("--apply");
    expect(() => assertSendAllowed({ apply: true, confirmHost: null, host: HOST, key: KEY })).toThrow("--confirm-host");
    expect(() => assertSendAllowed({ apply: true, confirmHost: "staging.lawkita.com", host: HOST, key: KEY })).toThrow(
      "does not match",
    );
    expect(() => assertSendAllowed({ apply: true, confirmHost: HOST, host: HOST, key: undefined })).toThrow("INDEXNOW_KEY");
    expect(assertSendAllowed({ apply: true, confirmHost: HOST, host: HOST, key: KEY })).toBe(KEY);
  });

  test("sendPayloads posts JSON to the IndexNow endpoint and stops on an error status (fake fetch)", async () => {
    const calls: { url: string; body: string; type: string }[] = [];
    const payloads = buildPayloads(["https://lawkita.com/a", "https://lawkita.com/b"], HOST, KEY, 1);
    const ok = await sendPayloads(payloads, async (url, init) => {
      calls.push({ url, body: init.body, type: init.headers["Content-Type"] });
      return { status: 202 };
    });
    expect(ok).toEqual([202, 202]);
    expect(calls.map((c) => c.url)).toEqual([INDEXNOW_ENDPOINT, INDEXNOW_ENDPOINT]);
    expect(JSON.parse(calls[0].body)).toEqual(payloads[0]);
    expect(calls[0].type).toBe("application/json; charset=utf-8");

    let count = 0;
    await expect(
      sendPayloads(payloads, async () => {
        count++;
        return { status: 403 };
      }),
    ).rejects.toThrow("HTTP 403");
    expect(count).toBe(1);
  });
});

describe("INDEXNOW_KEY env helper", () => {
  const prev = process.env.INDEXNOW_KEY;
  afterEach(() => {
    if (prev === undefined) delete process.env.INDEXNOW_KEY;
    else process.env.INDEXNOW_KEY = prev;
  });

  test("accepts 8-128 chars of [A-Za-z0-9-] only", () => {
    delete process.env.INDEXNOW_KEY;
    expect(getIndexNowKey()).toBeUndefined();
    for (const bad of ["short", "has space here", "under_score1", "../../etc", "a".repeat(129)]) {
      process.env.INDEXNOW_KEY = bad;
      expect({ bad, key: getIndexNowKey() }).toEqual({ bad, key: undefined });
    }
    for (const good of [KEY, "ABCdef12", "a".repeat(128)]) {
      process.env.INDEXNOW_KEY = good;
      expect(getIndexNowKey()).toBe(good);
      expect(INDEXNOW_KEY_PATTERN.test(good)).toBe(true);
    }
  });
});

describe("wiring", () => {
  const root = join(import.meta.dir, "..");

  test("package.json runs the ping without a .env fallback", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts["indexnow:ping"]).toBe("bun --no-env-file run scripts/indexnow-ping.ts");
  });

  test("the key-file route reads the key through env.ts and 404s otherwise", () => {
    const route = readFileSync(join(root, "src/pages/[key].txt.ts"), "utf8");
    expect(route).toContain('import { getIndexNowKey } from "@/lib/env"');
    expect(route).toContain("if (!key || context.params.key !== key) return endpointNotFound(context);");
    expect(route).not.toContain("process.env");
  });

  test(".env.example documents INDEXNOW_KEY commented out", () => {
    expect(readFileSync(join(root, ".env.example"), "utf8")).toMatch(/^# INDEXNOW_KEY=""$/m);
  });
});
