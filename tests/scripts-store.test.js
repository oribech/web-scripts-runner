import { describe, expect, it } from 'vitest';

import { STORAGE_KEY, deleteScript, loadScripts, upsertScript } from '../src/scripts-store.js';

function createMockStorage(initialScripts = []) {
  let state = { [STORAGE_KEY]: structuredClone(initialScripts) };

  return {
    async get(key) {
      return { [key]: structuredClone(state[key]) };
    },
    async set(value) {
      state = { ...state, ...structuredClone(value) };
    },
    snapshot() {
      return structuredClone(state[STORAGE_KEY] ?? []);
    },
  };
}

describe('scripts-store', () => {
  it('trims input and saves new scripts at the top', async () => {
    const storage = createMockStorage([{ id: 'existing', name: 'Older', script: 'console.log(1);' }]);

    const scripts = await upsertScript(storage, {
      name: '   Accept cookies   ',
      script: '   document.querySelector("button")?.click();   ',
    });

    expect(scripts).toHaveLength(2);
    expect(scripts[0]).toMatchObject({
      name: 'Accept cookies',
      script: 'document.querySelector("button")?.click();',
    });
    expect(storage.snapshot()[0].name).toBe('Accept cookies');
  });

  it('updates an existing script without duplicating it', async () => {
    const storage = createMockStorage([{ id: 'alpha', name: 'First', script: 'return 1;', updatedAt: '2024-01-01T00:00:00.000Z' }]);

    const scripts = await upsertScript(storage, {
      id: 'alpha',
      name: 'First updated',
      script: 'return 2;',
    });

    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatchObject({
      id: 'alpha',
      name: 'First updated',
      script: 'return 2;',
    });
  });

  it('deletes scripts by id', async () => {
    const storage = createMockStorage([
      { id: 'alpha', name: 'One', script: 'return 1;' },
      { id: 'beta', name: 'Two', script: 'return 2;' },
    ]);

    const scripts = await deleteScript(storage, 'alpha');

    expect(scripts).toHaveLength(1);
    expect(scripts[0].id).toBe('beta');
    expect((await loadScripts(storage)).map((item) => item.id)).toEqual(['beta']);
  });

  it('rejects empty names and scripts', async () => {
    const storage = createMockStorage();

    await expect(
      upsertScript(storage, {
        name: '   ',
        script: 'console.log(1);',
      }),
    ).rejects.toThrow('Please enter a name for the action.');

    await expect(
      upsertScript(storage, {
        name: 'Test',
        script: '   ',
      }),
    ).rejects.toThrow('Please paste a JavaScript snippet.');
  });
});
