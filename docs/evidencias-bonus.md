# Evidências – endpoints fora do SLO

*Desafio de Testes de Performance com k6 – API E-commerce Performance Lab*

Nos testes de carga com k6, **quatro endpoints** da API violaram o SLO: `POST /orders` e `GET /orders` (taxa de erros) e `GET /products` e `GET /search/products` (latência média). Este documento mostra, para cada um, a request realizada, as métricas medidas e os prints da execução.

## 1. SLO e metodologia

**SLO (vale para todos os endpoints):** latência média de até 400 ms e até 1% de erros da aplicação.

**Como cada endpoint é isolado no teste.** Toda request recebe a tag `endpoint`, e o teste define um threshold de duração e outro de erros para cada valor dessa tag. Assim o resumo do k6 mostra qual endpoint violou o SLO.

```javascript
// test/k6/requests/orders.js
http.post(`${BASE_URL}/orders`, null, {
  headers: authHeaders(token),
  tags: { endpoint: 'orders_create' },
});
```

```javascript
// test/k6/config/config.js – um par de thresholds por endpoint
for (const name of ENDPOINTS) {
  thresholds[`http_req_duration{endpoint:${name}}`] = ['avg<400'];
  thresholds[`app_errors{endpoint:${name}}`] = ['rate<0.01'];
}
```

**O que conta como erro.** Só respostas com status 5xx entram na métrica `app_errors`. Respostas 4xx (requisição inválida) não contam, porque o SLO trata de erros da aplicação.

```javascript
// test/k6/helpers/metrics.js
export const appErrors = new Rate('app_errors');

export function trackAppError(res, endpoint) {
  appErrors.add(res.status >= 500, { endpoint });
}
```

**As requests do teste são válidas.** Antes de criar o pedido, o fluxo adiciona um produto ao carrinho e confere o resultado. A Figura 5 mostra `cart add: status 201` com 100% de sucesso, então o carrinho nunca está vazio quando o pedido é criado.

```javascript
// test/k6/flows/shopping.js
check(addToCart(token, productId, 1), { 'cart add: status 201': (r) => r.status === 201 });
check(getCart(token), { 'cart get: status 200': (r) => r.status === 200 });
// ...
check(createOrder(token), { 'order create: status 201': (r) => r.status === 201 });
check(listOrders(token), { 'orders list: status 200': (r) => r.status === 200 });
```

**Execuções usadas.** Cada uma gerou um dashboard HTML, guardado em `test/k6/reports/`.

| Execução | Comando | Dashboard |
| --- | --- | --- |
| Modelo fechado, 30 VUs (cerca de 29 req/s) | `k6 run test/k6/tests/closed-model.test.js` | `dashboard-closed.html` |
| Modelo aberto, 12 iterações/s (cerca de 69 req/s) | `k6 run -e RATE=12 test/k6/tests/open-model.test.js` | `dashboard-open.html` |

## 2. Resumo dos resultados

| Endpoint | Problema | Fechado (30 VUs) | Aberto (12 it/s) | SLO |
| --- | --- | --- | --- | --- |
| `POST /orders` | Erros 5xx | 85,78% | 90,19% | ≤ 1% |
| `GET /orders` | Erros 5xx | 10,12% | 46,71% | ≤ 1% |
| `GET /products` | Latência média | 181,63 ms | **998,33 ms** | ≤ 400 ms |
| `GET /search/products` | Latência média | 57,83 ms | **1,41 s** | ≤ 400 ms |

Em negrito estão os valores de latência acima do SLO. Os valores de erro dos dois endpoints de pedidos violam o SLO nas duas execuções. Os demais endpoints (cadastro, login, carrinho, detalhe e estoque de produto) ficaram com 0,00% de erros e média abaixo de 60 ms nas duas execuções.

A média global de `http_req_duration` no modelo aberto foi de 306,76 ms, dentro do limite de 400 ms. Ela esconde os dois endpoints com cerca de 1 s de média, o que mostra a importância de medir por endpoint.

![Figura 1](img/01-fechado-thresholds-erros.png)

*Figura 1 – Modelo fechado (30 VUs): script, cenário e thresholds de erro. `POST /orders` com 85,78% e `GET /orders` com 10,12% (✗). Os demais endpoints ficaram com 0,00% (✓).*

![Figura 2](img/02-aberto-comando-thresholds-erros.png)

*Figura 2 – Modelo aberto (12 it/s): comando executado, cenário e thresholds de erro. `POST /orders` com 90,19% e `GET /orders` com 46,71% (✗).*

![Figura 3](img/03-fechado-thresholds-violados.png)

*Figura 3 – Fim da execução do modelo fechado: o k6 informa os thresholds violados (`app_errors`, `orders_create`, `orders_list` e `checks`).*

![Figura 4](img/04-aberto-thresholds-violados.png)

*Figura 4 – Fim da execução do modelo aberto: além dos erros, violaram o SLO `http_req_duration{endpoint:products_list}` e `http_req_duration{endpoint:search_products}`.*

## 3. POST /orders – erros acima do SLO

