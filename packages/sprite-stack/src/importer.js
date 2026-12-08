/** Portable v1 assets. Source pixels use +X right, +Y down; slices ascend +Z. */
export const ASSET_LIMITS = Object.freeze({ dimension: 512, slices: 256, pixels: 4_194_304, bytes: 64 * 1024 * 1024 });
const fail = message => { throw new TypeError(`Sprite stack: ${message}`); };
const positive = x => Number.isFinite(x) && x > 0;
const pair = x => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite);
export function validateAsset(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('asset must be an object');
  if (data.version !== 1) fail('version must be 1');
  for (const key of ['width', 'height']) if (!Number.isInteger(data[key]) || data[key] < 1 || data[key] > ASSET_LIMITS.dimension) fail(`${key} must be an integer from 1 to ${ASSET_LIMITS.dimension}`);
  if (!pair(data.pivot)) fail('pivot must contain two finite source-pixel coordinates');
  if (!pair(data.footprint) || !data.footprint.every(positive)) fail('footprint must contain two positive world dimensions');
  if (!positive(data.spacing)) fail('spacing must be positive and finite');
  if (data.orientation !== '+y') fail('orientation must be +y (rotate the instance for other facings)');
  if (!Array.isArray(data.slices) || !data.slices.length || data.slices.length > ASSET_LIMITS.slices) fail(`slices must contain 1–${ASSET_LIMITS.slices} ordered layers`);
  if (data.width * data.height * data.slices.length > ASSET_LIMITS.pixels) fail('asset exceeds decoded pixel budget');
  for (const [index, slice] of data.slices.entries()) {
    const prefix = `slice ${index}`;
    if (!slice || typeof slice !== 'object') fail(`${prefix} must be an object`);
    if (slice.format === 'rgba') {
      if (!Array.isArray(slice.data) || slice.data.length !== data.width * data.height * 4) fail(`${prefix} RGBA length does not match dimensions`);
      if (!Array.from(slice.data).every(n => Number.isInteger(n) && n >= 0 && n <= 255)) fail(`${prefix} RGBA values must be integers 0–255`);
      if ('src' in slice) fail(`${prefix} cannot combine RGBA and PNG sources`);
    } else if (slice.format === 'png') {
      if (typeof slice.src !== 'string' || !slice.src.trim() || slice.src.length > 4096) fail(`${prefix} PNG src must be a nonempty URL`);
      if ('data' in slice) fail(`${prefix} cannot combine PNG and RGBA data`);
    } else fail(`${prefix} format must be rgba or png`);
  }
  return data;
}
function safeURL(src, baseURL) {
  const base = new URL(baseURL ?? globalThis.location?.href ?? 'http://localhost/');
  const url = new URL(src, base);
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== base.origin || url.username || url.password) fail('asset URLs must be same-origin HTTP(S), without credentials');
  return url;
}
async function fetchBytes(url, signal) {
  const response = await fetch(url, { signal, credentials: 'same-origin', redirect: 'error' });
  if (!response.ok) fail(`could not load ${url.pathname}: HTTP ${response.status}`);
  if (Number(response.headers.get('content-length')) > ASSET_LIMITS.bytes) fail('download exceeds byte budget');
  // Stream with a cap rather than trusting a server Content-Length header.
  const reader = response.body.getReader(); const chunks = []; let length = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; length += value.byteLength; if (length > ASSET_LIMITS.bytes) fail('download exceeds byte budget'); chunks.push(value); } }
  catch (error) { await reader.cancel(); throw error; }
  finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}
/** Load JSON URL or validated descriptor; caller may abort in-flight work. Owns decoded slices. */
export async function loadAsset(source, { baseURL = globalThis.location?.href, signal } = {}) {
  let data = source;
  if (typeof source === 'string' || source instanceof URL) {
    const url = safeURL(String(source), baseURL);
    try { data = JSON.parse(new TextDecoder().decode(await fetchBytes(url, signal))); }
    catch (error) { throw new Error(`Sprite stack: failed to read JSON ${url.pathname}: ${error.message}`, { cause: error }); }
    baseURL = url.href;
  }
  validateAsset(data);
  const slices = [];
  try {
    for (let index = 0; index < data.slices.length; index++) {
      signal?.throwIfAborted();
      const slice = data.slices[index];
      if (slice.format === 'rgba') {
        const canvas = document.createElement('canvas'); canvas.width = data.width; canvas.height = data.height;
        const ctx = canvas.getContext('2d'); if (!ctx) fail('Canvas2D is unavailable');
        ctx.putImageData(new ImageData(new Uint8ClampedArray(slice.data), data.width, data.height), 0, 0);
        slices.push(canvas);
      } else {
        const bytes = await fetchBytes(safeURL(slice.src, baseURL), signal);
        if (bytes.length < 24 || ![137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v)) fail(`slice ${index} is not a PNG`);
        const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        if (header.getUint32(16) !== data.width || header.getUint32(20) !== data.height) fail(`slice ${index} PNG dimensions do not match metadata`);
        let image;
        try { image = await createImageBitmap(new Blob([bytes], { type: 'image/png' })); }
        catch (error) { fail(`slice ${index} PNG is corrupt: ${error.message}`); }
        if (image.width !== data.width || image.height !== data.height) { image.close(); fail(`slice ${index} decoded dimensions do not match metadata`); }
        slices.push(image);
      }
    }
    // The final browser decode can finish after cancellation.
    signal?.throwIfAborted();
  } catch (error) { slices.forEach(releaseSlice); throw error; }
  let disposed = false;
  return { version: 1, name: data.name ?? 'Untitled stack', width: data.width, height: data.height,
    pivot: [...data.pivot], footprint: [...data.footprint], spacing: data.spacing, orientation: data.orientation, slices,
    dispose() { if (disposed) return; disposed = true; slices.forEach(releaseSlice); slices.length = 0; } };
}
function releaseSlice(slice) { if (typeof slice.close === 'function') slice.close(); else { slice.width = 0; slice.height = 0; } }
