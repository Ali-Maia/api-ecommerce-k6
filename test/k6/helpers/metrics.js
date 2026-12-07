import { Trend, Counter, Rate } from 'k6/metrics';

export const createOrderDuration = new Trend('create_order_duration', true);
export const searchDuration = new Trend('search_duration', true);

export const ordersCreated = new Counter('orders_created');

export const appErrors = new Rate('app_errors');

export function trackAppError(res, endpoint){
  appErrors.add(res.status >= 500, { endpoint });
}