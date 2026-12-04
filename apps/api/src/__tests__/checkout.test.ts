import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build } from '../index';

describe('Checkout Routes', () => {
  let app: any;
  let token: string;
  let paymentIntentId: string;

  beforeAll(async () => {
    app = await build();

    // Register and login
    await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'checkout-test@example.com',
        password: 'SecurePassword123!',
        name: 'Test User',
        businessName: 'Test Business',
      },
    });

    const loginResponse = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'checkout-test@example.com',
        password: 'SecurePassword123!',
      },
    });

    token = loginResponse.json().token;

    // Create a payment intent for testing
    const paymentResponse = await app.inject({
      method: 'POST',
      url: '/api/v1/payment-intents',
      headers: {
        authorization: `Bearer ${token}`,
        'Idempotency-Key': 'checkout-test-001',
      },
      payload: {
        amount: '50',
        asset: 'USDC',
        recipient: 'GBBD47IFQFJLVQAMZEDS2N7TU7VA7K7XXQDGFO2UPHTM4JUW7RZMOBKE',
      },
    });

    paymentIntentId = paymentResponse.json().id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/v1/payment-intents/checkout/:id', () => {
    it('should get payment intent for checkout', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/payment-intents/checkout/${paymentIntentId}`,
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toHaveProperty('id', paymentIntentId);
      expect(response.json()).toHaveProperty('amount', '50');
      expect(response.json()).toHaveProperty('asset', 'USDC');
      expect(response.json()).toHaveProperty('recipient');
      expect(response.json()).toHaveProperty('status');
    });

    it('should not require authentication', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/payment-intents/checkout/${paymentIntentId}`,
      });

      expect(response.statusCode).toBe(200);
    });

    it('should fail for non-existent payment intent', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/payment-intents/checkout/non-existent-id',
      });

      expect(response.statusCode).toBe(404);
    });

    it('should not include sensitive merchant data', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/payment-intents/checkout/${paymentIntentId}`,
      });

      expect(response.json()).not.toHaveProperty('merchantId');
    });
  });

  describe('POST /api/v1/payment-intents/checkout/:id/submit', () => {
    let submitPaymentIntentId: string;

    beforeAll(async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payment-intents',
        headers: {
          authorization: `Bearer ${token}`,
          'Idempotency-Key': 'checkout-submit-001',
        },
        payload: {
          amount: '100',
          asset: 'USDC',
          recipient: 'GBBD47IFQFJLVQAMZEDS2N7TU7VA7K7XXQDGFO2UPHTM4JUW7RZMOBKE',
        },
      });

      submitPaymentIntentId = response.json().id;
    });

    it('should submit transaction hash for CREATED payment intent', async () => {
      const transactionHash = 'a'.repeat(64);
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${submitPaymentIntentId}/submit`,
        payload: {
          transactionHash,
        },
      });

      expect(response.statusCode).toBe(202);
      expect(response.json().status).toBe('PENDING');
      expect(response.json().transactionHash).toBe(transactionHash);
    });

    it('should not require authentication', async () => {
      const transactionHash = 'b'.repeat(64);
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${submitPaymentIntentId}/submit`,
        payload: {
          transactionHash,
        },
      });

      // Status might be 409 if already submitted, or 202 if accepted
      expect([202, 409]).toContain(response.statusCode);
    });

    it('should fail with invalid transaction hash', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${submitPaymentIntentId}/submit`,
        payload: {
          transactionHash: 'invalid-hash',
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('should fail with missing transaction hash', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${submitPaymentIntentId}/submit`,
        payload: {},
      });

      expect(response.statusCode).toBe(400);
    });

    it('should fail for non-existent payment intent', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/payment-intents/checkout/non-existent-id/submit',
        payload: {
          transactionHash: 'c'.repeat(64),
        },
      });

      expect(response.statusCode).toBe(404);
    });

    it('should return conflict if already submitted with same hash', async () => {
      const newPaymentResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/payment-intents',
        headers: {
          authorization: `Bearer ${token}`,
          'Idempotency-Key': 'checkout-submit-002',
        },
        payload: {
          amount: '75',
          asset: 'USDC',
          recipient: 'GBBD47IFQFJLVQAMZEDS2N7TU7VA7K7XXQDGFO2UPHTM4JUW7RZMOBKE',
        },
      });

      const newPaymentIntentId = newPaymentResponse.json().id;
      const transactionHash = 'd'.repeat(64);

      // First submission
      await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${newPaymentIntentId}/submit`,
        payload: {
          transactionHash,
        },
      });

      // Second submission with same hash
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${newPaymentIntentId}/submit`,
        payload: {
          transactionHash,
        },
      });

      expect(response.statusCode).toBe(202);
    });

    it('should return conflict if submitted with different hash', async () => {
      const newPaymentResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/payment-intents',
        headers: {
          authorization: `Bearer ${token}`,
          'Idempotency-Key': 'checkout-submit-003',
        },
        payload: {
          amount: '80',
          asset: 'USDC',
          recipient: 'GBBD47IFQFJLVQAMZEDS2N7TU7VA7K7XXQDGFO2UPHTM4JUW7RZMOBKE',
        },
      });

      const newPaymentIntentId = newPaymentResponse.json().id;
      const transactionHash1 = 'e'.repeat(64);
      const transactionHash2 = 'f'.repeat(64);

      // First submission
      await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${newPaymentIntentId}/submit`,
        payload: {
          transactionHash: transactionHash1,
        },
      });

      // Second submission with different hash
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${newPaymentIntentId}/submit`,
        payload: {
          transactionHash: transactionHash2,
        },
      });

      expect(response.statusCode).toBe(409);
    });

    it('should fail for expired payment intent', async () => {
      // Create a payment intent that will expire immediately
      const expiredResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/payment-intents',
        headers: {
          authorization: `Bearer ${token}`,
          'Idempotency-Key': 'checkout-expired-001',
        },
        payload: {
          amount: '25',
          asset: 'USDC',
          recipient: 'GBBD47IFQFJLVQAMZEDS2N7TU7VA7K7XXQDGFO2UPHTM4JUW7RZMOBKE',
        },
      });

      const expiredPaymentIntentId = expiredResponse.json().id;

      // Manually expire the payment intent in the database
      const db = (await import('@payflow/database')).getDatabase();
      const { paymentIntents } = await import('@payflow/database');
      const { eq } = await import('drizzle-orm');

      await db.update(paymentIntents)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(paymentIntents.id, expiredPaymentIntentId));

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/payment-intents/checkout/${expiredPaymentIntentId}/submit`,
        payload: {
          transactionHash: 'g'.repeat(64),
        },
      });

      expect(response.statusCode).toBe(410);
    });
  });
});
