import { createPopupController } from './src/popup-controller.js';

const controller = createPopupController({
  document,
  chromeApi: chrome,
  storageApi: chrome.storage.local,
  confirm: window.confirm.bind(window),
});

controller.init().catch((error) => {
  console.error('Failed to initialize popup:', error);
  const status = document.getElementById('status');
  if (!status) {
    return;
  }

  status.textContent = error instanceof Error ? error.message : String(error);
  status.dataset.tone = 'error';
});
