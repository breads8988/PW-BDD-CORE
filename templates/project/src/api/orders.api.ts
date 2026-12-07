import { z } from 'zod';
import { ApiClient, urlPath } from '@breads8988/pw-core';
import { OrderSchema, type NewOrder } from './schemas';

/** A typed query object: pass only the filters a call actually uses. */
export interface OrderListQuery extends Record<string, string | number | boolean | undefined> {
  status?: string;
}

// One method per endpoint. Every response is parsed with its schema.
// A path param is a parameter of the method; a query object is typed (OrderListQuery above).
// The endpoints below are EXAMPLES: replace them with the app's real API.
export class OrdersApi extends ApiClient {
  createOrder(newOrder: NewOrder) {
    return this.post('/api/orders', newOrder, OrderSchema);
  }

  listOrders(query: OrderListQuery = {}) {
    return this.get('/api/orders', z.array(OrderSchema), { params: query });
  }

  getOrder(orderId: string) {
    return this.get(urlPath('/api/orders/:id', { id: orderId }), OrderSchema);
  }

  deleteOrder(orderId: string) {
    return this.delete(urlPath('/api/orders/:id', { id: orderId }), z.undefined());
  }
}
