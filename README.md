# Desafio de Testes de Performance com k6 – E-commerce Performance Lab API

Projeto de testes de carga com **k6** para a API de eCommerce
(https://github.com/tiagotaq/ecommerce_performance_lab_api).

O teste simula usuários que se cadastram, fazem login, navegam, buscam, colocam produtos no carrinho e fecham pedidos.
Cada VU cria uma sessão (cadastro e login) e a reutiliza nas iterações seguintes.
O SLO de referência é **latência média ≤ 400 ms** e **erros da aplicação ≤ 1%**.
Os thresholds do código são estritos: `avg<400` e `rate<0.01`.

## Pré-requisitos

- Node.js 18+ e npm (para subir a API)
- k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/)

## Como rodar

### 1. Subir a API (em um terminal)

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api
cd ecommerce_performance_lab_api
npm install
npm start
```

A API sobe em `http://localhost:3000` (Swagger em `/api-docs`).

### 2. Rodar os testes (em outro terminal, na raiz deste projeto)

```bash
# Validação rápida (1 usuário, 1 iteração)
k6 run --vus 1 --iterations 1 test/k6/tests/closed-model.test.js

# Modelo fechado (baseado em usuários virtuais)
k6 run test/k6/tests/closed-model.test.js

# Modelo aberto (baseado em throughput)
k6 run test/k6/tests/open-model.test.js
```

### 3. Gerar o dashboard HTML

Linux/Mac/Git Bash:

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/dashboard-closed.html \
  k6 run test/k6/tests/closed-model.test.js
