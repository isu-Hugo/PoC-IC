# PoC-IC

Demonstração visual sobre o funcionamento da iniciação científica — UniCesumar 2026.

A aplicação permite descrever as condições de uma sala de aula e usar um provedor de LLM compatível com a API da OpenAI para gerar uma análise sobre o aluno em observação. O projeto é uma prova de conceito educacional e não substitui uma avaliação pedagógica ou profissional.

## Como usar

### GitHub Pages (recomendado)

Acesse: <https://isu-hugo.github.io/PoC-IC/> ou [GitHub Pages](https://isu-hugo.github.io/PoC-IC/)

1. Clique em **Configurar provedor** e informe a URL do endpoint, o modelo e a chave de API.
2. Ajuste os valores de iluminação, ruído, temperatura e outras variáveis do ambiente.
3. Se necessário, use **Adicionar variável** para incluir um novo indicador da sala.
4. Clique em **Analisar com IA** e consulte o resultado no painel.

A configuração do provedor e as variáveis personalizadas ficam salvas apenas no LocalStorage do navegador.

Para testes rápidos, é possível usar o **OpenRouter** como provedor gratuito temporário. Você pode criar uma conta e usar modelos gratuitos em: <https://openrouter.ai/openrouter/free>.

> Essa plataforma é apenas uma sugestão, sem vínculo ao projeto

### Localmente

Na raiz do projeto, inicie um servidor estático:

```bash
python3 -m http.server 8000
```

Depois acesse <http://localhost:8000> ou [LocalHost](http://localhost:8000)

Não abra o projeto diretamente por `file://`: nesse modo o navegador bloqueia o carregamento dos módulos ES e dos arquivos JSON.

## Configuração do provedor

A aplicação envia uma requisição `POST` para a URL configurada, no formato de chat completions compatível com OpenAI, usando `Authorization: Bearer <chave>`.

O provedor precisa responder com os cabeçalhos CORS adequados. Caso contrário, o navegador bloqueia a requisição e a aplicação exibe um erro citando rede/CORS (`TypeError: Failed to fetch`).

O arquivo `js/config/provider.example.json` serve como modelo. Para configuração por arquivo local, copie-o para `js/config/provider.json` e preencha os dados; esse arquivo não deve ser versionado. A configuração feita pela tela tem precedência sobre o arquivo.

## Considerações

- A chave de API fica no LocalStorage e é enviada diretamente do navegador ao provedor. Não use o app em dispositivos compartilhados nem versione chaves reais.
- Não insira dados reais ou sensíveis de alunos. Use apenas informações fictícias ou anonimizadas.
- Limpar os dados do navegador remove a configuração do provedor, os valores atuais e as variáveis personalizadas.
- A aplicação não possui backend, autenticação, banco de dados, histórico de análises ou streaming.
- O projeto usa apenas HTML, CSS e JavaScript puro (ES modules), sem etapa de build ou dependências externas em runtime.
