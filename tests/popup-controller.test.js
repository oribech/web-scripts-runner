import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPopupController } from '../src/popup-controller.js';
import { STORAGE_KEY } from '../src/scripts-store.js';

const popupHtml = fs.readFileSync(path.resolve(process.cwd(), 'popup.html'), 'utf8');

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

function flushTasks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('popup-controller', () => {
  beforeEach(() => {
    document.open();
    document.write(popupHtml);
    document.close();
  });

  it('saves and runs a script from the popup UI', async () => {
    const storage = createMockStorage();
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 9, url: 'https://example.com' }]),
      },
      userScripts: {
        getScripts: vi.fn(async () => []),
        execute: vi.fn(async () => [{ result: 'done' }]),
      },
    };

    const controller = createPopupController({
      document,
      chromeApi,
      storageApi: storage,
      confirm: vi.fn(() => true),
    });

    await controller.init();

    document.getElementById('open-editor').click();
    document.getElementById('script-name').value = 'Click CTA';
    document.getElementById('script-code').value = 'return document.title;';
    document.getElementById('script-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await flushTasks();

    expect(storage.snapshot()).toHaveLength(1);
    expect(document.querySelectorAll('.action-card')).toHaveLength(1);
    expect(document.getElementById('status').textContent).toContain('Action saved.');

    document.querySelector('.primary-button').click();
    await flushTasks();

    expect(chromeApi.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect(chromeApi.userScripts.execute).toHaveBeenCalledTimes(1);
    expect(document.getElementById('status').textContent).toContain('finished');
  });

  it('deletes a script after confirmation', async () => {
    const storage = createMockStorage([
      { id: 'alpha', name: 'Remove me', script: 'return 1;', updatedAt: '2024-01-01T00:00:00.000Z' },
    ]);

    const controller = createPopupController({
      document,
      chromeApi: {
        tabs: { query: vi.fn() },
        userScripts: {
          getScripts: vi.fn(async () => []),
          execute: vi.fn(async () => [{ result: undefined }]),
        },
      },
      storageApi: storage,
      confirm: vi.fn(() => true),
    });

    await controller.init();

    const deleteButton = Array.from(document.querySelectorAll('.ghost-button')).find((button) => button.textContent === 'Delete');
    deleteButton.click();
    await flushTasks();

    expect(storage.snapshot()).toHaveLength(0);
    expect(document.querySelectorAll('.action-card')).toHaveLength(0);
    expect(document.getElementById('empty-state').hidden).toBe(false);
  });
});
