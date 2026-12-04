# Suggested Good First Issues for PayFlow

This document contains suggested issues that would be good for contributors to work on. These are intended to be opened as GitHub issues with appropriate labels.

## 1. Add Pagination Metadata to List Endpoints

**Labels:** `good first issue`, `enhancement`, `API`

**Priority:** Medium

**Description:**
Currently, the list endpoints (`/payment-intents` and `/invoices`) return raw arrays without pagination metadata. This makes it difficult for clients to know if there are more results available or to implement proper pagination UI.

**Requirements:**
- Update list endpoints to return metadata including:
  - `total`: total number of records
  - `limit`: current page limit
  - `offset`: current offset
  - `hasMore`: boolean indicating if more records exist
- Update SDK to handle the new response format
- Maintain backward compatibility if possible, or document breaking changes

**Acceptance Criteria:**
- [ ] List endpoints return `{ data: [], metadata: { total, limit, offset, hasMore } }`
- [ ] SDK updated to handle new response format
- [ ] Tests updated for list endpoints
- [ ] API documentation updated

**Files Likely Affected:**
- `apps/api/src/routes/payment-intents.routes.ts`
- `apps/api/src/routes/invoices.routes.ts`
- `packages/sdk/src/index.ts`
- `packages/types/src/index.ts`

**Testing Requirements:**
- Add tests for pagination metadata
- Test edge cases (empty results, last page, etc.)

---

## 2. Add Payment Intent Cancellation Endpoint

**Labels:** `good first issue`, `enhancement`, `API`

**Priority:** Medium

**Description:**
Currently, payment intents can only expire or be confirmed. There's no way for merchants to explicitly cancel a payment intent before it's paid. This is useful when a merchant decides not to proceed with a transaction.

**Requirements:**
- Add `POST /payment-intents/:id/cancel` endpoint
- Only allow cancellation of payment intents in `CREATED` or `PENDING` status
- Update status to `CANCELLED`
- Optionally cancel associated invoice if exists

**Acceptance Criteria:**
- [ ] Cancellation endpoint implemented
- [ ] Status validation (only CREATED/PENDING can be cancelled)
- [ ] Authenticated endpoint (API key required)
- [ ] SDK method added
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/routes/payment-intents.routes.ts`
- `packages/sdk/src/index.ts`

**Testing Requirements:**
- Test cancellation of CREATED payment intent
- Test cancellation of PENDING payment intent
- Test that CONFIRMED payment intent cannot be cancelled
- Test authentication

---

## 3. Add Invoice Email Sending Feature

**Labels:** `good first issue`, `enhancement`, `feature`

**Priority:** High

**Description:**
Currently, when an invoice is "sent", it only creates a payment intent. The actual email notification to the customer is not implemented. Merchants need a way to send invoice emails to customers.

**Requirements:**
- Integrate an email service (e.g., SendGrid, AWS SES, or Resend)
- Add `POST /invoices/:id/send-email` endpoint
- Generate professional invoice email template
- Include payment link in email
- Track email delivery status

**Acceptance Criteria:**
- [ ] Email service integrated
- [ ] Send email endpoint implemented
- [ ] Email template created with invoice details
- [ ] Payment link included in email
- [ ] Email delivery status tracked
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/routes/invoices.routes.ts`
- `apps/api/src/services/` (new email service)
- `apps/api/.env.example` (add email config)

**Testing Requirements:**
- Test email sending
- Test email template rendering
- Test error handling for email failures

---

## 4. Add Webhook Retry Logic with Exponential Backoff

**Labels:** `good first issue`, `enhancement`, `reliability`

**Priority:** High

**Description:**
The webhook service currently has basic retry logic but lacks exponential backoff and proper jitter. This can lead to thundering herd problems and failed webhook deliveries.

**Requirements:**
- Implement exponential backoff with jitter
- Configure max retry attempts (e.g., 5)
- Add retry status tracking in database
- Add webhook delivery status endpoint for merchants

**Acceptance Criteria:**
- [ ] Exponential backoff implemented
- [ ] Jitter added to prevent thundering herd
- [ ] Max retry limit configured
- [ ] Retry attempts tracked in database
- [ ] Webhook delivery status endpoint added
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/services/webhook.service.ts`
- Database schema (add webhook delivery tracking table)

**Testing Requirements:**
- Test exponential backoff timing
- Test retry limit enforcement
- Test webhook failure scenarios

---

## 5. Add Payment Analytics Endpoint

**Labels:** `good first issue`, `enhancement`, `dashboard`

**Priority:** Medium

**Description:**
Merchants need analytics to understand their payment flow. Currently, there's no aggregated data endpoint for dashboards.

**Requirements:**
- Add `GET /analytics/payments` endpoint
- Return metrics including:
  - Total payments
  - Total volume
  - Success rate
  - Average payment amount
  - Payments by asset
  - Payments over time (daily/weekly/monthly)
- Support date range filtering
- Cache results for performance

**Acceptance Criteria:**
- [ ] Analytics endpoint implemented
- [ ] All required metrics calculated
- [ ] Date range filtering supported
- [ ] Results cached (e.g., 5 minutes)
- [ ] SDK method added
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/routes/` (new analytics routes)
- `packages/sdk/src/index.ts`
- Database (add analytics queries)

**Testing Requirements:**
- Test metric calculations
- Test date range filtering
- Test cache invalidation

---

## 6. Add Custom Expiration Time for Payment Intents

**Labels:** `good first issue`, `enhancement`, `API`

**Priority:** Low

