import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PayFlow } from '../index';

describe('PayFlow SDK', () => {
  let payflow: PayFlow;
  let mockFetch: any;

  beforeEach(() => {
    payflow = new PayFlow({
      apiKey: 'test-api-key',
      apiUrl: 'http://localhost:3001/api/v1',
    });

    mockFetch = vi.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with default API URL', () => {
      const client = new PayFlow({ apiKey: 'test-key' });
      expect(client).toBeDefined();
    });

    it('should initialize with custom API URL', () => {
      const client = new PayFlow({
        apiKey: 'test-key',
        apiUrl: 'https://api.example.com',
      });
      expect(client).toBeDefined();
    });

    it('should throw error with missing API key', () => {
      expect(() => {
        // @ts-ignore
        new PayFlow({});
      }).toThrow();
    });
  });

  describe('paymentIntents.create', () => {
    it('should create a payment intent', async () => {
      const mockResponse = {
        id: 'pi_test123',
        amount: '50',
        asset: 'USDC',
        status: 'CREATED',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.paymentIntents.create({
        amount: '50',
        asset: 'USDC',
        recipient: 'GTEST1234567890123456789012345678901234567890123456789012345678',
      });

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/payment-intents',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-api-key',
          }),
        })
      );
    });

    it('should handle errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'Invalid request' }),
      });

      await expect(
        payflow.paymentIntents.create({
          amount: '50',
          asset: 'USDC',
          recipient: 'GTEST1234567890123456789012345678901234567890123456789012345678',
        })
      ).rejects.toThrow();
    });
  });

  describe('paymentIntents.get', () => {
    it('should get a payment intent', async () => {
      const mockResponse = {
        id: 'pi_test123',
        amount: '50',
        asset: 'USDC',
        status: 'CREATED',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.paymentIntents.get('pi_test123');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/payment-intents/pi_test123',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });
  });

  describe('paymentIntents.list', () => {
    it('should list payment intents', async () => {
      const mockResponse = [
        { id: 'pi_test123', amount: '50', asset: 'USDC' },
        { id: 'pi_test456', amount: '100', asset: 'USDC' },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.paymentIntents.list();

      expect(result).toEqual(mockResponse);
    });

    it('should pass query parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      });

      await payflow.paymentIntents.list({ limit: 10, status: 'CONFIRMED' });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('limit=10'),
        expect.any(Object)
      );
    });
  });

  describe('invoices.create', () => {
    it('should create an invoice', async () => {
      const mockResponse = {
        id: 'inv_test123',
        invoiceNumber: 'INV-001',
        amount: '500',
        status: 'DRAFT',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.create({
        invoiceNumber: 'INV-001',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        description: 'Services',
        amount: '500',
        asset: 'USDC',
      });

      expect(result).toEqual(mockResponse);
    });
  });

  describe('invoices.send', () => {
    it('should send an invoice', async () => {
      const mockResponse = {
        id: 'inv_test123',
        status: 'OPEN',
        paymentIntentId: 'pi_test123',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.send('inv_test123');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/invoices/inv_test123/send',
        expect.objectContaining({
          method: 'POST',
        })
      );
    });
  });

  describe('invoices.get', () => {
    it('should get an invoice', async () => {
      const mockResponse = {
        id: 'inv_test123',
        invoiceNumber: 'INV-001',
        amount: '500',
        status: 'DRAFT',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.get('inv_test123');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/invoices/inv_test123',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });
  });

  describe('invoices.list', () => {
    it('should list invoices', async () => {
      const mockResponse = [
        { id: 'inv_test123', invoiceNumber: 'INV-001', amount: '500' },
        { id: 'inv_test456', invoiceNumber: 'INV-002', amount: '1000' },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.list();

      expect(result).toEqual(mockResponse);
    });

    it('should pass query parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      });

      await payflow.invoices.list({ limit: 10, status: 'PAID' });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('limit=10'),
        expect.any(Object)
      );
    });
  });

  describe('invoices.update', () => {
    it('should update an invoice', async () => {
      const mockResponse = {
        id: 'inv_test123',
        invoiceNumber: 'INV-001',
        customerName: 'Updated Name',
        amount: '600',
        status: 'DRAFT',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.update('inv_test123', {
        customerName: 'Updated Name',
        amount: '600',
      });

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/invoices/inv_test123',
        expect.objectContaining({
          method: 'PATCH',
        })
      );
    });
  });

  describe('invoices.cancel', () => {
    it('should cancel an invoice', async () => {
      const mockResponse = {
        id: 'inv_test123',
        status: 'CANCELLED',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await payflow.invoices.cancel('inv_test123');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/invoices/inv_test123/cancel',
        expect.objectContaining({
          method: 'POST',
        })
      );
    });
  });

  describe('verifyWebhookSignature', () => {
    it('should verify valid webhook signature', () => {
      const payload = {
        event: 'payment.confirmed',
        payment_id: 'pi_test123',
        amount: '50',
        asset: 'USDC',
        timestamp: '2026-09-01T10:00:00Z',
      };

      const secret = 'test-secret';
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(JSON.stringify(payload));
      const validSignature = `sha256=${hmac.digest('hex')}`;

      const result = payflow.verifyWebhookSignature(payload, validSignature, secret);

      expect(result).toBe(true);
    });

    it('should reject invalid webhook signature', () => {
      const payload = {
        event: 'payment.confirmed',
        payment_id: 'pi_test123',
        amount: '50',
        asset: 'USDC',
      };

      const secret = 'test-secret';

      const result = payflow.verifyWebhookSignature(payload, 'invalid-signature', secret);

      expect(result).toBe(false);
    });
  });

  describe('timeout configuration', () => {
    it('should use default timeout', async () => {
      const client = new PayFlow({
        apiKey: 'test-key',
        timeout: 1000,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await client.paymentIntents.get('pi_test123');

      expect(mockFetch).toHaveBeenCalled();
    });

    it('should handle timeout errors', async () => {
      const client = new PayFlow({
        apiKey: 'test-key',
        timeout: 1,
      });

      mockFetch.mockImplementationOnce(() =>
        new Promise((resolve) => setTimeout(resolve, 100))
      );

      await expect(client.paymentIntents.get('pi_test123')).rejects.toThrow();
    });
  });

  describe('idempotency key', () => {
    it('should use provided idempotency key', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'pi_test123' }),
      });

      await payflow.paymentIntents.create({
        amount: '50',
        asset: 'USDC',
        recipient: 'GTEST1234567890123456789012345678901234567890123456789012345678',
        idempotencyKey: 'custom-key-123',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Idempotency-Key': 'custom-key-123',
          }),
        })
      );
    });

    it('should generate idempotency key if not provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'pi_test123' }),
      });

      await payflow.paymentIntents.create({
        amount: '50',
        asset: 'USDC',
        recipient: 'GTEST1234567890123456789012345678901234567890123456789012345678',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Idempotency-Key': expect.any(String),
          }),
        })
      );
    });
  });
});
