# AGENTS.md

Instruções para agentes de código que trabalham neste repositório.

## Contexto

PoC-IC é uma prova de conceito que usa um LLM para analisar um aluno em observação, levando em conta variáveis do ambiente da sala (iluminação, ruído, temperatura, etc.). O usuário informa os valores, o app monta um prompt e envia ao provedor configurado.

A PoC roda 100% no navegador e é publicada no GitHub Pages. Não há backend.

## Restrições (não negociáveis)

- Apenas HTML, CSS e JavaScript puros (ES modules). Sem frameworks, sem bundler, sem `npm`, sem etapa de build.
- Nenhuma dependência externa em runtime. Se for realmente necessária, perguntar antes.
- Nunca colocar API keys, tokens ou dados reais de alunos no repositório (nem em exemplos, nem em testes).
- O app precisa funcionar em HTTPS (GitHub Pages) e localmente via servidor estático (`python -m http.server`). `file://` não é suportado, pois o `fetch()` de arquivos locais é bloqueado.

## Estrutura

```text
PoC-IC/
├── index.html
├── style.css
├── js/
│    ├── main.js        orquestra: eventos, form, render, pop-up de erro
│    ├── loader.js      loadConfigs(), verifyProvider(), verifyFields()
│    ├── storage.js     leitura/escrita no LocalStorage, sem regra de negócio
│    ├── requester.js   buildPrompt(), requestProvider()
│    └── config/
│         ├── provider.example.json   modelo sem chave (versionado)
│         ├── provider.json           local do usuário (no .gitignore se tiver chave)
│         └── fields.json             propriedades do ambiente
└── README.md
```

## Responsabilidades por arquivo

- `storage.js`: apenas `getProvider()`, `getFields()`, `setProvider(obj)`, `setFields(arr)` e `clear`. Não faz `fetch`, não valida.
- `loader.js`: faz `fetch()` dos JSON, normaliza, valida e grava via `storage.js`. JSON e formulário devem produzir o **mesmo objeto** e passar pelo mesmo `set*` (idempotência).
- `requester.js`: funções que **recebem dados por parâmetro** e não leem o storage. `buildPrompt()` é pura.
- `main.js`: único ponto que liga as camadas e toca no DOM.

Precedência de configuração: valor do LocalStorage vence o valor do JSON. O formulário de configuração abre automaticamente se faltar campo obrigatório (ex.: `apiKey`).

## Formatos

`provider.json`: `url`, `model`, `apiKey`, `systemPrompt`.

`fields.json`: lista de itens com `id`, `title`, `unit`, `description` (contexto para a IA) e `default`. Novos itens devem aparecer na tela e no prompt sem alterar o JavaScript.

## Convenções de código

- Funções pequenas e atômicas, uma responsabilidade cada.
- Elementos do DOM criados com `createElement` e `appendChild` (evitar `innerHTML` com dados do usuário ou do LLM).
- `async/await` com `try/catch`. Erros de requisição viram pop-up para o usuário, e o texto deve citar CORS e rede como causas possíveis de `TypeError: Failed to fetch`.
- Nomes de variáveis e funções em inglês. Textos da interface e comentários em português.
- Cores e tamanhos da sala via variáveis CSS. Representação visual só com HTML e CSS (emojis ou formas simples).

## Requisições ao provedor

- Formato compatível com OpenAI: `POST {url}` com `messages`, `model` e header `Authorization: Bearer`.
- O provedor precisa responder com cabeçalhos CORS, senão o navegador bloqueia. Provedores direto na nuvem (OpenRouter, Groq, Gemini) costumam permitir.
- O proxy local testado (`http://127.0.0.1:31415`) **não envia CORS** na resposta ao `OPTIONS`. Não depender dele sem ajuste.
- Chamar `http://localhost` a partir de uma página HTTPS pode ser bloqueado em alguns navegadores (Safari) ou exigir permissão (Chrome).

## Como validar uma mudança

1. Subir `python -m http.server` na raiz e abrir `http://localhost:8000`.
2. Carregar com e sem `provider.json` e verificar se o formulário abre quando deve.
3. Alterar um campo ambiental e conferir o efeito visual e o prompt gerado.
4. Forçar um erro (URL inválida) e confirmar o pop-up.
5. Recarregar a página e confirmar a persistência no LocalStorage.

## Fora de escopo por enquanto

Autenticação, backend, banco de dados, histórico de análises, suporte a streaming.