**Description:**
Currently, payment intents have a fixed 30-minute expiration. Merchants may want to customize this for different use cases (e.g., 24 hours for invoices, 5 minutes for quick purchases).

**Requirements:**
- Add optional `expiresIn` parameter to payment intent creation
- Validate expiration time (min: 1 minute, max: 30 days)
- Default to 30 minutes if not provided
- Update SDK to support the new parameter

**Acceptance Criteria:**
- [ ] `expiresIn` parameter added to CreatePaymentIntentRequest
- [ ] Validation implemented (1 minute to 30 days)
- [ ] Default 30 minutes maintained
- [ ] SDK updated
- [ ] Tests added

**Files Likely Affected:**
- `packages/types/src/index.ts`
- `apps/api/src/routes/payment-intents.routes.ts`
- `packages/sdk/src/index.ts`

**Testing Requirements:**
- Test custom expiration times
- Test validation (min/max bounds)
- Test default behavior

---

## 7. Add Comprehensive Error Types in SDK

**Labels:** `good first issue`, `enhancement`, `SDK`

**Priority:** Medium

**Description:**
The SDK currently throws generic `Error` objects. This makes it difficult for developers to handle different error scenarios (e.g., authentication errors, validation errors, network errors).

**Requirements:**
- Create custom error classes:
  - `PayFlowAuthenticationError`
  - `PayFlowValidationError`
  - `PayFlowNetworkError`
  - `PayFlowNotFoundError`
  - `PayFlowRateLimitError`
- Update SDK to throw appropriate error types
- Include error codes and messages
- Add error type guards

**Acceptance Criteria:**
- [ ] Custom error classes created
- [ ] SDK throws appropriate error types
- [ ] Error codes and messages included
- [ ] Type guards added
- [ ] Tests added
- [ ] Documentation updated

**Files Likely Affected:**
- `packages/sdk/src/errors.ts` (new file)
- `packages/sdk/src/index.ts`

**Testing Requirements:**
- Test each error type is thrown correctly
- Test error type guards
- Test error messages

---

## 8. Add Rate Limit Headers to API Responses

**Labels:** `good first issue`, `enhancement`, `API`

**Priority:** Low

**Description:**
The API has rate limiting configured, but it doesn't return rate limit headers to clients. This makes it difficult for developers to implement proper rate limit handling in their applications.

**Requirements:**
- Add rate limit headers to all authenticated endpoints:
  - `X-RateLimit-Limit`: total limit
  - `X-RateLimit-Remaining`: remaining requests
  - `X-RateLimit-Reset`: Unix timestamp when limit resets
- Update SDK to expose rate limit info
- Document rate limits

**Acceptance Criteria:**
- [ ] Rate limit headers added to responses
- [ ] SDK exposes rate limit info
- [ ] Documentation updated
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/plugins/` (rate limit plugin)
- `packages/sdk/src/index.ts`

**Testing Requirements:**
- Test headers are present
- Test SDK parses headers correctly
- Test rate limit enforcement

---

## 9. Add Invoice Reminder Notifications

**Labels:** `good first issue`, `enhancement`, `feature`

**Priority:** Medium

**Description:**
Merchants want to automatically send reminder emails for unpaid invoices. Currently, this would need to be implemented manually by merchants.

**Requirements:**
- Add scheduled job to check for unpaid invoices
- Send reminder emails at configurable intervals (e.g., 3 days before due, on due date, 3 days after)
- Allow merchants to customize reminder schedule
- Track reminder history

**Acceptance Criteria:**
- [ ] Scheduled job implemented
- [ ] Reminder emails sent at configured intervals
- [ ] Merchant can customize schedule
- [ ] Reminder history tracked
- [ ] Tests added

**Files Likely Affected:**
- `apps/api/src/services/` (new reminder service)
- Database schema (add reminder tracking)
- Invoice update endpoint (add reminder settings)

**Testing Requirements:**
- Test reminder scheduling
- Test email sending
- Test customization

---

## 10. Add Support for QR Code Generation in SDK

**Labels:** `good first issue`, `enhancement`, `SDK`

**Priority:** Low

**Description:**
The frontend can generate QR codes for payment links, but the SDK doesn't have this functionality. Developers using the SDK may want to generate QR codes programmatically.

**Requirements:**
- Add QR code generation to SDK
- Support different formats (PNG, SVG)
- Support custom sizes
- Use a lightweight QR code library

**Acceptance Criteria:**
- [ ] QR code generation method added to SDK
- [ ] Supports PNG and SVG formats
- [ ] Supports custom sizes
- [ ] Tests added
- [ ] Documentation updated

**Files Likely Affected:**
- `packages/sdk/src/index.ts`
- `packages/sdk/package.json` (add QR code dependency)

**Testing Requirements:**
- Test QR code generation
- Test different formats
- Test custom sizes

---

## How to Use These Issues

1. Review each issue and select the ones most relevant to your project priorities
2. Create GitHub issues using the templates provided
3. Add appropriate labels (`good first issue`, `enhancement`, etc.)
4. Link them to the Drips Wave program once approved
5. Ensure issues have clear acceptance criteria and testing requirements

## Prioritization for Drips Wave

For maximum impact in Drips Wave, prioritize issues that:
1. Add clear, visible features (invoice email, analytics)
2. Improve reliability (webhook retries)
3. Enhance developer experience (error types, pagination)
4. Have clear acceptance criteria and are testable

Recommended order for Wave:
1. Invoice Email Sending (high value, clear scope)
2. Webhook Retry Logic (reliability, clear scope)
3. Payment Analytics (high value for merchants)
4. Payment Intent Cancellation (feature completeness)
5. Error Types in SDK (developer experience)
