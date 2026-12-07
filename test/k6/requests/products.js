import http from 'k6/http';
import { BASE_URL } from '../config/config.js';
import { trackAppError, searchDuration } from '../helpers/metrics.js';

export function listProducts(page = 1, limit = 10){
  const res = http.get(`${BASE_URL}/products?page=${page}&limit=${limit}`, {
    tags: { endpoint: 'products_list' },
  });
  trackAppError(res, 'products_list');
  return res;
}

export function getProduct(id){
  const res = http.get(`${BASE_URL}/products/${id}`, {
    tags: { endpoint: 'products_detail', name: 'GET /products/:id' },
  });
  trackAppError(res, 'products_detail');
  return res;
}

export function getStock(id){
  const res = http.get(`${BASE_URL}/products/${id}/stock`, {
    tags: { endpoint: 'products_stock', name: 'GET /products/:id/stock' },
  });
  trackAppError(res, 'products_stock');
  return res;
}

export function searchProducts(term){
  const res = http.get(`${BASE_URL}/search/products?q=${encodeURIComponent(term)}&limit=10`, {
    tags: { endpoint: 'search_products', name: 'GET /search/products' },
  });
  searchDuration.add(res.timings.duration);
  trackAppError(res, 'search_products');
  return res;
}