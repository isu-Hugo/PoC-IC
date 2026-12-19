import {
  loadConfigs,
  normalizeFields,
  normalizeProvider,
  verifyFields,
  verifyProvider
} from "./loader.js";
import { requestProvider } from "./requester.js";
import { setFields, setProvider } from "./storage.js";

const LAMP_MAX_LUX = 1000;
const SOUND_MAX_DB = 120;
const TEMP_MIN_C = 5;
const TEMP_MAX_C = 40;

const fieldsContainer = document.querySelector("#fields");
const roomElement = document.querySelector("#room");
const roomDevices = document.querySelector("#room-devices");
const roomExtra = document.querySelector("#room-extra");
const providerDialog = document.querySelector("#provider-dialog");
const providerForm = document.querySelector("#provider-form");
const providerFormError = document.querySelector("#provider-form-error");
const openProviderFormButton = document.querySelector("#open-provider-form");
const closeProviderFormButton = document.querySelector("#close-provider-form");
const cancelProviderFormButton = document.querySelector("#cancel-provider-form");
const removeProviderButton = document.querySelector("#remove-provider-config");
const toggleApiKeyButton = document.querySelector("#toggle-api-key");
const providerFields = {
  url: document.querySelector("#provider-url"),
  model: document.querySelector("#provider-model"),
  apiKey: document.querySelector("#provider-api-key"),
  systemPrompt: document.querySelector("#provider-system-prompt")
};
const openFieldFormButton = document.querySelector("#open-field-form");
const fieldDialog = document.querySelector("#field-dialog");
const fieldForm = document.querySelector("#field-form");
const fieldFormError = document.querySelector("#field-form-error");
const closeFieldFormButton = document.querySelector("#close-field-form");
const cancelFieldFormButton = document.querySelector("#cancel-field-form");
const fieldInputs = {
  title: document.querySelector("#field-title"),
  unit: document.querySelector("#field-unit"),
  description: document.querySelector("#field-description"),
  defaultValue: document.querySelector("#field-default")
};
const FIELD_FORM_FIELDS = {
  title: fieldInputs.title,
  unit: fieldInputs.unit,
  default: fieldInputs.defaultValue,
  description: fieldInputs.description
};
const analyzeButton = document.querySelector("#analyze-button");
const aiOutput = document.querySelector("#ai-output");
const errorDialog = document.querySelector("#error-dialog");
const errorDialogTitle = document.querySelector("#error-dialog-title");
const errorDialogMessage = document.querySelector("#error-dialog-message");
const closeErrorDialogButton = document.querySelector("#close-error-dialog");