**Request realizada** (`test/k6/requests/orders.js`):

```javascript
export function createOrder(token) {
  const res = http.post(`${BASE_URL}/orders`, null, {
    headers: authHeaders(token),
    tags: { endpoint: 'orders_create' },
  });
  trackAppError(res, 'orders_create');
  return res;
}
```

| Métrica | Fechado (30 VUs) | Aberto (12 it/s) | SLO |
| --- | --- | --- | --- |
| `app_errors{endpoint:orders_create}` | 85,78% (356 de 415) | 90,19% (865 de 959) | < 1% |
| Check `order create: status 201` | 14% de sucesso (59 ✓ / 356 ✗) | 9% de sucesso (94 ✓ / 865 ✗) | – |
| `http_req_duration{endpoint:orders_create}` (média) | 58,54 ms | 58,29 ms | ≤ 400 ms |

A latência desse endpoint é normal. O problema aqui é erro, não lentidão. A taxa de falhas já é alta com carga moderada (cerca de 29 req/s) e continua perto de 90% quando a carga sobe.

![Figura 5](img/05-fechado-checks.png)

*Figura 5 – Modelo fechado, checks: `cart add` com status 201 em todas as requests (carrinho preenchido) e `order create` com 14% de sucesso (59 ✓ / 356 ✗).*

![Figura 6](img/06-fechado-custom-app-errors.png)

*Figura 6 – Modelo fechado, métricas customizadas: `orders_create` com 356 erros em 415 requests e `orders_list` com 42 em 415. A métrica `search_duration` ficou em 57,83 ms de média.*

![Figura 7](img/07-aberto-checks.png)

*Figura 7 – Modelo aberto, checks: `order create` com 9% de sucesso (94 ✓ / 865 ✗) e `orders list` com 53% (511 ✓ / 448 ✗).*

![Figura 8](img/08-aberto-custom-app-errors.png)

*Figura 8 – Modelo aberto, métricas customizadas: `orders_create` com 865 erros em 959 requests e `orders_list` com 448 em 959. A métrica `search_duration` subiu para 1,41 s de média.*

## 4. GET /orders – erros acima do SLO

**Request realizada** (`test/k6/requests/orders.js`):

```javascript
export function listOrders(token) {
  const res = http.get(`${BASE_URL}/orders`, {
    headers: authHeaders(token),
    tags: { endpoint: 'orders_list' },
  });
  trackAppError(res, 'orders_list');
  return res;
}
```

| Métrica | Fechado (30 VUs) | Aberto (12 it/s) | SLO |
| --- | --- | --- | --- |
| `app_errors{endpoint:orders_list}` | 10,12% (42 de 415) | 46,71% (448 de 959) | < 1% |
| Check `orders list: status 200` | 89% de sucesso (373 ✓ / 42 ✗) | 53% de sucesso (511 ✓ / 448 ✗) | – |
| `http_req_duration{endpoint:orders_list}` (média) | 61,02 ms | 59,01 ms | ≤ 400 ms |

O erro **cresce com a carga**: de 10,12% com cerca de 29 req/s para 46,71% com cerca de 69 req/s. É uma degradação gradual, ao contrário de `POST /orders`, que falha em um patamar alto desde o início. As evidências estão nas Figuras 1 e 2 (thresholds), 5 e 7 (checks) e 6 e 8 (erros por endpoint).

## 5. GET /products – latência acima do SLO

**Request realizada** (`test/k6/requests/products.js`):

```javascript
export function listProducts(page = 1, limit = 10) {
  const res = http.get(`${BASE_URL}/products?page=${page}&limit=${limit}`, {
    tags: { endpoint: 'products_list' },
  });
  trackAppError(res, 'products_list');
  return res;
}
```

| Métrica | Fechado (30 VUs) | Aberto (12 it/s) | SLO |
| --- | --- | --- | --- |
| `http_req_duration{endpoint:products_list}` (média) | 181,63 ms ✓ | **998,33 ms** ✗ | ≤ 400 ms |
| p(95) | 213,79 ms | 2,5 s | – |
| `app_errors{endpoint:products_list}` | 0,00% | 0,00% | < 1% |

Com carga moderada o endpoint cumpre o SLO. Com carga maior a latência sobe de forma gradual até cerca de 1 s de média, e o p(95) chega a 2,5 s. No mesmo teste, `GET /products/:id` e `GET /products/:id/stock` ficaram abaixo de 1 ms, então o problema é específico da listagem.

![Figura 9](img/09-fechado-http-duracao.png)

*Figura 9 – Modelo fechado, duração por endpoint: `products_list` com média de 181,63 ms (p95 de 213,79 ms) e `search_products` com média de 57,83 ms (p95 de 66,04 ms).*

![Figura 10](img/10-aberto-thresholds-latencia.png)

*Figura 10 – Modelo aberto, thresholds de duração: `products_list` com avg=998.33ms (✗) e `search_products` com avg=1.41s (✗). Os demais endpoints ficaram dentro do SLO (✓).*

![Figura 11](img/11-aberto-http-duracao.png)

