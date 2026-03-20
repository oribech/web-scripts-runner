import { describe, expect, it, vi } from 'vitest';

import { executeSavedScript, isRunnableTabUrl } from '../src/execution.js';

describe('execution', () => {
  it('allows normal website tabs and blocks restricted urls', () => {
    expect(isRunnableTabUrl('https://example.com')).toBe(true);
    expect(isRunnableTabUrl('chrome://settings')).toBe(false);
    expect(isRunnableTabUrl('https://chromewebstore.google.com/detail/foo')).toBe(false);
  });

  it('injects into the main world for normal tabs', async () => {
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 77, url: 'https://example.com/dashboard' }]),
      },
      scripting: {
        executeScript: vi.fn(async () => [{ result: { ok: true, value: 42 } }]),
      },
    };

    const result = await executeSavedScript(chromeApi, {
      name: 'Meaning of life',
      script: 'return 42;',
    });

    expect(result).toBe(42);
    expect(chromeApi.scripting.executeScript).toHaveBeenCalledWith(
      expect.objectContaining({
        world: 'MAIN',
        target: { tabId: 77 },
      }),
    );
  });

  it('fails early on restricted tabs', async () => {
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 12, url: 'chrome://extensions' }]),
      },
      scripting: {
        executeScript: vi.fn(),
      },
    };

    await expect(
      executeSavedScript(chromeApi, {
        name: 'Blocked',
        script: 'return 1;',
      }),
    ).rejects.toThrow('Chrome does not allow script injection on this page.');

    expect(chromeApi.scripting.executeScript).not.toHaveBeenCalled();
  });
});
