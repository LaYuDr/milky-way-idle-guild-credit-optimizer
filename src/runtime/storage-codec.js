(function (root, factory) {
  const api = factory(
    typeof module !== "undefined" && module.exports ? require("../vendor/lz-string.js") : root.MwiGuildStorageLZ
  );
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MwiGuildStorageCodec = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (lz) {
  "use strict";

  const MARKER = "MWIGC:";
  const PREFIX = `${MARKER}1:`;
  const MIN_LENGTH = 4096;
  const MAX_LENGTH = 16 * 1024 * 1024;
  const CACHE_CHARACTERS = 2 * 1024 * 1024;
  const LARGE_CACHE_KEYS = new Set([
    "mwi-guild-credit-live-market-v1",
    "mwi-guild-credit-market-snapshot-v1",
    "mwi-official-item-name-catalog-v1"
  ]);

  function eligible(key) {
    return LARGE_CACHE_KEYS.has(key) || key.startsWith("mwi-guild-trial-history-v1:mwi-guild-building-planner-v1:");
  }

  // Integrity check for accidental corruption, not an authentication mechanism.
  function checksum(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function decode(value) {
    if (value === null || !value.startsWith(MARKER)) return value;
    if (!value.startsWith(PREFIX)) throw new Error("Unsupported compressed storage version");
    const lengthEnd = value.indexOf(":", PREFIX.length);
    if (lengthEnd < 0) throw new Error("Invalid compressed storage header");
    const checksumEnd = value.indexOf(":", lengthEnd + 1);
    if (checksumEnd < 0) throw new Error("Invalid compressed storage header");
    const lengthText = value.slice(PREFIX.length, lengthEnd);
    const length = Number(lengthText);
    const expectedChecksum = value.slice(lengthEnd + 1, checksumEnd);
    const data = value.slice(checksumEnd + 1);
    if (
      !/^[1-9][0-9]*$/.test(lengthText) ||
      !Number.isSafeInteger(length) ||
      length > MAX_LENGTH ||
      !/^[a-f0-9]{8}$/.test(expectedChecksum) ||
      data.length > MAX_LENGTH ||
      !data.length
    )
      throw new Error("Invalid compressed storage header");
    const text = lz.decompressFromUTF16(data, length);
    if (typeof text !== "string" || text.length !== length || checksum(text) !== expectedChecksum)
      throw new Error("Compressed storage integrity check failed");
    return text;
  }

  function encode(text, options) {
    if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) return text;
    const trustedJson = Boolean(options && options.trustedJson);
    const verify = !options || options.verify !== false;
    try {
      // Never migrate malformed JSON or non-JSON values merely by reading them.
      if (!trustedJson) JSON.parse(text);
      const encoded = `${PREFIX}${text.length}:${checksum(text)}:${lz.compressToUTF16(text)}`;
      if (encoded.length > text.length * 0.9) return text;
      if (!verify) return encoded;
      // Verify the entire original string, including unknown fields and precision,
      // before replacing an existing value with the smaller representation.
      return decode(encoded) === text ? encoded : text;
    } catch (_) {
      return text;
    }
  }

  function isRegenerableCacheKey(key) {
    return LARGE_CACHE_KEYS.has(key);
  }

  const GENERATION_KEY = "mwi-guild-storage-generation-v1";
  const guards = new WeakMap();
  const pauses = new WeakMap();

  // Old pages must not repopulate cleared data or overwrite an imported backup.
  // This guards only plugin-owned wrappers, never the game's native Storage.
  function guardStorage(storage) {
    if (!storage) return storage;
    if (guards.has(storage)) return guards.get(storage);
    const pause = { count: 0 };
    let generation;
    try {
      generation = storage.getItem(GENERATION_KEY);
    } catch (_) {
      // Preserve the existing graceful startup when storage access is denied.
    }
    function assertWritable() {
      if (pause.count) throw new Error("Plugin backup is pending; finish or cancel it before saving");
      const current = storage.getItem(GENERATION_KEY);
      if (generation === undefined) generation = current;
      if (generation !== current) throw new Error("Plugin data changed; reload this page before saving");
    }
    const guarded = {
      get length() {
        return storage.length;
      },
      key: (index) => storage.key(index),
      getItem: (key) => storage.getItem(key),
      setItem(key, value) {
        assertWritable();
        storage.setItem(key, value);
      },
      removeItem(key) {
        assertWritable();
        storage.removeItem(key);
      }
    };
    pauses.set(storage, pause);
    pauses.set(guarded, pause);
    guards.set(storage, guarded);
    guards.set(guarded, guarded);
    return guarded;
  }

  function pauseStorage(storage) {
    guardStorage(storage);
    const pause = pauses.get(storage);
    pause.count += 1;
    let active = true;
    return () => {
      if (active) pause.count -= 1;
      active = false;
    };
  }

  function createStorage(storage) {
    if (!storage) return storage;
    storage = guardStorage(storage);
    const cache = new Map();
    let cachedCharacters = 0;
    function remember(key, raw, text) {
      const previous = cache.get(key);
      if (previous) cachedCharacters -= previous.raw.length + previous.text.length;
      cache.delete(key);
      if (
        (raw !== text || (eligible(key) && text.length >= MIN_LENGTH)) &&
        raw.length + text.length <= CACHE_CHARACTERS
      ) {
        cache.set(key, { raw, text });
        cachedCharacters += raw.length + text.length;
      }
      while (cache.size > 64 || cachedCharacters > CACHE_CHARACTERS) {
        const oldest = cache.keys().next().value;
        const value = cache.get(oldest);
        cachedCharacters -= value.raw.length + value.text.length;
        cache.delete(oldest);
      }
    }
    return {
      get length() {
        return storage.length;
      },
      key(index) {
        return storage.key(index);
      },
      getItem(key, canMigrate = () => true) {
        const raw = storage.getItem(key);
        if (raw === null || !eligible(key)) return raw;
        const cached = cache.get(key);
        if (cached && cached.raw === raw) {
          cache.delete(key);
          cache.set(key, cached);
          return cached.text;
        }
        const text = decode(raw);
        let saved = raw;
        if (raw === text && canMigrate(text)) {
          const encoded = encode(text);
          if (encoded !== raw) {
            try {
              // LocalStorage replaces one key atomically; no shared references,
              // deletion, extra backup quota or cross-character scan is needed.
              if (storage.getItem(key) === raw) {
                storage.setItem(key, encoded);
                saved = encoded;
              }
            } catch (_) {
              // Readable legacy data stays usable even when migration is blocked.
            }
          }
        }
        remember(key, saved, text);
        return text;
      },
      setItem(key, value, options) {
        const text = String(value);
        const encodeOptions = isRegenerableCacheKey(key)
          ? { trustedJson: true, verify: false }
          : options && options.trustedJson
            ? { trustedJson: true }
            : undefined;
        const encoded = eligible(key) ? encode(text, encodeOptions) : text;
        // Propagate quota/access failures to the existing save/rollback handling.
        storage.setItem(key, encoded);
        remember(key, encoded, text);
      },
      removeItem(key) {
        storage.removeItem(key);
        remember(key, "", "");
      }
    };
  }

  return {
    createStorage,
    guardStorage,
    pauseStorage,
    encode,
    decode,
    eligible,
    MIN_LENGTH,
    MAX_LENGTH,
    GENERATION_KEY
  };
});
