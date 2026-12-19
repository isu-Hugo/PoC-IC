export function buildPrompt(fields) {
  const lines = fields.map((field) => {
    const value = field.value ?? field.default;
    return `- ${field.title} (${field.unit}): ${value}. Contexto: ${field.description}`;
  });
  return [
    "Analise o aluno em observação considerando as condições da sala:",
    ...lines,
    "Descreva os possíveis impactos no aluno e sugira ajustes no ambiente."
  ].join("\n");
}

async function readErrorDetail(response) {
  try {
    const data = await response.json();
    return data?.error?.message ?? "";
  } catch {
    return "";
  }
}

export async function requestProvider(provider, fields) {
  const messages = [];
  if (provider.systemPrompt) {
    messages.push({ role: "system", content: provider.systemPrompt });
  }
  messages.push({ role: "user", content: buildPrompt(fields) });

  let response;
  try {
    response = await fetch(provider.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`
      },
      body: JSON.stringify({ model: provider.model, messages })
    });
  } catch {
    throw new Error(
      "Falha de rede ao contatar o provedor (TypeError: Failed to fetch). Verifique a conexão (rede) e se o provedor permite CORS."
    );
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response);
    const suffix = detail ? ` Detalhe: ${detail}` : "";
    throw new Error(`O provedor respondeu com status ${response.status}.${suffix}`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("O provedor retornou uma resposta inválida (não JSON).");
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("O provedor respondeu sem conteúdo de análise.");
  return content;
}
