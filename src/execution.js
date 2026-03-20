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

export async function executeSavedScript(chromeApi, scriptRecord) {
  const [tab] = await chromeApi.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    throw new Error('Open a regular browser tab and try again.');
  }

  if (!isRunnableTabUrl(tab.url)) {
    throw new Error('Chrome does not allow script injection on this page. Open a normal website tab and try again.');
  }

  let executionResults;

  try {
    executionResults = await chromeApi.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      args: [scriptRecord.script],
      func: async (source) => {
        try {
          const executor = new Function(
            `return (async () => {\n${source}\n})();\n//# sourceURL=web-scripts-runner-user-script.js`,
          );

          return {
            ok: true,
            value: await executor(),
          };
        } catch (error) {
          return {
            ok: false,
            error: error instanceof Error ? error.stack || error.message : String(error),
          };
        }
      },
    });
  } catch (error) {
    throw new Error(toFriendlyMessage(error));
  }

  const [firstResult] = executionResults ?? [];
  const result = firstResult?.result;

  if (!result?.ok) {
    throw new Error(result?.error || `Action "${scriptRecord.name}" failed.`);
  }

  return result.value;
}

function toFriendlyMessage(error) {
  const message = error instanceof Error ? error.message : String(error);

  if (/Cannot access contents of url|The extensions gallery cannot be scripted|Missing host permission/i.test(message)) {
    return 'Chrome blocked the script on this page. Open a normal website tab and try again.';
  }

  return message || 'Script execution failed.';
}
