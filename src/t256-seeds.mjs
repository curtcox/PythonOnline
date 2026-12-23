import { cidLength, isCID, loadContent, selfHostedSource } from '../vendor/fragment-kit-v0.12.1/src/index.js';

const TOKEN = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{94}(?![A-Za-z0-9_-])/g;

/**
 * Verified bytes for the 256t strings a program names that the app hosts itself (`selfHosted`
 * in fragment-kit.config.json), followed through any 256t strings those texts name. The worker
 * writes them where Python's t256.seeded() reads them before any 256t server. Unlisted CIDs are
 * left to t256; a copy that cannot be read is skipped.
 */
export function createT256Seeds({ config, fetchSource = (...args) => fetch(...args) }) {
  const copies = new Map(), decoder = new TextDecoder();
  return async function seeds(source) {
    const local = selfHostedSource(config.selfHosted, { fetchSource });
    if (!local) return null;
    const result = {}, seen = new Set(), queue = [String(source)];
    while (queue.length) for (const [cid] of queue.shift().matchAll(TOKEN)) {
      if (seen.has(cid) || !isCID(cid) || cidLength(cid) <= 64) continue;
      seen.add(cid);
      if (!await local.has(cid)) continue;
      if (!copies.has(cid)) {
        try { copies.set(cid, await loadContent(cid, { maxBytes: config.maxBytes, fetchSource, selfHosted: local })); }
        catch { continue; }
      }
      result[cid] = copies.get(cid); queue.push(decoder.decode(copies.get(cid)));
    }
    return Object.keys(result).length ? result : null;
  };
}
