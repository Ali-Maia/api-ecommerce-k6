import http from 'k6/http';
import { BASE_URL } from '../config/config.js';
import { trackAppError } from '../helpers/metrics.js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function authHeaders(token){
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export function register(name, email, password){
  const res = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({ name, email, password }),
    { headers: JSON_HEADERS, tags: { endpoint: 'auth_register' } }
  );
  trackAppError(res, 'auth_register');
  return res;
}

export function login(email, password) {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: JSON_HEADERS, tags: { endpoint: 'auth_login' } }
  );
  trackAppError(res, 'auth_login');
  return res;
}