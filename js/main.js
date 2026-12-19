import { loadConfigs } from "./loader.js";
import { setFields } from "./storage.js";

const LAMP_MAX_LUX = 1000;
const SOUND_MAX_DB = 120;
const TEMP_MIN_C = 5;
const TEMP_MAX_C = 40;

const fieldsContainer = document.querySelector("#fields");
const roomElement = document.querySelector("#room");
const roomDevices = document.querySelector("#room-devices");
const roomExtra = document.querySelector("#room-extra");

const visuals = [];
let state = { provider: null, fields: [], needsProviderForm: false, errors: [] };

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

function applyFieldInput(field, input) {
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
    header.append(label, createElement("span", "field-card__unit", field.unit));

    const description = createElement("p", "field-card__description", field.description);
    const control = createElement("div", "field-card__control");
    const input = createElement("input", "field-card__input");
    input.type = "number";
    input.step = "any";
    input.id = inputId;
    input.value = String(field.value);
    input.addEventListener("input", () => applyFieldInput(field, input));
    input.addEventListener("change", () => {
      if (!applyFieldInput(field, input)) input.value = String(field.value);
    });

    control.append(input, createElement("span", "field-card__suffix", field.unit));
    card.append(header, description, control);
    fieldsContainer.appendChild(card);
  });
}

async function init() {
  try {
    state = await loadConfigs();
    renderFields(state.fields);
    buildRoomVisuals(state.fields);
    if (state.errors.length > 0) {
      console.warn("Avisos ao carregar configurações:", state.errors);
    }
  } catch (error) {
    console.error("Falha ao carregar configurações:", error);
    fieldsContainer.replaceChildren(
      createElement("p", "panel-message", `Falha ao carregar configurações: ${error.message}`)
    );
  }
}

init();
