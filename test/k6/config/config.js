// Variáveis de ambiente
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const THINK_TIME = Number(__ENV.THINK_TIME || 1); 

// Duração das fases do teste
export const RAMP_UP = Number(__ENV.RAMP_UP || 30);
export const HOLD = Number(__ENV.HOLD || 60);
export const RAMP_DOWN = Number(__ENV.RAMP_DOWN || 20);

// usuários virtuais no modelo fechado e iterações por segundo no modelo aberto
export const TARGET_VUS = Number(__ENV.VUS || 30);
export const TARGET_RATE = Number(__ENV.RATE || 5);

// Valor da tag endpoint de cada request
const ENDPOINTS = [
  'auth_register',
  'auth_login',
  'products_list',
  'products_detail',
  'products_stock',
  'search_products',
  'cart_add_item',
  'cart_get',
  'orders_create',
  'orders_list',
];

// Thresholds globais
export const thresholds = {
  http_req_duration: ['avg<400'],
  app_errors: ['rate<0.01'],
  checks: ['rate>0.95'],
};

// Um threshold por endpoint
for (const name of ENDPOINTS) {
  thresholds[`http_req_duration{endpoint:${name}}`] = ['avg<400'];
  thresholds[`app_errors{endpoint:${name}}`] = ['rate<0.01'];
}