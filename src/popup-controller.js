import { deleteScript, loadScripts, upsertScript } from './scripts-store.js';
import { executeSavedScript } from './execution.js';

const STATUS_CLEAR_DELAY_MS = 3200;

export function createPopupController({ document, chromeApi, storageApi, confirm = globalThis.confirm }) {
  const elements = {
    actionsList: requireElement(document, 'actions-list'),
    cancelEditor: requireElement(document, 'cancel-editor'),
    closeEditor: requireElement(document, 'close-editor'),
    emptyState: requireElement(document, 'empty-state'),
    editorModal: requireElement(document, 'editor-modal'),
    editorTitle: requireElement(document, 'editor-title'),
    openEditor: requireElement(document, 'open-editor'),
    saveScript: requireElement(document, 'save-script'),
    scriptCode: requireElement(document, 'script-code'),
    scriptForm: requireElement(document, 'script-form'),
    scriptName: requireElement(document, 'script-name'),
    status: requireElement(document, 'status'),
  };

  let editingId = null;
  let runningScriptId = null;
  let scripts = [];
  let statusTimer = null;

  function render() {
    elements.actionsList.replaceChildren();
    elements.emptyState.hidden = scripts.length > 0;

    for (const script of scripts) {
      elements.actionsList.append(createScriptCard(script));
    }
  }

  function createScriptCard(script) {
    const card = document.createElement('article');
    card.className = 'action-card';

    const titleRow = document.createElement('div');
    titleRow.className = 'action-card__title-row';

    const title = document.createElement('div');
    title.className = 'action-card__title';
    title.textContent = script.name;

    const updatedAt = document.createElement('span');
    updatedAt.className = 'hint';
    updatedAt.textContent = formatUpdatedAt(script.updatedAt);

    titleRow.append(title, updatedAt);

    const preview = document.createElement('div');
    preview.className = 'action-card__preview';
    preview.textContent = buildPreview(script.script);

    const actions = document.createElement('div');
    actions.className = 'action-card__actions';

    const runButton = document.createElement('button');
    runButton.className = 'primary-button';
    runButton.type = 'button';
    runButton.textContent = runningScriptId === script.id ? 'Running…' : 'Run';
    runButton.disabled = runningScriptId === script.id;
    runButton.addEventListener('click', () => {
      void handleRun(script);
    });

    const editButton = document.createElement('button');
    editButton.className = 'secondary-button';
    editButton.type = 'button';
    editButton.textContent = 'Edit';
    editButton.addEventListener('click', () => openEditor(script));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'ghost-button ghost-button--danger';
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', () => {
      void handleDelete(script);
    });

    actions.append(runButton, editButton, deleteButton);
    card.append(titleRow, preview, actions);

    return card;
  }

  function openEditor(script = null) {
    editingId = script?.id ?? null;
    elements.editorTitle.textContent = editingId ? 'Edit action' : 'New action';
    elements.saveScript.textContent = editingId ? 'Update action' : 'Save action';
    elements.scriptName.value = script?.name ?? '';
    elements.scriptCode.value = script?.script ?? '';
    elements.editorModal.hidden = false;
    queueMicrotask(() => elements.scriptName.focus());
  }

  function closeEditor() {
    editingId = null;
    elements.scriptForm.reset();
    elements.editorTitle.textContent = 'New action';
    elements.saveScript.textContent = 'Save action';
    elements.editorModal.hidden = true;
  }

  async function refreshScripts() {
    scripts = await loadScripts(storageApi);
    render();
  }

  async function handleSave(event) {
    event.preventDefault();
    const wasEditing = Boolean(editingId);

    elements.saveScript.disabled = true;

    try {
      scripts = await upsertScript(storageApi, {
        id: editingId,
        name: elements.scriptName.value,
        script: elements.scriptCode.value,
      });

      closeEditor();
      render();
      setStatus(wasEditing ? 'Action updated.' : 'Action saved.', 'success');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), 'error', true);
    } finally {
      elements.saveScript.disabled = false;
    }
  }

  async function handleRun(script) {
    runningScriptId = script.id;
    render();
    setStatus(`Running "${script.name}"...`, 'info');

    try {
      const execution = await executeSavedScript(chromeApi, script);
      const suffix = execution.world === 'USER_SCRIPT' ? ' in CSP-safe mode.' : '.';
      setStatus(`Action "${script.name}" finished${suffix}`, 'success');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), 'error', true);
    } finally {
      runningScriptId = null;
      render();
    }
  }

  async function handleDelete(script) {
    const shouldDelete = confirm?.(`Delete "${script.name}"?`);
    if (!shouldDelete) {
      return;
    }

    scripts = await deleteScript(storageApi, script.id);
    render();
    setStatus(`Deleted "${script.name}".`, 'success');
  }

  function handleKeydown(event) {
    if (event.key === 'Escape' && !elements.editorModal.hidden) {
      closeEditor();
    }
  }

  function setStatus(message, tone = 'info', keepVisible = false) {
    elements.status.textContent = message;
    elements.status.dataset.tone = tone;

    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }

    if (!keepVisible) {
      statusTimer = setTimeout(() => {
        elements.status.textContent = '';
        delete elements.status.dataset.tone;
      }, STATUS_CLEAR_DELAY_MS);
    }
  }

  function bindEvents() {
    elements.openEditor.addEventListener('click', () => openEditor());
    elements.closeEditor.addEventListener('click', closeEditor);
    elements.cancelEditor.addEventListener('click', closeEditor);
    elements.scriptForm.addEventListener('submit', (event) => {
      void handleSave(event);
    });

    elements.editorModal.querySelectorAll('[data-close-modal]').forEach((node) => {
      node.addEventListener('click', closeEditor);
    });

    document.addEventListener('keydown', handleKeydown);
  }

  async function init() {
    bindEvents();
    await refreshScripts();
  }

  return {
    closeEditor,
    init,
    openEditor,
  };
}

function requireElement(document, id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing required popup element: #${id}`);
  }

  return element;
}

function buildPreview(script) {
  const compact = script.replace(/\s+/g, ' ').trim();
  return compact.length > 140 ? `${compact.slice(0, 137)}...` : compact;
}

function formatUpdatedAt(updatedAt) {
  const date = new Date(updatedAt);

  if (Number.isNaN(date.getTime())) {
    return 'Saved';
  }

  return `Saved ${date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  })}`;
}
