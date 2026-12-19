// Mock tests for the Shorts media handler's Range behaviour.
// Run: node --test worker-media-range.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const KEY = "user/u_test/clip.mp4";
const DATA = new TextEncoder().encode("0123456789abcdef"); // 16 bytes

// R2 stand-in. Like real R2 it reports obj.range even for a full-object
// read, and throws error 10039 for an unsatisfiable range.
function mockBucket() {
  const makeObj = (body, range) => ({
    body,
    size: DATA.length,
    range,
    httpEtag: '"test-etag"',
    writeHttpMetadata(headers) { headers.set("content-type", "video/mp4"); },
  });
  return {
    async get(key, opts) {
      if (key !== KEY) return null;
      const header = opts && opts.range instanceof Headers ? opts.range.get("range") : null;
      if (!header) return makeObj(DATA, { offset: 0, length: DATA.length });
      const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
      let start, end;
      if (m[1] === "") {
        const n = parseInt(m[2], 10);
        if (n <= 0) throw new Error("10039: range not satisfiable");
        start = Math.max(0, DATA.length - n);
        end = DATA.length - 1;
      } else {
        start = parseInt(m[1], 10);
        end = m[2] === "" ? DATA.length - 1 : Math.min(parseInt(m[2], 10), DATA.length - 1);
        if (start >= DATA.length || end < start) throw new Error("10039: range not satisfiable");
      }
      return makeObj(DATA.slice(start, end + 1), { offset: start, length: end - start + 1 });
    },
    async head(key) {
      if (key !== KEY) return null;
      return makeObj(undefined, undefined);
    },
  };
}

const env = {
  POSTS_KV: {
    async get(key) {
      return key === "shorts:approved" ? [{ key: KEY }] : null;
    },
  },
  SHORTS_BUCKET: mockBucket(),
};

function mediaRequest(headers = {}, method = "GET") {
  return new Request(`https://research.example/shorts/media/${KEY}`, { method, headers });
}

test("no Range header -> 200 full object, no Content-Range", async () => {
  const res = await worker.fetch(mediaRequest(), env, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-range"), null);
  assert.equal(res.headers.get("content-length"), "16");
  assert.equal(res.headers.get("accept-ranges"), "bytes");
  assert.equal(await res.text(), "0123456789abcdef");
});

test("Range bytes=2-5 -> 206 with Content-Range and partial length", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=2-5" }), env, {});
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 2-5/16");
  assert.equal(res.headers.get("content-length"), "4");
  assert.equal(await res.text(), "2345");
});

test("open range bytes=10- -> 206 to end of object", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=10-" }), env, {});
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 10-15/16");
  assert.equal(res.headers.get("content-length"), "6");
  assert.equal(await res.text(), "abcdef");
});

test("suffix range bytes=-4 -> 206 last bytes", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=-4" }), env, {});
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 12-15/16");
  assert.equal(res.headers.get("content-length"), "4");
  assert.equal(await res.text(), "cdef");
});

test("range end past object size is clamped", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=14-999" }), env, {});
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 14-15/16");
  assert.equal(res.headers.get("content-length"), "2");
  assert.equal(await res.text(), "ef");
});

test("unsatisfiable range -> 416 with Content-Range bytes */size", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=100-200" }), env, {});
  assert.equal(res.status, 416);
  assert.equal(res.headers.get("content-range"), "bytes */16");
});

test("HEAD -> 200 headers only, full Content-Length", async () => {
  const res = await worker.fetch(mediaRequest({}, "HEAD"), env, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-length"), "16");
  assert.equal(res.headers.get("content-range"), null);
  assert.equal(await res.text(), "");
});

test("HEAD with suffix range -> 206 headers only", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=-4" }, "HEAD"), env, {});
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 12-15/16");
  assert.equal(res.headers.get("content-length"), "4");
  assert.equal(await res.text(), "");
});

test("HEAD unsatisfiable range -> 416", async () => {
  const res = await worker.fetch(mediaRequest({ Range: "bytes=100-" }, "HEAD"), env, {});
  assert.equal(res.status, 416);
  assert.equal(res.headers.get("content-range"), "bytes */16");
});

test("unversioned media URL -> must-revalidate (bad cache can't stick)", async () => {
  const res = await worker.fetch(mediaRequest(), env, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=0, must-revalidate");
});

test("versioned media URL (?mv=2) -> immutable long cache", async () => {
  const req = new Request(`https://research.example/shorts/media/${KEY}?mv=2`);
  const res = await worker.fetch(req, env, {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable");
});
