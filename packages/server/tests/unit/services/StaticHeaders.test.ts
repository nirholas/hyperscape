/**
 * Static route header policy tests.
 *
 * Boots a real Fastify instance with the real @fastify/static plugin and
 * registers each header helper the way http-server.ts does. @fastify/static
 * 10 hands setHeaders a Fastify reply (not a raw ServerResponse), so every
 * helper has to set headers through reply.header().
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import statics from "@fastify/static";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  setAssetHeaders,
  setManifestHeaders,
  setStaticHeaders,
  setSystemsHeaders,
  setWebHeaders,
} from "../../../src/startup/static-headers.js";

describe("static route headers", () => {
  let root: string;
  let app: FastifyInstance;

  beforeAll(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "static-headers-"));
    const dirs = ["pub", "assets", "manifests", "web", "dist"];
    for (const dir of dirs) fs.mkdirSync(path.join(root, dir));
    fs.writeFileSync(path.join(root, "pub", "app.js"), "export {};");
    fs.writeFileSync(path.join(root, "pub", "index.html"), "<html></html>");
    fs.writeFileSync(path.join(root, "assets", "model.glb"), "glb");
    fs.writeFileSync(path.join(root, "assets", "theme.mp3"), "mp3");
    fs.writeFileSync(path.join(root, "manifests", "items.json"), "{}");
    fs.writeFileSync(path.join(root, "web", "physx.wasm"), "wasm");
    fs.writeFileSync(path.join(root, "dist", "system.js"), "export {};");

    app = Fastify();
    const routes: Array<[string, string, Parameters<typeof statics>[1]["setHeaders"]]> = [
      ["pub", "/", setStaticHeaders],
      ["assets", "/assets/world/", setAssetHeaders],
      ["manifests", "/manifests/", setManifestHeaders],
      ["web", "/web/", setWebHeaders],
      ["dist", "/dist/", setSystemsHeaders],
    ];
    for (const [dir, prefix, setHeaders] of routes) {
      await app.register(statics, {
        root: path.join(root, dir),
        prefix,
        decorateReply: false,
        setHeaders,
      });
    }
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("serves public scripts with the short cache and isolation headers", async () => {
    const res = await app.inject("/app.js");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    expect(res.headers["cross-origin-embedder-policy"]).toBe("require-corp");
    expect(res.headers["cross-origin-opener-policy"]).toBe("same-origin");
  });

  it("never caches public html", async () => {
    const res = await app.inject("/index.html");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe(
      "no-cache, no-store, must-revalidate",
    );
    expect(res.headers["pragma"]).toBe("no-cache");
  });

  it("serves world assets as immutable with their media types", async () => {
    const glb = await app.inject("/assets/world/model.glb");
    expect(glb.statusCode).toBe(200);
    expect(glb.headers["content-type"]).toBe("model/gltf-binary");
    expect(glb.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );

    const mp3 = await app.inject("/assets/world/theme.mp3");
    expect(mp3.statusCode).toBe(200);
    expect(mp3.headers["content-type"]).toBe("audio/mpeg");
    expect(mp3.headers["accept-ranges"]).toBe("bytes");
  });

  it("serves manifests as revalidating json with CORS", async () => {
    const res = await app.inject("/manifests/items.json");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("application/json; charset=utf-8");
    expect(res.headers["cache-control"]).toBe(
      "public, max-age=300, must-revalidate",
    );
    expect(res.headers["access-control-allow-origin"]).toBe("*");
  });

  it("serves PhysX wasm under /web/ with the wasm media type", async () => {
    const res = await app.inject("/web/physx.wasm");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("application/wasm");
    expect(res.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(res.headers["access-control-allow-origin"]).toBe("*");
  });

  it("serves system bundles under /dist/ with CORS for GET", async () => {
    const res = await app.inject("/dist/system.js");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    expect(res.headers["access-control-allow-methods"]).toBe("GET");
  });
});
