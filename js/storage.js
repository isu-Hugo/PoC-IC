const PROVIDER_KEY = "poc-ic:provider";
const FIELDS_KEY = "poc-ic:fields";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getProvider() {
  return read(PROVIDER_KEY, null);
}

export function getFields() {
  return read(FIELDS_KEY, []);
}

export function setProvider(provider) {
  return write(PROVIDER_KEY, provider);
}

export function setFields(fields) {
  return write(FIELDS_KEY, fields);
}

export function clear() {
  try {
    localStorage.removeItem(PROVIDER_KEY);
    localStorage.removeItem(FIELDS_KEY);
    return true;
  } catch {
    return false;
  }
}
