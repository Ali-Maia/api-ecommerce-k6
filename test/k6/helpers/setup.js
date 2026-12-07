import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config/config.js';
import { safeJson } from './data.js';

export function prepareTest(){
  const status = http.get(`${BASE_URL}/status`);
  const apiUp = check(status, { 'setup: API no ar': (r) => r.status === 200 });
  if (!apiUp) throw new Error(`API fora do ar em ${BASE_URL}. Suba a API antes de rodar o teste.`);

  const list = http.get(`${BASE_URL}/products?limit=1`, { tags: { endpoint: 'setup' } });
  const total = safeJson(list).total;
  if (!total) throw new Error('Não foi possível ler o total de produtos no setup.');

  return { totalProducts: total };
}