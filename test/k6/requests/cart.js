import http from 'k6/http';
import { BASE_URL } from '../config/config.js';
import { authHeaders } from './auth.js';
import { trackAppError } from '../helpers/metrics.js';

export function addToCart(token, productId, quantity = 1){
  const res = http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify({ productId, quantity }),
    { headers: authHeaders(token), tags: { endpoint: 'cart_add_item' } }
  );

  trackAppError(res, 'cart_add_item');
  return res;
}

export function getCart(token){
  const res = http.get(`${BASE_URL}/cart`, {
    headers: authHeaders(token),
    tags: { endpoint: 'cart_get' },
  });
  trackAppError(res, 'cart_get');
  return res;
}