*Figura 11 – Modelo aberto, duração por endpoint: `products_list` com média de 998,33 ms (p95 de 2,5 s) e `search_products` com média de 1,41 s (p95 de 2,01 s).*

## 6. GET /search/products – latência acima do SLO

**Request realizada** (`test/k6/requests/products.js`), com termo de busca vindo do arquivo `fixtures/search-terms.json`:

```javascript
export function searchProducts(term) {
  const res = http.get(`${BASE_URL}/search/products?q=${encodeURIComponent(term)}&limit=10`, {
    tags: { endpoint: 'search_products', name: 'GET /search/products' },
  });
  searchDuration.add(res.timings.duration);
  trackAppError(res, 'search_products');
  return res;
}
```

| Métrica | Fechado (30 VUs) | Aberto (12 it/s) | SLO |
| --- | --- | --- | --- |
| `http_req_duration{endpoint:search_products}` (média) | 57,83 ms ✓ | **1,41 s** ✗ | ≤ 400 ms |
| p(95) | 66,04 ms | 2,01 s | – |
| Métrica customizada `search_duration` (média) | 57,83 ms | 1,41 s | – |
| `app_errors{endpoint:search_products}` | 0,00% | 0,00% | < 1% |

O comportamento é **abrupto**: o endpoint responde em cerca de 58 ms com carga moderada e, no teste mais pesado, a maior parte das respostas leva cerca de 2 s (mediana de 2 s). Não há erros, só lentidão. As evidências estão nas Figuras 9, 10 e 11, e a métrica `search_duration` aparece nas Figuras 6 e 8.

## 7. Comportamento com o aumento da carga

| Endpoint | Tipo de problema | Fechado → Aberto | Padrão |
| --- | --- | --- | --- |
| `POST /orders` | Erros | 85,78% → 90,19% | Alto desde carga moderada |
| `GET /orders` | Erros | 10,12% → 46,71% | Gradual |
| `GET /products` | Latência | 181,63 ms → 998,33 ms | Gradual |
| `GET /search/products` | Latência | 57,83 ms → 1,41 s | Abrupto |

O modelo aberto expôs os quatro problemas. O modelo fechado mostrou apenas os dois endpoints de erro, porque, quando a API desacelera, os VUs também desaceleram e a pressão diminui. No modelo aberto o k6 mantém a taxa de chegada e cria VUs extras quando necessário: a Figura 14 mostra 125 VUs e 75 iterações descartadas (`dropped_iterations`).

![Figura 12](img/12-dashboard-fechado-overview.png)

*Figura 12 – Dashboard do modelo fechado (Overview): 30 VUs, taxa de requisições estável entre 30 e 35 req/s, p(95) em torno de 200 ms e falhas em torno de 12%.*

![Figura 13](img/13-dashboard-aberto-overview.png)

*Figura 13 – Dashboard do modelo aberto (Overview): a taxa de requisições chega perto de 100 req/s, e o p(95) e a taxa de falhas sobem junto com a carga (p(95) próximo de 2 s).*

![Figura 14](img/14-aberto-execucao-vus.png)

*Figura 14 – Modelo aberto, seção EXECUTION: 959 iterações, 75 iterações descartadas e até 125 VUs, criados pelo k6 para manter a taxa de chegada.*

## 8. Causa provável (leitura do código da API)

A leitura de `src/utils/performance.js` e `src/services/requestRateMonitor.js` do repositório da API explica o que foi medido. Cada rota aplica um perfil de degradação que depende da **taxa total de requisições por segundo** recebida pela API (todas as rotas somadas), não do número de VUs.

| Endpoint | Perfil | Comportamento no código |
| --- | --- | --- |
| `GET /products` | gradual-latency | 50 ms até 30 req/s, 200 ms até 60, 800 ms até 100 e 2500 ms acima |
| `GET /search/products` | abrupt-latency | 50 ms até 60 req/s e 2000 ms acima |
| `POST /orders` | abrupt-errors | 0% de erro até 10 req/s e 90% acima |
| `GET /orders` | gradual-errors | 0% até 30 req/s, 15% até 60, 30% até 100 e 80% acima |

Isso é consistente com as medições: `POST /orders` já falha com cerca de 29 req/s, `GET /products` ficou em cerca de 180 ms nesse patamar, e `GET /search/products` só degradou quando a taxa passou de 60 req/s.

## 9. Como reproduzir

Com a API rodando em `http://localhost:3000`, na raiz do projeto:

```bash
# Modelo fechado (30 VUs)
k6 run test/k6/tests/closed-model.test.js

# Modelo aberto (12 iterações por segundo)
k6 run -e RATE=12 test/k6/tests/open-model.test.js
```

Para gerar o dashboard HTML (PowerShell):

```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/dashboard-open.html"
k6 run -e RATE=12 test/k6/tests/open-model.test.js
```

Como a API sorteia os erros, as taxas variam um pouco entre execuções (por exemplo, `GET /orders` ficou entre 10% e 17% no modelo fechado). Os valores deste documento são os de uma execução específica, a mesma dos prints e dos dashboards.
