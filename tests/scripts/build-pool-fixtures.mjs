/**
 * RECURRING: build deterministic small pool/pack fixtures for S2 lifecycle tests.
 *
 * Build deterministic small pool/pack fixtures for S2 lifecycle tests.
 * SHA-256 is computed over the canonical pool body excluding the sha field.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsRoot = resolve(__dirname, '..');
const outDir = resolve(testsRoot, 'fixtures/pool');

const E = {
  apple: 'e_aaaaaa22',
  book: 'e_bbbbbb22',
  cat: 'e_cccccc22',
  dog: 'e_dddddd22',
  egg: 'e_eeeeee22',
};

const entry = (eid, w, zh, extra = {}) => ({
  eid, w, aliases: [], phUk: '', phUs: '',
  senses: [{ sid: 's_a2b3', pos: 'n.', zh, kidZh: zh }],
  forms: [], media: {}, deprecated: false, ...extra,
});

function body(ver, entries) {
  return { poolId: 'lexicon', ver, schemaVersion: 1, count: entries.length, entries };
}

function shaOf(pool) {
  const { sha256, ...rest } = pool;
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex');
}

const v1 = body('test-v1', [
  entry(E.apple, 'apple', '苹果'),
  entry(E.book, 'book', '书'),
  entry(E.cat, 'cat', '猫'),
  entry(E.dog, 'dog', '狗'),
]);
const v2 = body('test-v2', [
  entry(E.apple, 'apple', '苹果'),
  entry(E.book, 'book', '书；书籍'),
  entry(E.cat, 'cat', '猫', { deprecated: true }),
  entry(E.dog, 'dog', '狗'),
  entry(E.egg, 'egg', '蛋'),
]);
const v3Missing = body('test-v3', [
  entry(E.apple, 'apple', '苹果'),
  entry(E.cat, 'cat', '猫'),
  entry(E.dog, 'dog', '狗'),
]);

// v4 covers the NEW pack (egg/apple/dog) but deliberately lacks book/cat:
// old installed packs must not block the new pool switch.
const v4NewOnly = body('test-v4', [
  entry(E.apple, 'apple', '苹果'),
  entry(E.dog, 'dog', '狗'),
  entry(E.egg, 'egg', '蛋'),
]);

const manifests = {
  'test-v1': { ver: 'test-v1', sha256: shaOf(v1), count: v1.entries.length },
  'test-v2': { ver: 'test-v2', sha256: shaOf(v2), count: v2.entries.length },
  'test-v3': { ver: 'test-v3', sha256: shaOf(v3Missing), count: v3Missing.entries.length },
  'test-v4': { ver: 'test-v4', sha256: shaOf(v4NewOnly), count: v4NewOnly.entries.length },
};

const packs = {
  'pack-a': {
    packId: 'pack-a', version: '1.0.0', name: 'A', modules: ['words'],
    poolRef: { ver: 'test-v1', sha256: manifests['test-v1'].sha256 },
    words: [{ eid: E.apple, order: 1 }, { eid: E.book, order: 2 }],
  },
  'pack-b': {
    packId: 'pack-b', version: '1.0.0', name: 'B', modules: ['words'],
    poolRef: { ver: 'test-v1', sha256: manifests['test-v1'].sha256 },
    words: [{ eid: E.book, order: 1 }, { eid: E.cat, order: 2 }],
  },
  'pack-c': {
    packId: 'pack-c', version: '1.0.0', name: 'C', modules: ['words'],
    poolRef: { ver: 'test-v2', sha256: manifests['test-v2'].sha256 },
    words: [{ eid: E.egg, order: 1 }],
  },
};

writeFileSync(resolve(outDir, 'pool-v1.json'), JSON.stringify(v1, null, 2));
writeFileSync(resolve(outDir, 'pool-v2.json'), JSON.stringify(v2, null, 2));
writeFileSync(resolve(outDir, 'pool-v3-missing-book.json'), JSON.stringify(v3Missing, null, 2));
writeFileSync(resolve(outDir, 'pool-v4-newpack-only.json'), JSON.stringify(v4NewOnly, null, 2));
writeFileSync(resolve(outDir, 'manifests.json'), JSON.stringify(manifests, null, 2));
writeFileSync(resolve(outDir, 'packs.json'), JSON.stringify(packs, null, 2));
writeFileSync(resolve(outDir, 'eids.json'), JSON.stringify(E, null, 2));
console.log('built pool fixtures', manifests);
