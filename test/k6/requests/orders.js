import http from 'k6/http';
import { BASE_URL } from '../config/config.js';
import { authHeaders } from './auth.js';
import { trackAppError, createOrderDuration, ordersCreated } from '../helpers/metrics.js';

export function createOrder(token){
  const res = http.post(`${BASE_URL}/orders`, null, {
    headers: authHeaders(token),
    tags: { endpoint: 'orders_create' },
  });

  createOrderDuration.add(res.timings.duration);
  if (res.status === 201) ordersCreated.add(1);
  trackAppError(res, 'orders_create');
  return res;
}

export function listOrders(token){
  const res = http.get(`${BASE_URL}/orders`, {
    headers: authHeaders(token),
    tags: { endpoint: 'orders_list' },
  });
  trackAppError(res, 'orders_list');
  return res;
}