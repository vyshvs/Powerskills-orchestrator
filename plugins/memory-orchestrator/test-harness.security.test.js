import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { TestHarness } from './test-harness.js';

test('snapshot creation is exclusive and reads only regular snapshot files', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'powerskills-snapshot-'));
  const externalFile = path.join(root, 'outside.json');
  const snapshotsDirectory = path.join(root, 'snapshots');
  const linkedSnapshot = path.join(snapshotsDirectory, 'linked.json');
  const harness = new TestHarness({ testDir: root });

  try {
    await assert.rejects(harness.snapshot('../outside', { value: 'blocked' }), /Snapshot name/);
    await harness.snapshot('regular', { value: 1 });
    await harness.snapshot('regular', { value: 1 });
    await assert.rejects(harness.snapshot('regular', { value: 2 }));

    await mkdir(snapshotsDirectory, { recursive: true });
    await writeFile(externalFile, '{"value":"outside"}', 'utf8');
    try {
      await symlink(externalFile, linkedSnapshot);
    } catch (error) {
      if (process.platform === 'win32' && ['EPERM', 'EACCES'].includes(error.code)) return;
      throw error;
    }

    await assert.rejects(harness.snapshot('linked', { value: 'outside' }));
    assert.strictEqual(await readFile(externalFile, 'utf8'), '{"value":"outside"}');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
