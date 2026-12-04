# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- LICENSE file (MIT)
- CODE_OF_CONDUCT.md
- CHANGELOG.md

### Changed
- Updated GitHub organization links in README
- Improved overall project performance

### Fixed
- Formatting in README for PayFlow description

## [0.1.0] - 2026-12-04

### Added
- Initial MVP release
- Merchant account system
- Payment intents API
- Payment links
- Stellar Testnet integration
- Webhooks support
- Invoice system
- QR codes
- TypeScript SDK
- Soroban smart contract for payment escrow
- PostgreSQL database with Drizzle ORM
- Fastify backend API
- Next.js frontend dashboard
- Authentication system with JWT
- API key management
- Rate limiting
- Input validation
- Transaction verification
- Webhook signature verification
- Idempotency support
- CI/CD pipeline with GitHub Actions
- Security scanning with Trivy
- Comprehensive documentation

### Security
- Password hashing with bcrypt
- API key hashing
- JWT-based authentication
- Webhook HMAC-SHA256 signature verification
- No secrets in logs
- HTTPS enforcement (production)

[Unreleased]: https://github.com/Finrail/PayFlow/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Finrail/PayFlow/releases/tag/v0.1.0