const visuals = [];
let isAnalyzing = false;
let state = {
  provider: null,
  fields: [],
  needsProviderForm: false,
  providerErrors: [],
  fieldsErrors: [],
  errors: []
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatNumber(value) {
  if (Number.isInteger(value)) return String(value);
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function formatFieldValue(field) {
  return `${formatNumber(field.value)} ${field.unit}`;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createLamp() {
  const device = createElement("div", "device device--iluminacao");
  device.setAttribute("aria-hidden", "true");
  const lamp = createElement("div", "lamp");
  lamp.append(createElement("div", "lamp__glow"), createElement("div", "lamp__bulb"));
  const value = createElement("span", "device__value");
  device.append(lamp, value);

  return {
    element: device,
    update(field) {
      const level = clamp(field.value / LAMP_MAX_LUX, 0.05, 1);
      roomElement.style.setProperty("--lamp-level", level.toFixed(2));
      value.textContent = formatFieldValue(field);
    }
  };
}

function createSpeaker() {
  const device = createElement("div", "device device--volume");
  device.setAttribute("aria-hidden", "true");
  const speaker = createElement("div", "speaker");
  const box = createElement("div", "speaker__box");
  box.append(
    createElement("span", "speaker__cone"),
    createElement("span", "speaker__cone speaker__cone--small")
  );
  const waves = createElement("div", "speaker__waves");
  waves.append(
    createElement("span", "speaker__wave"),
    createElement("span", "speaker__wave"),
    createElement("span", "speaker__wave")
  );
  speaker.append(box, waves);
  const value = createElement("span", "device__value");
  device.append(speaker, value);

  return {
    element: device,
    update(field) {
      const scale = clamp(0.45 + (field.value / SOUND_MAX_DB) * 0.85, 0.45, 1.3);
      const noise = clamp(field.value / 100, 0, 1);
      device.style.setProperty("--speaker-scale", scale.toFixed(2));
      device.style.setProperty("--noise-level", noise.toFixed(2));
      value.textContent = formatFieldValue(field);
    }
  };
}

function createAirConditioner() {
  const device = createElement("div", "device device--temperatura");
  device.setAttribute("aria-hidden", "true");
  const airConditioner = createElement("div", "ac");
  const icon = createElement("span", "ac__icon", "❄");
  const value = createElement("span", "ac__value");
  airConditioner.append(icon, value);
  device.append(airConditioner);

  return {
    element: device,
    update(field) {
      const ratio = clamp((field.value - TEMP_MIN_C) / (TEMP_MAX_C - TEMP_MIN_C), 0, 1);
      device.style.setProperty("--temp-hue", String(Math.round(210 - ratio * 210)));
      value.textContent = formatFieldValue(field);
    }
  };
}

function createExtraIndicator() {
  const element = createElement("span", "room-extra__item");

  return {
    element,
    update(field) {
      element.textContent = `${field.title}: ${formatFieldValue(field)}`;
    }
  };
}

const VISUAL_FACTORIES = {
  iluminacao: createLamp,
  volume: createSpeaker,
  temperatura: createAirConditioner
};

function updateVisuals(fields) {
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  visuals.forEach((visual) => {
    const field = fieldsById.get(visual.id);
    if (field) visual.update(field);
  });
}

function buildRoomVisuals(fields) {
  roomDevices.replaceChildren();
  roomExtra.replaceChildren();
  visuals.length = 0;

  fields.forEach((field) => {
    const factory = VISUAL_FACTORIES[field.id];
    const visual = factory ? factory() : createExtraIndicator();
    visuals.push({ id: field.id, update: visual.update });
    if (factory) roomDevices.appendChild(visual.element);
    else roomExtra.appendChild(visual.element);
  });

  updateVisuals(fields);
}

function applyLoadedConfigs(nextState) {
  state = nextState;
  renderFields(state.fields);
  buildRoomVisuals(state.fields);
  if (state.fieldsErrors.length > 0) {
    console.warn("Avisos ao carregar campos:", state.fieldsErrors);
  }
}

function applyFieldInput(fieldId, input) {
  const field = state.fields.find((item) => item.id === fieldId);
  if (!field) return false;

  const raw = input.value.trim();
  if (raw === "") return false;
  const value = Number(raw);
  if (!Number.isFinite(value)) return false;

  field.value = value;
  updateVisuals(state.fields);
  setFields(state.fields);
  return true;
}

function renderFields(fields) {
  fieldsContainer.replaceChildren();

  if (fields.length === 0) {
    fieldsContainer.appendChild(
      createElement("p", "panel-message", "Não foi possível carregar os campos do ambiente.")
    );
    return;
  }

  fields.forEach((field, index) => {
    const inputId = `field-input-${index}`;
    const card = createElement("article", "field-card");
    const header = createElement("div", "field-card__header");
    const label = createElement("label", "field-card__title", field.title);
    label.htmlFor = inputId;
    const meta = createElement("div", "field-card__meta");
    if (field.custom) {
      meta.append(createElement("span", "field-card__badge", "Personalizada"));
    }
    meta.append(createElement("span", "field-card__unit", field.unit));
    if (field.custom) {
      const removeButton = createElement("button", "button button--danger-ghost field-card__remove", "Remover");
      removeButton.type = "button";
      removeButton.setAttribute("aria-label", `Remover variável ${field.title}`);
      removeButton.addEventListener("click", () => removeCustomField(field.id));
      meta.append(removeButton);
    }
    header.append(label, meta);

    const description = createElement("p", "field-card__description", field.description);
    const control = createElement("div", "field-card__control");
    const input = createElement("input", "field-card__input");
    input.type = "number";
    input.step = "any";
    input.id = inputId;
    input.value = String(field.value);
    input.addEventListener("input", () => applyFieldInput(field.id, input));
    input.addEventListener("change", () => {
      if (!applyFieldInput(field.id, input)) {
        const current = state.fields.find((item) => item.id === field.id);
        input.value = String(current ? current.value : field.value);
      }
    });

    control.append(input, createElement("span", "field-card__suffix", field.unit));
    card.append(header, description, control);
    fieldsContainer.appendChild(card);
  });
}

function slugifyFieldTitle(title) {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "variavel";
}

function createFieldId(title) {
  const base = slugifyFieldTitle(title);
  const usedIds = new Set(state.fields.map((field) => field.id));
  if (!usedIds.has(base)) return base;
  let suffix = 2;
  while (usedIds.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function removeCustomField(fieldId) {
  const nextFields = state.fields.filter((field) => !(field.custom && field.id === fieldId));
  if (nextFields.length === state.fields.length) return;

  if (!setFields(nextFields)) {
    openErrorDialog(
      "Não foi possível salvar a remoção da variável neste navegador.",
      "Erro ao salvar"
    );
    return;
  }

  state.fields = nextFields;
  renderFields(state.fields);
  buildRoomVisuals(state.fields);
  openFieldFormButton.focus();
}

function showFieldMessage(messages, tone = "error") {
  const list = Array.isArray(messages) ? messages.filter(Boolean) : [messages].filter(Boolean);
  fieldFormError.dataset.tone = tone;
  fieldFormError.hidden = list.length === 0;
  fieldFormError.textContent = list.join("\n");
}

function invalidFieldKeys(errors) {
  return Object.keys(FIELD_FORM_FIELDS).filter((key) =>
    errors.some((error) => error.includes(`"${key}"`))
  );
}

function setFieldValidity(invalidKeys = []) {
  const invalid = new Set(invalidKeys);
  Object.entries(FIELD_FORM_FIELDS).forEach(([key, input]) => {
    if (!input) return;
    if (invalid.has(key)) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", "field-form-error");
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  });
}

function clearFieldValidity(input) {
  input.removeAttribute("aria-invalid");
  input.removeAttribute("aria-describedby");
}

function focusFirstInvalidField(errors) {
  const key = invalidFieldKeys(errors)[0];
  const input = key ? FIELD_FORM_FIELDS[key] : fieldInputs.title;
  if (input) input.focus();
}

function openFieldForm() {
  fieldForm.reset();
  showFieldMessage([]);
  setFieldValidity([]);
  if (!fieldDialog.open) fieldDialog.showModal();
  fieldInputs.title.focus();
}

function closeFieldForm() {
  if (fieldDialog.open) fieldDialog.close();
}

function cleanupFieldForm() {
  showFieldMessage([]);
  setFieldValidity([]);
}

function readFieldForm() {
  return {
    title: fieldInputs.title.value.trim(),
    unit: fieldInputs.unit.value.trim(),
    description: fieldInputs.description.value.trim(),
    defaultRaw: fieldInputs.defaultValue.value.trim()
  };
}

function handleFieldSubmit(event) {
  event.preventDefault();
  const form = readFieldForm();
  const candidate = {
    id: createFieldId(form.title),
    title: form.title,
    unit: form.unit,
    description: form.description,
    default: form.defaultRaw === "" ? "" : Number(form.defaultRaw),
    custom: true
  };
  const check = verifyFields([candidate]);

  if (!check.ok) {
    showFieldMessage(check.errors);
    setFieldValidity(invalidFieldKeys(check.errors));
    focusFirstInvalidField(check.errors);
    return;
  }

  const [normalized] = normalizeFields([candidate]);
  const nextFields = [...state.fields, normalized];
  if (!setFields(nextFields)) {
    showFieldMessage(["Não foi possível salvar a variável neste navegador."]);
    return;
  }

  state.fields = nextFields;
  renderFields(state.fields);
  buildRoomVisuals(state.fields);
  closeFieldForm();
}

function setOutputMessage(message, stateName) {
  aiOutput.dataset.state = stateName;
  aiOutput.replaceChildren(createElement("p", `ai-output__${stateName}`, message));
}

function openErrorDialog(message, title = "Erro na requisição") {
  errorDialogTitle.textContent = title;
  errorDialogMessage.textContent = message || "Ocorreu um erro inesperado.";
  if (!errorDialog.open) errorDialog.showModal();
  closeErrorDialogButton.focus();
}

function closeErrorDialog() {
  if (errorDialog.open) errorDialog.close();
}

function openProviderForAnalysis() {
  const check = verifyProvider(state.provider);
  const errors = state.providerErrors.length > 0 ? state.providerErrors : check.errors;
  openProviderForm({ errors, focusField: check.invalid[0] });
}

async function handleAnalyze() {
  if (isAnalyzing) return;

  const providerCheck = verifyProvider(state.provider);
  if (state.needsProviderForm || !providerCheck.ok) {
    openProviderForAnalysis();
    return;
  }

  if (!Array.isArray(state.fields) || state.fields.length === 0) {
    openErrorDialog(
      "Não há variáveis do ambiente para analisar. Verifique os campos e tente novamente.",
      "Não foi possível analisar"
    );
    return;
  }

  isAnalyzing = true;
  analyzeButton.disabled = true;
  analyzeButton.textContent = "Analisando...";
  analyzeButton.setAttribute("aria-busy", "true");
  aiOutput.setAttribute("aria-busy", "true");
  setOutputMessage("Analisando as condições da sala...", "loading");

  try {
    const answer = await requestProvider(state.provider, state.fields);
    setOutputMessage(answer, "result");
  } catch (error) {
    console.error("Falha na requisição ao provedor:", error);
    setOutputMessage("Não foi possível gerar a análise.", "error");
    openErrorDialog(error?.message || "Falha inesperada ao contatar o provedor.", "Erro na requisição");
  } finally {
    isAnalyzing = false;
    analyzeButton.disabled = false;
    analyzeButton.textContent = "Analisar com IA";
    analyzeButton.removeAttribute("aria-busy");
    aiOutput.removeAttribute("aria-busy");
  }
}

function showProviderMessage(messages, tone = "error") {
  const list = Array.isArray(messages) ? messages.filter(Boolean) : [messages].filter(Boolean);
  providerFormError.dataset.tone = tone;
  providerFormError.hidden = list.length === 0;
  providerFormError.textContent = list.join("\n");
}

function setProviderFieldValidity(invalidKeys = []) {
  const invalid = new Set(invalidKeys);
  Object.entries(providerFields).forEach(([key, input]) => {
    if (!input) return;
    if (invalid.has(key)) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", "provider-form-error");
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  });
}

function clearProviderFieldValidity(input) {
  input.removeAttribute("aria-invalid");
  input.removeAttribute("aria-describedby");
}

function resetApiKeyVisibility() {
  providerFields.apiKey.type = "password";
  toggleApiKeyButton.textContent = "Mostrar";
  toggleApiKeyButton.setAttribute("aria-pressed", "false");
}

function fillProviderForm(provider) {
  const normalized = normalizeProvider(provider);
  Object.entries(providerFields).forEach(([key, input]) => {
    if (input) input.value = normalized[key] ?? "";
  });
  resetApiKeyVisibility();
}

function readProviderForm() {
  return Object.fromEntries(
    Object.entries(providerFields).map(([key, input]) => [key, input ? input.value : ""])
  );
}

function focusFirstInvalid(check) {
  const first = check.invalid[0];
  if (first && providerFields[first]) providerFields[first].focus();
}

function openProviderForm({ errors = state.providerErrors, invalidKeys, focusField } = {}) {
  fillProviderForm(state.provider);
  const check = verifyProvider(state.provider);
  const invalid = invalidKeys ?? (errors.length > 0 ? check.invalid : []);
  setProviderFieldValidity(invalid);
  showProviderMessage(errors);

  if (!providerDialog.open) providerDialog.showModal();

  const targetKey = focusField ?? (errors.length > 0 ? check.invalid[0] : null);
  const target = (targetKey && providerFields[targetKey]) || providerFields.url;
  if (target) target.focus();
}

function closeProviderForm() {
  if (providerDialog.open) providerDialog.close();
}

function cleanupProviderForm() {
  showProviderMessage([]);
  setProviderFieldValidity([]);
  resetApiKeyVisibility();
}

async function handleProviderSubmit(event) {
  event.preventDefault();
  const candidate = normalizeProvider(readProviderForm());
  const check = verifyProvider(candidate);

  if (!check.ok) {
    showProviderMessage(check.errors);
    setProviderFieldValidity(check.invalid);
    focusFirstInvalid(check);
    return;
  }

  if (!setProvider(candidate)) {
    showProviderMessage(["Não foi possível salvar a configuração neste navegador."]);
    return;
  }

  try {
    applyLoadedConfigs(await loadConfigs());
  } catch (error) {
    showProviderMessage([`A configuração foi salva, mas não foi possível recarregar os dados: ${error.message}`]);
    return;
  }

  if (state.needsProviderForm) {
    showProviderMessage(state.providerErrors);
    setProviderFieldValidity(verifyProvider(state.provider).invalid);
    return;
  }

  closeProviderForm();
}

async function handleRemoveProvider() {
  if (!setProvider(normalizeProvider({}))) {
    showProviderMessage(["Não foi possível remover a configuração neste navegador."]);
    return;
  }

  try {
    applyLoadedConfigs(await loadConfigs());
  } catch (error) {
    showProviderMessage([`Não foi possível recarregar os dados após remover a configuração: ${error.message}`]);
    return;
  }

  fillProviderForm(state.provider);
  setProviderFieldValidity([]);
  const check = verifyProvider(state.provider);
  showProviderMessage(
    ["Configuração do provedor removida deste navegador.", ...state.providerErrors],
    "info"
  );
  focusFirstInvalid(check);
}

function handleToggleApiKey() {
  const isHidden = providerFields.apiKey.type === "password";
  providerFields.apiKey.type = isHidden ? "text" : "password";
  toggleApiKeyButton.textContent = isHidden ? "Ocultar" : "Mostrar";
  toggleApiKeyButton.setAttribute("aria-pressed", String(isHidden));
  providerFields.apiKey.focus();
}

function bindProviderFormEvents() {
  openProviderFormButton.addEventListener("click", () => openProviderForm());
  closeProviderFormButton.addEventListener("click", closeProviderForm);
  cancelProviderFormButton.addEventListener("click", closeProviderForm);
  removeProviderButton.addEventListener("click", handleRemoveProvider);
  toggleApiKeyButton.addEventListener("click", handleToggleApiKey);
  providerForm.addEventListener("submit", handleProviderSubmit);
  providerDialog.addEventListener("close", cleanupProviderForm);
  providerDialog.addEventListener("click", (event) => {
    if (event.target === providerDialog) closeProviderForm();
  });

  Object.values(providerFields).forEach((input) => {
    if (!input) return;
    input.addEventListener("input", () => clearProviderFieldValidity(input));
  });
}

function bindFieldFormEvents() {
  openFieldFormButton.addEventListener("click", openFieldForm);
  closeFieldFormButton.addEventListener("click", closeFieldForm);
  cancelFieldFormButton.addEventListener("click", closeFieldForm);
  fieldForm.addEventListener("submit", handleFieldSubmit);
  fieldDialog.addEventListener("close", cleanupFieldForm);
  fieldDialog.addEventListener("click", (event) => {
    if (event.target === fieldDialog) closeFieldForm();
  });

  Object.values(fieldInputs).forEach((input) => {
    if (!input) return;
    input.addEventListener("input", () => clearFieldValidity(input));
  });
}

function bindAnalysisEvents() {
  analyzeButton.addEventListener("click", handleAnalyze);
  closeErrorDialogButton.addEventListener("click", closeErrorDialog);
  errorDialog.addEventListener("click", (event) => {
    if (event.target === errorDialog) closeErrorDialog();
  });
}

async function init() {
  try {
    applyLoadedConfigs(await loadConfigs());
    if (state.needsProviderForm) {
      const check = verifyProvider(state.provider);
      openProviderForm({ errors: state.providerErrors, focusField: check.invalid[0] });
    }
  } catch (error) {
    console.error("Falha ao carregar configurações:", error);
    fieldsContainer.replaceChildren(
      createElement("p", "panel-message", `Falha ao carregar configurações: ${error.message}`)
    );
  }
}

bindProviderFormEvents();
bindFieldFormEvents();
bindAnalysisEvents();
init();
