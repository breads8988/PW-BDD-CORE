import { createTest, withCleanup } from '@breads8988/pw-core';
import project from '../../project.config';
import { OrdersApi } from '../api/orders.api';
import type { Order, NewOrder } from '../api/schemas';
import { OrderDetailPage } from '../pages/order-detail.page';

/** State shared between the steps of one scenario. Read it with need(ctx.orderId, 'orderId'). */
export interface ScenarioContext {
  orderId: string;
}

interface ProjectFixtures {
  orderDetailPage: OrderDetailPage;
  ordersApi: OrdersApi;
  /** Creates an order through the API; every order created is deleted after the test */
  createOrder: (newOrder: NewOrder) => Promise<Order>;
}

// createTest gives `ui`, `ctx` and the session chosen by the role tag (@admin, @user).
export const test = createTest<ScenarioContext>(project).extend<ProjectFixtures>({
  orderDetailPage: async ({ page, ui }, use) => {
    await use(new OrderDetailPage(page, ui));
  },

  ordersApi: async ({ request }, use) => {
    await use(new OrdersApi(request));
  },

  createOrder: async ({ ordersApi }, use) => {
    await withCleanup(
      use,
      (newOrder: NewOrder) => ordersApi.createOrder(newOrder),
      (order) => ordersApi.deleteOrder(order.id),
    );
  },
});

// Steps and tests import expect from here, never from @playwright/test.
export { expect } from '@playwright/test';
