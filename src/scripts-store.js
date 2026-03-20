export const STORAGE_KEY = 'savedScripts';

export function normalizeName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeScript(script) {
  return String(script ?? '').trim();
}

export function validateScriptInput(input) {
  const name = normalizeName(input?.name);
  const script = normalizeScript(input?.script);

  if (!name) {
    throw new Error('Please enter a name for the action.');
  }

  if (!script) {
    throw new Error('Please paste a JavaScript snippet.');
  }

  return { name, script };
}

export async function loadScripts(storageApi) {
  const data = await storageApi.get(STORAGE_KEY);
  const rawScripts = Array.isArray(data?.[STORAGE_KEY]) ? data[STORAGE_KEY] : [];

  return rawScripts.map(normalizeStoredScript).filter(Boolean);
}

export async function saveScripts(storageApi, scripts) {
  await storageApi.set({ [STORAGE_KEY]: scripts });
  return scripts;
}

export async function upsertScript(storageApi, input) {
  const normalized = validateScriptInput(input);
  const currentScripts = await loadScripts(storageApi);
  const now = new Date().toISOString();

  if (input?.id) {
    const index = currentScripts.findIndex((item) => item.id === input.id);

    if (index >= 0) {
      currentScripts[index] = {
        ...currentScripts[index],
        ...normalized,
        updatedAt: now,
      };

      return saveScripts(storageApi, currentScripts);
    }
  }

  const nextScripts = [
    {
      id: generateId(),
      ...normalized,
      createdAt: now,
      updatedAt: now,
    },
    ...currentScripts,
  ];

  return saveScripts(storageApi, nextScripts);
}

export async function deleteScript(storageApi, id) {
  const currentScripts = await loadScripts(storageApi);
  const nextScripts = currentScripts.filter((item) => item.id !== id);

  return saveScripts(storageApi, nextScripts);
}

function normalizeStoredScript(value) {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const name = normalizeName(value.name);
  const script = normalizeScript(value.script);

  if (!name || !script) {
    return null;
  }

  return {
    id: typeof value.id === 'string' && value.id ? value.id : generateId(),
    name,
    script,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  };
}

function generateId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `script-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
