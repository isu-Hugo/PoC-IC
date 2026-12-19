import { loadConfigs } from "./loader.js";
import { buildPrompt, requestProvider } from "./requester.js";

const status = document.querySelector("#status");

function showStatus(message) {
  if (status) status.textContent = message;
}

async function init() {
  try {
    const configs = await loadConfigs();
    console.log("Configurações carregadas:", configs);
    console.log("Prompt gerado:", buildPrompt(configs.fields));

    const providerState = configs.needsProviderForm
      ? "Formulário de provedor necessário."
      : "Provedor configurado.";
    const warnings = configs.errors.length > 0 ? ` Avisos: ${configs.errors.join(" ")}` : "";
    showStatus(`${providerState}${warnings} Veja o console para os detalhes.`);

    window.pocIc = { ...configs, buildPrompt, requestProvider, loadConfigs };
  } catch (error) {
    console.error("Falha ao carregar configurações:", error);
    showStatus(`Falha ao carregar configurações: ${error.message}`);
  }
}

init();
