import { getFields, getProvider, setFields, setProvider } from "./storage.js";

const PROVIDER_PATH = "js/config/provider.json";
const FIELDS_PATH = "js/config/fields.json";
const PROVIDER_FIELDS = ["url", "model", "apiKey"];

function asText(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function asNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (response.status === 404) return { missing: true, data: null };
  if (!response.ok) throw new Error(`Não foi possível carregar ${path} (status ${response.status}).`);
  return { missing: false, data: await response.json() };
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function verifyProvider(provider) {
  if (!provider || typeof provider !== "object" || Array.isArray(provider)) {
    return {
      ok: false,
      missing: [...PROVIDER_FIELDS],
      invalid: [...PROVIDER_FIELDS],
      errors: [`Configure o provedor: falta ${PROVIDER_FIELDS.join(", ")}.`]
    };
  }

  const missing = PROVIDER_FIELDS.filter((key) => asText(provider[key]) === "");
  const invalid = new Set(missing);
  const errors = [];
  if (missing.length > 0) {
    errors.push(`Configure o provedor: falta ${missing.join(", ")}.`);
  }

  const url = asText(provider.url);
  if (url !== "" && !isHttpUrl(url)) {
    invalid.add("url");
    errors.push("A URL do provedor deve ser um endereço http:// ou https:// válido.");
  }

  return { ok: errors.length === 0, missing, invalid: [...invalid], errors };
}

export function normalizeProvider(provider) {
  const source = provider && typeof provider === "object" && !Array.isArray(provider) ? provider : {};
  return {
    url: asText(source.url),
    model: asText(source.model),
    apiKey: asText(source.apiKey),
    systemPrompt: asText(source.systemPrompt)
  };
}

function mergeProvider(base, stored) {
  const fromFile = normalizeProvider(base);
  const fromStorage = normalizeProvider(stored);
  return {
    url: fromStorage.url || fromFile.url,
    model: fromStorage.model || fromFile.model,
    apiKey: fromStorage.apiKey || fromFile.apiKey,
    systemPrompt: fromStorage.systemPrompt || fromFile.systemPrompt
  };
}

export function verifyFields(fields) {
  if (!Array.isArray(fields) || fields.length === 0) {
    return { ok: false, errors: ["A lista de campos deve ser um array com pelo menos um item."] };
  }
  const errors = [];
  const ids = new Set();
  fields.forEach((field, index) => {
    const position = `Campo ${index + 1}`;
    if (!field || typeof field !== "object" || Array.isArray(field)) {
      errors.push(`${position}: formato inválido.`);
      return;
    }
    ["id", "title", "unit", "description"].forEach((key) => {
      if (asText(field[key]) === "") errors.push(`${position}: "${key}" é obrigatório.`);
    });
    const id = asText(field.id);
    if (id !== "") {
      if (ids.has(id)) errors.push(`${position}: id "${id}" duplicado.`);
      ids.add(id);
    }
    if (asNumber(field.default) === null) errors.push(`${position}: "default" deve ser numérico.`);
    if (field.value !== undefined && asNumber(field.value) === null) {
      errors.push(`${position}: "value" deve ser numérico.`);
    }
  });
  return { ok: errors.length === 0, errors };
}

export function normalizeFields(fields) {
  return fields.map((field) => {
    const fallback = asNumber(field.default) ?? 0;
    const value = asNumber(field.value);
    return {
      id: asText(field.id),
      title: asText(field.title),
      unit: asText(field.unit),
      description: asText(field.description),
      default: fallback,
      value: value === null ? fallback : value
    };
  });
}

function mergeFieldValues(definitions, storedFields) {
  const storedById = new Map();
  (Array.isArray(storedFields) ? storedFields : []).forEach((field) => {
    if (!field || typeof field !== "object" || Array.isArray(field)) return;
    const value = asNumber(field.value);
    const id = asText(field.id);
    if (id !== "" && value !== null) storedById.set(id, value);
  });
  return normalizeFields(definitions).map((field) => {
    const storedValue = storedById.get(field.id);
    return storedValue === undefined ? field : { ...field, value: storedValue };
  });
}

async function resolveProvider(storedProvider) {
  let fileProvider = null;
  let fileError = null;
  try {
    const result = await fetchJson(PROVIDER_PATH);
    if (!result.missing) fileProvider = result.data;
  } catch (error) {
    fileError = error.message;
  }

  const provider = mergeProvider(fileProvider, storedProvider);
  const check = verifyProvider(provider);
  if (check.ok) {
    setProvider(provider);
    return { provider, needsProviderForm: false, errors: [] };
  }

  const errors = [...check.errors];
  if (fileError) errors.push(fileError);
  return { provider, needsProviderForm: true, errors };
}

async function resolveFields(storedFields) {
  let definitions = null;
  const errors = [];
  try {
    const result = await fetchJson(FIELDS_PATH);
    if (result.missing) errors.push(`Arquivo ${FIELDS_PATH} não encontrado.`);
    else definitions = result.data;
  } catch (error) {
    errors.push(error.message);
  }

  const check = verifyFields(definitions);
  if (!check.ok) {
    errors.push(...check.errors);
    const storedCheck = verifyFields(storedFields);
    if (storedCheck.ok) {
      definitions = storedFields;
    } else {
      return { fields: [], errors };
    }
  }

  const fields = mergeFieldValues(definitions, storedFields);
  setFields(fields);
  return { fields, errors };
}

export async function loadConfigs() {
  const storedProvider = getProvider();
  const storedFields = getFields();
  const [providerResult, fieldsResult] = await Promise.all([
    resolveProvider(storedProvider),
    resolveFields(storedFields)
  ]);
  return {
    provider: providerResult.provider,
    fields: fieldsResult.fields,
    needsProviderForm: providerResult.needsProviderForm,
    providerErrors: providerResult.errors,
    fieldsErrors: fieldsResult.errors,
    errors: [...providerResult.errors, ...fieldsResult.errors]
  };
}