```

Windows PowerShell:

```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/dashboard-closed.html"
k6 run test/k6/tests/closed-model.test.js
```

O HTML é gravado ao final da execução. Há exemplos já gerados em `test/k6/reports/`.

### Variáveis de ambiente disponíveis

| Variável | Padrão | Para que serve |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `VUS` | `30` | Usuários virtuais no pico (modelo fechado) |
| `RATE` | `5` | Iterações por segundo no pico (modelo aberto) |
| `RAMP_UP` / `HOLD` / `RAMP_DOWN` | `30` / `60` / `20` | Duração (segundos) de cada fase |
| `THINK_TIME` | `1` | Pausa (segundos) em pontos selecionados da jornada |

Exemplo: `k6 run -e VUS=60 -e HOLD=90 test/k6/tests/closed-model.test.js`

> Atenção: a API tem endpoints propositalmente lentos ou instáveis, então os thresholds podem falhar
> mesmo com carga moderada. O resultado depende da carga, dos dados e das condições de cada execução.

## Estrutura

```
test/k6/
├── config/config.js          # variáveis de ambiente, SLO e thresholds
├── fixtures/search-terms.json# massa de dados (Data Driven)
├── helpers/
│   ├── data.js               # SharedArray, dados únicos, utilitários
│   ├── metrics.js            # métricas customizadas
│   └── setup.js              # lógica da função setup
├── requests/                 # uma função por endpoint
│   ├── auth.js
│   ├── products.js
│   ├── cart.js
│   └── orders.js
├── flows/shopping.js         # jornada do usuário
├── tests/
│   ├── closed-model.test.js  # modelo fechado
│   └── open-model.test.js    # modelo aberto
└── reports/                  # dashboards HTML
```

## Onde cada conceito foi aplicado

### 1. Rampup e Rampdown (stages)
**Onde:** `tests/closed-model.test.js` e `tests/open-model.test.js`, dentro de `stages`.

Cada teste tem três fases: sobe a carga (rampup, `RAMP_UP`), mantém estável (`HOLD`) e desce até zero
(rampdown, `RAMP_DOWN`). No modelo fechado o alvo é em VUs; no aberto é em iterações por segundo.

### 2. Think Time (sleep)
**Onde:** função `think()` em `flows/shopping.js`.

`think()` chama `sleep(THINK_TIME)` em pontos selecionados entre etapas da jornada, simulando pausas
do usuário. Não há pausa entre todas as requests. O valor é configurável pela variável `THINK_TIME`.

### 3. Checks
**Onde:** checks de status em `flows/shopping.js` e `helpers/setup.js`.

As requests da jornada são validadas pelo status esperado (por exemplo, `order create: status 201`).
No setup, `/status` tem um check; a consulta de produtos é validada pela presença do total retornado.
Os checks aparecem no resumo do k6 e alimentam o threshold `checks`.

### 4. Thresholds
**Onde:** `config/config.js`, objeto `thresholds`.

- Globais: `http_req_duration: avg<400`, `app_errors: rate<0.01` e `checks: rate>0.95`.
- Por endpoint: um loop cria `http_req_duration{endpoint:X}` e `app_errors{endpoint:X}` para cada
  endpoint, usando a tag `endpoint` definida nas requests. Assim o resumo mostra qual endpoint
  viola o SLO.

### 5. Geração dinâmica de dados
**Onde:** `uniqueEmail()` em `helpers/data.js`, usada em `flows/shopping.js` no cadastro de usuário.

O e-mail combina o id do VU, o número da iteração, o timestamp e um número aleatório
(`user_<vu>_<iteração>_<timestamp>_<aleatório>@perf.local`), tornando colisões improváveis entre
VUs e execuções.

### 6. Reaproveitamento de dados de outra request
**Onde:** `flows/shopping.js`.

- O `token` vem da resposta do `POST /auth/login` e é usado no header `Authorization` do carrinho e dos pedidos.
- O `productId` é escolhido entre os itens de uma página aleatória do `GET /products` (até 100 itens)
  e é usado em detalhe, estoque e carrinho. Se a resposta não trouxer itens, o fluxo usa o total
  obtido no setup para sortear um ID.

### 7. Variáveis de ambiente
**Onde:** `config/config.js` (`__ENV.BASE_URL`, `__ENV.VUS`, `__ENV.RATE`, `__ENV.THINK_TIME` etc.).

Todas têm valor padrão. Para mudar, use `-e NOME=valor` no comando do k6.

### 8. Massa de dados externa com SharedArray (Data Driven)
**Onde:** `helpers/data.js` (`searchTerms`) e `fixtures/search-terms.json`.

O arquivo JSON é lido uma única vez com `SharedArray` e compartilhado entre todos os VUs, sem
duplicar memória. Cada iteração sorteia um termo do arquivo para a busca de produtos
(`GET /search/products`).

### 9. Função setup
**Onde:** `setup()` nos dois arquivos de `tests/`, com a lógica em `helpers/setup.js`.

Roda uma vez antes da carga: confirma que a API está no ar (se não estiver, o teste aborta com
mensagem clara) e lê o total de produtos. O objeto retornado chega como parâmetro `data` em cada
iteração, define o número de páginas sorteáveis e permite sortear um `productId` se a listagem não
trouxer itens.

### 10. Métricas customizadas
**Onde:** `helpers/metrics.js`.

- `Trend` `create_order_duration` e `search_duration`: duração de criação de pedido e de busca.
- `Counter` `orders_created`: total de pedidos criados com sucesso.
- `Rate` `app_errors`: proporção de erros da **aplicação** (status 5xx), com a tag `endpoint`.
  Pela definição dessa métrica, respostas 4xx não entram na taxa; isso não significa que todo 4xx
  seja uma requisição inválida (por exemplo, falta de estoque pode retornar 409).

### 11. Modelo fechado (usuários virtuais)
**Onde:** `tests/closed-model.test.js`, executor `ramping-vus`.

A carga é definida pelo número de VUs simultâneos. Cada VU só inicia uma nova iteração depois de
terminar a anterior; se a API desacelera, o número de requisições por segundo cai.

### 12. Modelo aberto (throughput)
**Onde:** `tests/open-model.test.js`, executor `ramping-arrival-rate`.

A carga é definida pela taxa de iterações por segundo, independentemente do tempo de resposta. Se
a API desacelera, o k6 pode alocar mais VUs (até `maxVUs`) para tentar manter a taxa. Se esse limite
for atingido, podem ocorrer iterações descartadas (`dropped_iterations`); monitore essa métrica ao
interpretar os resultados.

### 13. Modularização
**Onde:** toda a estrutura de `test/k6/`.

Cada responsabilidade fica em um módulo: configuração (`config/`), dados e métricas (`helpers/`),
chamadas HTTP (`requests/`), jornada (`flows/`) e cenários de carga (`tests/`). Os dois testes
reutilizam o mesmo fluxo e o mesmo `setup`, mudando apenas o modelo de carga.

## Bônus: endpoints fora do SLO

Na execução registrada em [`docs/evidencias-bonus.md`](docs/evidencias-bonus.md), foram identificados
**4 endpoints** fora do SLO. Os números são específicos daquela execução e não garantem o mesmo
resultado em todas as rodadas. Como o fluxo atual seleciona produtos de páginas aleatórias e encerra
a iteração se a inclusão no carrinho falhar, reexecute os testes e atualize as evidências antes de
atribuir esses números ao código atual.

| Endpoint | Problema |
|---|---|
| `POST /orders` | Taxa de erros 5xx muito acima de 1% |
| `GET /orders` | Taxa de erros 5xx acima de 1% |
| `GET /products` | Latência média acima de 400 ms sob carga alta |
| `GET /search/products` | Latência média acima de 400 ms sob carga alta |
