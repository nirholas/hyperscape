/**
 * Response header policies for the static file routes registered in http-server.ts.
 */

/**
 * The slice of the Fastify reply that @fastify/static passes to setHeaders.
 * Since @fastify/static 10 the callback receives a Fastify reply, not the
 * raw ServerResponse, so headers go through reply.header().
 */
export type StaticReply = { header: (k: string, v: string) => unknown };

/**
 * Set headers for public static files
 *
 * Configures caching and MIME types for scripts, CSS, HTML, and WASM files.
 *
 * @param res - HTTP response object
 * @param filePath - Path to the file being served
 */
export function setStaticHeaders(
  res: StaticReply,
  filePath: string,
): void {
  if (filePath.endsWith(".wasm")) {
    res.header("Content-Type", "application/wasm");
    res.header("Cache-Control", "public, max-age=3600");
  } else if (filePath.endsWith(".js")) {
    res.header("Content-Type", "application/javascript; charset=utf-8");
    if (filePath.includes("/assets/")) {
      res.header("Cache-Control", "public, max-age=31536000, immutable");
    } else {
      res.header("Cache-Control", "public, max-age=300");
    }
  } else if (filePath.endsWith(".css")) {
    res.header("Content-Type", "text/css; charset=utf-8");
    if (filePath.includes("/assets/")) {
      res.header("Cache-Control", "public, max-age=31536000, immutable");
    } else {
      res.header("Cache-Control", "public, max-age=300");
    }
  } else if (filePath.endsWith(".html")) {
    res.header("Cache-Control", "no-cache, no-store, must-revalidate");
    res.header("Pragma", "no-cache");
    res.header("Expires", "0");
  } else {
    res.header("Cache-Control", "public, max-age=300");
  }

  // Security headers for SharedArrayBuffer support
  res.header("Cross-Origin-Embedder-Policy", "require-corp");
  res.header("Cross-Origin-Opener-Policy", "same-origin");
}

/**
 * Set headers for manifest files
 *
 * Manifests use shorter cache times to allow for updates while still
 * providing reasonable caching. ETags are used for cache validation.
 *
 * @param res - HTTP response object
 * @param filePath - Path to the manifest being served
 */
export function setManifestHeaders(
  res: StaticReply,
  _filePath: string,
): void {
  res.header("Content-Type", "application/json; charset=utf-8");
  // Short cache with revalidation - manifests can change but shouldn't
  // cause excessive requests. 5 minutes cache, must revalidate after.
  res.header("Cache-Control", "public, max-age=300, must-revalidate");
  // CORS headers for client access
  res.header("Access-Control-Allow-Origin", "*");
}

/**
 * Set headers for asset files
 *
 * Configures aggressive caching and MIME types for models, audio, etc.
 *
 * @param res - HTTP response object
 * @param filePath - Path to the asset being served
 */
export function setAssetHeaders(
  res: StaticReply,
  filePath: string,
): void {
  // Set MIME types
  if (filePath.endsWith(".wasm")) {
    res.header("Content-Type", "application/wasm");
    res.header("Accept-Ranges", "bytes");
  } else if (filePath.endsWith(".mp3")) {
    res.header("Content-Type", "audio/mpeg");
    res.header("Accept-Ranges", "bytes");
  } else if (filePath.endsWith(".ogg")) {
    res.header("Content-Type", "audio/ogg");
    res.header("Accept-Ranges", "bytes");
  } else if (filePath.endsWith(".wav")) {
    res.header("Content-Type", "audio/wav");
    res.header("Accept-Ranges", "bytes");
  } else if (filePath.endsWith(".glb")) {
    res.header("Content-Type", "model/gltf-binary");
  }

  // Aggressive caching for assets (immutable, 1 year)
  res.header("Cache-Control", "public, max-age=31536000, immutable");
  res.header("Expires", new Date(Date.now() + 31536000000).toUTCString());
}

/**
 * Set headers for PhysX WASM files served under /web/
 *
 * @param res - HTTP response object
 * @param filePath - Path to the file being served
 */
export function setWebHeaders(
  res: StaticReply,
  filePath: string,
): void {
  if (filePath.endsWith(".wasm")) {
    res.header("Content-Type", "application/wasm");
  }
  res.header("Cache-Control", "public, max-age=31536000, immutable");
  res.header("Access-Control-Allow-Origin", "*");
}

/**
 * Set headers for system plugin bundles served under /dist/
 *
 * @param res - HTTP response object
 */
export function setSystemsHeaders(res: StaticReply): void {
  res.header("Cache-Control", "public, max-age=300");
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET");
}
