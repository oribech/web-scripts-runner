import { describe, expect, it, vi } from 'vitest';

import {
  executeSavedScript,
  getUserScriptsEnableInstructions,
  isRunnableTabUrl,
} from '../src/execution.js';

describe('execution', () => {
  it('allows normal website tabs and blocks restricted urls', () => {
    expect(isRunnableTabUrl('https://example.com')).toBe(true);
    expect(isRunnableTabUrl('chrome://settings')).toBe(false);
    expect(isRunnableTabUrl('https://chromewebstore.google.com/detail/foo')).toBe(false);
    expect(isRunnableTabUrl('file:///tmp/page.html')).toBe(false);
  });

  it('uses the MAIN world first when userScripts is available', async () => {
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 77, url: 'https://example.com/dashboard' }]),
      },
      userScripts: {
        getScripts: vi.fn(async () => []),
        execute: vi.fn(async () => [{ result: 42 }]),
      },
    };

    const result = await executeSavedScript(
      chromeApi,
      {
        name: 'Meaning of life',
        script: 'return 42;',
      },
      { userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' },
    );

    expect(result).toEqual({ value: 42, world: 'MAIN' });
    expect(chromeApi.userScripts.execute).toHaveBeenCalledWith({
      target: { tabId: 77 },
      js: [{ code: 'return 42;' }],
      world: 'MAIN',
    });
  });

  it('falls back to USER_SCRIPT when MAIN world is blocked by CSP', async () => {
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 88, url: 'https://claude.ai/chat' }]),
      },
      userScripts: {
        getScripts: vi.fn(async () => []),
        execute: vi
          .fn()
          .mockRejectedValueOnce(new Error('Content Security Policy blocked execution in the MAIN world.'))
          .mockResolvedValueOnce([{ result: 'done' }]),
      },
    };

    const result = await executeSavedScript(
      chromeApi,
      {
        name: 'Export conversation',
        script: 'document.title;',
      },
      { userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' },
    );

    expect(result).toEqual({ value: 'done', world: 'USER_SCRIPT' });
    expect(chromeApi.userScripts.execute).toHaveBeenNthCalledWith(1, {
      target: { tabId: 88 },
      js: [{ code: 'document.title;' }],
      world: 'MAIN',
    });
    expect(chromeApi.userScripts.execute).toHaveBeenNthCalledWith(2, {
      target: { tabId: 88 },
      js: [{ code: 'document.title;' }],
      world: 'USER_SCRIPT',
    });
  });

  it('explains how to enable userScripts when unavailable', async () => {
    const chromeApi = {
      tabs: {
        query: vi.fn(async () => [{ id: 12, url: 'https://example.com' }]),
      },
      userScripts: undefined,
    };

    await expect(
      executeSavedScript(
        chromeApi,
        {
          name: 'Blocked',
          script: 'return 1;',
        },
        { userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' },
      ),
    ).rejects.toThrow('Allow User Scripts');
  });

  it('uses version-specific enable instructions', () => {
    expect(getUserScriptsEnableInstructions('Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36')).toContain('Allow User Scripts');
    expect(getUserScriptsEnableInstructions('Mozilla/5.0 Chrome/137.0.0.0 Safari/537.36')).toContain('Developer mode');
  });
});
