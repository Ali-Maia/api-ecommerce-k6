import { check, sleep } from 'k6';
import { THINK_TIME } from '../config/config.js';
import { searchTerms, pick, uniqueEmail, safeJson } from '../helpers/data.js';
import { register, login } from '../requests/auth.js';
import { listProducts, getProduct, getStock, searchProducts } from '../requests/products.js';
import { addToCart, getCart } from '../requests/cart.js';
import { createOrder, listOrders } from '../requests/orders.js';

const PASSWORD = '123456';

function think(){
  sleep(THINK_TIME);
}

let session = null;

function ensureSession(){
  if (session) return session;

  const email = uniqueEmail();
  const resRegister = register('Usuario Perf', email, PASSWORD);
  check(resRegister, { 'register: status 201': (r) => r.status === 201 });
  if (resRegister.status !== 201) return null;

  const resLogin = login(email, PASSWORD);
  check(resLogin, { 'login: status 200': (r) => r.status === 200 });
  if (resLogin.status !== 200) return null;

  session = { token: safeJson(resLogin).token };
  return session;
}

export function shoppingFlow(data){
  const user = ensureSession();
  if (!user) return;
  const token = user.token;
  think();

  const totalPages = Math.ceil(data.totalProducts / 100);
  const productPage = Math.floor(Math.random() * totalPages) + 1;
  const resList = listProducts(productPage, 100);
  check(resList, { 'products list: status 200': (r) => r.status === 200 });
  think();

  const items = safeJson(resList).items || [];
  const productId = items.length
    ? pick(items).id
    : Math.floor(Math.random() * data.totalProducts) + 1;

  const resSearch = searchProducts(pick(searchTerms).term);
  check(resSearch, { 'search: status 200': (r) => r.status === 200 });
  think();

  check(getProduct(productId), { 'product detail: status 200': (r) => r.status === 200 });
  check(getStock(productId), { 'product stock: status 200': (r) => r.status === 200 });
  think();

  const resAdd = addToCart(token, productId, 1);
  check(resAdd, { 'cart add: status 201': (r) => r.status === 201 });
  if (resAdd.status !== 201) return;

  check(getCart(token), { 'cart get: status 200': (r) => r.status === 200 });
  think();

  check(createOrder(token), { 'order create: status 201': (r) => r.status === 201 });
  check(listOrders(token), { 'orders list: status 200': (r) => r.status === 200 });
  think();
}