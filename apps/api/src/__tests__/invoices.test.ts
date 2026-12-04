import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build } from '../index';

describe('Invoice Routes', () => {
  let app: any;
  let token: string;

  beforeAll(async () => {
    app = await build();

    // Register and login
    await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'invoice-test@example.com',
        password: 'SecurePassword123!',
        name: 'Test User',
        businessName: 'Test Business',
      },
    });

    const loginResponse = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'invoice-test@example.com',
        password: 'SecurePassword123!',
      },
    });

    token = loginResponse.json().token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/invoices', () => {
    it('should create an invoice', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-001',
          customerName: 'Jane Doe',
          customerEmail: 'jane@example.com',
          description: 'Services',
          amount: '500',
          asset: 'USDC',
          dueDate: '2026-12-31',
        },
      });

      expect(response.statusCode).toBe(201);
      expect(response.json()).toHaveProperty('id');
      expect(response.json()).toHaveProperty('invoiceNumber', 'INV-001');
      expect(response.json()).toHaveProperty('status', 'DRAFT');
    });

    it('should fail without authentication', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        payload: {
          invoiceNumber: 'INV-002',
          amount: '500',
          asset: 'USDC',
        },
      });

      expect(response.statusCode).toBe(401);
    });

    it('should fail with missing required fields', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          customerName: 'Jane Doe',
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('should fail with invalid amount', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-003',
          amount: '-500',
          asset: 'USDC',
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('should fail with duplicate invoice number', async () => {
      const payload = {
        invoiceNumber: 'INV-DUPLICATE',
        amount: '500',
        asset: 'USDC',
      };

      await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload,
      });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload,
      });

      expect(response.statusCode).toBe(409);
    });
  });

  describe('GET /api/v1/invoices/:id', () => {
    let invoiceId: string;

    beforeAll(async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-GET-001',
          amount: '500',
          asset: 'USDC',
        },
      });

      invoiceId = response.json().id;
    });

    it('should get an invoice by ID', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/invoices/${invoiceId}`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toHaveProperty('id', invoiceId);
    });

    it('should fail without authentication', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/invoices/${invoiceId}`,
      });

      expect(response.statusCode).toBe(401);
    });

    it('should fail for non-existent invoice', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/invoices/non-existent-id',
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('GET /api/v1/invoices', () => {
    beforeAll(async () => {
      // Create multiple invoices
      for (let i = 0; i < 5; i++) {
        await app.inject({
          method: 'POST',
          url: '/api/v1/invoices',
          headers: {
            authorization: `Bearer ${token}`,
          },
          payload: {
            invoiceNumber: `INV-LIST-${i}`,
            amount: (100 + i * 50).toString(),
            asset: 'USDC',
          },
        });
      }
    });

    it('should list invoices', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(Array.isArray(response.json())).toBe(true);
      expect(response.json().length).toBeGreaterThanOrEqual(5);
    });

    it('should respect limit parameter', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/invoices?limit=3',
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().length).toBeLessThanOrEqual(3);
    });

    it('should filter by status', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/invoices?status=DRAFT',
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      response.json().forEach((invoice: any) => {
        expect(invoice.status).toBe('DRAFT');
      });
    });
  });

  describe('PATCH /api/v1/invoices/:id', () => {
    let invoiceId: string;

    beforeAll(async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-PATCH-001',
          amount: '500',
          asset: 'USDC',
        },
      });

      invoiceId = response.json().id;
    });

    it('should update a DRAFT invoice', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${invoiceId}`,
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          customerName: 'Updated Name',
          amount: '600',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().customerName).toBe('Updated Name');
      expect(response.json().amount).toBe('600');
    });

    it('should fail to update non-DRAFT invoice', async () => {
      // First send the invoice
      await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${invoiceId}/send`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      // Try to update
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${invoiceId}`,
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          customerName: 'Another Update',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /api/v1/invoices/:id/send', () => {
    let invoiceId: string;

    beforeAll(async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-SEND-001',
          amount: '500',
          asset: 'USDC',
        },
      });

      invoiceId = response.json().id;
    });

    it('should send a DRAFT invoice', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${invoiceId}/send`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().status).toBe('OPEN');
      expect(response.json()).toHaveProperty('paymentIntentId');
    });

    it('should fail to send non-DRAFT invoice', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${invoiceId}/send`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /api/v1/invoices/:id/cancel', () => {
    let draftInvoiceId: string;
    let openInvoiceId: string;

    beforeAll(async () => {
      const draftResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-CANCEL-DRAFT',
          amount: '500',
          asset: 'USDC',
        },
      });

      draftInvoiceId = draftResponse.json().id;

      const openResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${token}`,
        },
        payload: {
          invoiceNumber: 'INV-CANCEL-OPEN',
          amount: '500',
          asset: 'USDC',
        },
      });

      openInvoiceId = openResponse.json().id;

      await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${openInvoiceId}/send`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });
    });

    it('should cancel a DRAFT invoice', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${draftInvoiceId}/cancel`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().status).toBe('CANCELLED');
    });

    it('should cancel an OPEN invoice', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/invoices/${openInvoiceId}/cancel`,
        headers: {
          authorization: `Bearer ${token}`,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().status).toBe('CANCELLED');
    });
  });
});
