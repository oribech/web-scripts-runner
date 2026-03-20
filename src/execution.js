const BLOCKED_PROTOCOLS = [
  'about:',
  'brave:',
  'chrome:',
  'chrome-extension:',
  'data:',
  'devtools:',
  'edge:',
  'file:',
  'moz-extension:',
  'view-source:',
];

const BLOCKED_HOSTS = new Set(['chrome.google.com', 'chromewebstore.google.com']);

export function isRunnableTabUrl(url) {
  if (typeof url !== 'string' || !url) {
    return false;
  }

  if (BLOCKED_PROTOCOLS.some((prefix) => url.startsWith(prefix))) {
    return false;
  }

  try {
    const parsedUrl = new URL(url);
    return !BLOCKED_HOSTS.has(parsedUrl.hostname);
  } catch {
    return false;
  }
}

export function getUserScriptsEnableInstructions(userAgent = '') {
  const version = getChromeVersion(userAgent);

  if (version >= 138) {
    return 'Open chrome://extensions, open this extension\'s Details page, enable "Allow User Scripts", then reopen the popup.';
  }

  return 'Open chrome://extensions, enable Developer mode, then reopen the popup.';
}

export function getUserScriptsUnavailableMessage(userAgent = '') {
  return `Chrome User Scripts is required to run saved snippets safely. ${getUserScriptsEnableInstructions(userAgent)}`;
}

export async function executeSavedScript(
  chromeApi,
  scriptRecord,
  { userAgent = globalThis.navigator?.userAgent ?? '' } = {},
) {
  const [tab] = await chromeApi.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    throw new Error('Open a regular browser tab and try again.');
  }

  if (!isRunnableTabUrl(tab.url)) {
    throw new Error(getBlockedPageMessage(tab.url));
  }

  await assertUserScriptsAvailable(chromeApi, userAgent);

  let mainWorldResults;

  try {
    mainWorldResults = await chromeApi.userScripts.execute({
      target: { tabId: tab.id },
      js: [{ code: scriptRecord.script }],
      world: 'MAIN',
    });
  } catch (error) {
    if (!shouldFallbackToUserScriptWorld(error)) {
      throw new Error(toFriendlyMessage(error));
    }
  }

  if (mainWorldResults) {
    return unwrapExecutionResults(mainWorldResults, scriptRecord, 'MAIN');
  }

  const userScriptResults = await chromeApi.userScripts.execute({
    target: { tabId: tab.id },
    js: [{ code: scriptRecord.script }],
    world: 'USER_SCRIPT',
  });

  return unwrapExecutionResults(userScriptResults, scriptRecord, 'USER_SCRIPT');
}

async function assertUserScriptsAvailable(chromeApi, userAgent) {
  if (!chromeApi.userScripts?.execute || !chromeApi.userScripts?.getScripts) {
    throw new Error(getUserScriptsUnavailableMessage(userAgent));
  }

  try {
    await chromeApi.userScripts.getScripts();
  } catch {
    throw new Error(getUserScriptsUnavailableMessage(userAgent));
  }
}

function unwrapExecutionResults(results, scriptRecord, world) {
  const [firstResult] = results ?? [];

  if (!firstResult) {
    return { value: undefined, world };
  }

  if (firstResult.error) {
    throw new Error(firstResult.error || `Action "${scriptRecord.name}" failed.`);
  }

  return {
    value: firstResult.result,
    world,
  };
}

function getBlockedPageMessage(url) {
  if (typeof url === 'string' && url.startsWith('file:')) {
    return 'Enable "Allow access to file URLs" on the extension details page if you want to run saved scripts on local files.';
  }

  return 'Chrome does not allow script injection on this page. Open a normal website tab and try again.';
}

function shouldFallbackToUserScriptWorld(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /content security policy|unsafe-eval|csp|main world/i.test(message);
}

function toFriendlyMessage(error) {
  const message = error instanceof Error ? error.message : String(error);

  if (/Cannot access contents of url|The extensions gallery cannot be scripted|Missing host permission/i.test(message)) {
    return 'Chrome blocked the script on this page. Open a normal website tab and try again.';
  }

  return message || 'Script execution failed.';
}

function getChromeVersion(userAgent) {
  const match = String(userAgent).match(/(?:Chrome|Chromium)\/(\d+)/);
  return Number(match?.[1] ?? 0);
}
