# Deployment Guide

This guide covers deploying PayFlow to production environments.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Deployment Options](#deployment-options)
  - [Docker Deployment](#docker-deployment)
  - [Kubernetes Deployment](#kubernetes-deployment)
  - [Manual Deployment](#manual-deployment)
- [Stellar Configuration](#stellar-configuration)
- [Security Considerations](#security-considerations)
- [Monitoring and Logging](#monitoring-and-logging)
- [Scaling](#scaling)

## Prerequisites

Before deploying PayFlow, ensure you have:

- Node.js 18+ installed
- PostgreSQL 15+ database
- Stellar wallet (for receiving payments)
- Domain name (for production)
- SSL certificate (for HTTPS)
- SMTP server (for email notifications, optional)

## Environment Variables

Create a `.env` file in the `apps/api` directory with the following variables:

```bash
# Server Configuration
NODE_ENV=production
PORT=3001
HOST=0.0.0.0

# Database
DATABASE_URL=postgresql://user:password@host:5432/payflow

# Authentication
JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters

# Stellar Network
STELLAR_NETWORK_PASSPHRASE=Public Global Stellar Network ; September 2015
STELLAR_RPC_URL=https://soroban.stellar.org
STELLAR_HORIZON_URL=https://horizon.stellar.org

# Webhook
WEBHOOK_SECRET=your-webhook-secret-for-signature-verification

# Email (optional, for invoice notifications)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASSWORD=your-smtp-password
SMTP_FROM=noreply@payflow.io

# Logging
LOG_LEVEL=info
```

### Generating Secrets

Generate secure secrets for production:

```bash
# JWT Secret (32+ characters)
openssl rand -base64 32

# Webhook Secret
openssl rand -hex 32
```

## Database Setup

### PostgreSQL Configuration

1. Create a dedicated database user:

```sql
CREATE USER payflow WITH PASSWORD 'secure-password';
CREATE DATABASE payflow OWNER payflow;
GRANT ALL PRIVILEGES ON DATABASE payflow TO payflow;
```

2. Run migrations:

```bash
pnpm db:generate
pnpm db:migrate
```

### Database Backup

Set up automated backups:

```bash
# Backup
pg_dump -U payflow payflow > backup_$(date +%Y%m%d).sql

# Restore
psql -U payflow payflow < backup_20261204.sql
```

### Connection Pooling

For production, consider using PgBouncer for connection pooling:

```dockerfile
# Example PgBouncer configuration
docker run -d \
  --name pgbouncer \
  -e DATABASES_HOST=postgres \
  -e DATABASES_PORT=5432 \
  -e DATABASES_USER=payflow \
  -e DATABASES_PASSWORD=secure-password \
  -e DATABASES_DBNAME=payflow \
  -p 6432:6432 \
  edb/pgbouncer
```

## Deployment Options

### Docker Deployment

#### Docker Compose (Simple)

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: payflow
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: payflow
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://payflow:${DB_PASSWORD}@postgres:5432/payflow
      - JWT_SECRET=${JWT_SECRET}
      - STELLAR_NETWORK_PASSPHRASE=${STELLAR_NETWORK_PASSPHRASE}
      - STELLAR_RPC_URL=${STELLAR_RPC_URL}
      - STELLAR_HORIZON_URL=${STELLAR_HORIZON_URL}
    depends_on:
      - postgres
    ports:
      - "3001:3001"
    restart: unless-stopped

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    environment:
      - NEXT_PUBLIC_API_URL=https://api.payflow.io
    ports:
      - "3000:3000"
    restart: unless-stopped

volumes:
  postgres_data:
```

Deploy:

```bash
docker-compose -f docker-compose.prod.yml up -d
```

#### Multi-stage Dockerfile

Create `apps/api/Dockerfile`:

```dockerfile
# Build stage
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json pnpm-lock.yaml ./
RUN npm install -g pnpm@8.15.0
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @payflow/api build

# Production stage
FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/packages ./packages
EXPOSE 3001
CMD ["node", "dist/index.js"]
```

### Kubernetes Deployment

#### Namespace and ConfigMap

```yaml
# namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: payflow
---
# configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: payflow-config
  namespace: payflow
data:
  NODE_ENV: "production"
  PORT: "3001"
  STELLAR_NETWORK_PASSPHRASE: "Public Global Stellar Network ; September 2015"
  STELLAR_RPC_URL: "https://soroban.stellar.org"
  STELLAR_HORIZON_URL: "https://horizon.stellar.org"
```

#### Secret

```yaml
# secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: payflow-secrets
  namespace: payflow
type: Opaque
stringData:
  DATABASE_URL: "postgresql://payflow:password@postgres:5432/payflow"
  JWT_SECRET: "your-jwt-secret"
  WEBHOOK_SECRET: "your-webhook-secret"
```

#### Deployment

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payflow-api
  namespace: payflow
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payflow-api
  template:
    metadata:
      labels:
        app: payflow-api
    spec:
      containers:
      - name: api
        image: your-registry/payflow-api:latest
        ports:
        - containerPort: 3001
        envFrom:
        - configMapRef:
            name: payflow-config
        - secretRef:
            name: payflow-secrets
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3001
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3001
          initialDelaySeconds: 5
          periodSeconds: 5
```

#### Service

```yaml
# service.yaml
apiVersion: v1
kind: Service
metadata:
  name: payflow-api
  namespace: payflow
spec:
  selector:
    app: payflow-api
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3001
  type: LoadBalancer
```

#### Ingress

```yaml
# ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: payflow-ingress
  namespace: payflow
  annotations:
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  tls:
  - hosts:
    - api.payflow.io
    secretName: payflow-tls
  rules:
  - host: api.payflow.io
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: payflow-api
            port:
              number: 80
```

Deploy to Kubernetes:

```bash
kubectl apply -f namespace.yaml
kubectl apply -f configmap.yaml
kubectl apply -f secret.yaml
kubectl apply -f deployment.yaml
kubectl apply -f service.yaml
kubectl apply -f ingress.yaml
```

### Manual Deployment

#### Using PM2

```bash
# Install PM2 globally
npm install -g pm2

# Build the application
pnpm build

# Start with PM2
pm2 start apps/api/dist/index.js --name payflow-api

# Configure PM2 for production
pm2 startup
pm2 save
```

#### Using Systemd

Create `/etc/systemd/system/payflow-api.service`:

```ini
[Unit]
Description=PayFlow API
After=network.target

[Service]
Type=simple
User=payflow
WorkingDirectory=/opt/payflow
Environment="NODE_ENV=production"
Environment="PORT=3001"
EnvironmentFile=/opt/payflow/.env
ExecStart=/usr/bin/node /opt/payflow/apps/api/dist/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl enable payflow-api
sudo systemctl start payflow-api
sudo systemctl status payflow-api
```

## Stellar Configuration

### Mainnet vs Testnet

For production, use Stellar mainnet:

```bash
# Mainnet Configuration
STELLAR_NETWORK_PASSPHRASE=Public Global Stellar Network ; September 2015
STELLAR_RPC_URL=https://soroban.stellar.org
STELLAR_HORIZON_URL=https://horizon.stellar.org
```

### Smart Contract Deployment

Deploy the Soroban contract to mainnet:

```bash
# Build contract
cd contracts/payment
cargo build --target wasm32-unknown-unknown --release

# Deploy to mainnet
soroban contract install \
  --wasm target/wasm32-unknown-unknown/release/payflow_contract.wasm \
  --source deployer \
  --network public \
  --rpc-url https://soroban.stellar.org \
  --network-passphrase "Public Global Stellar Network ; September 2015"

soroban contract deploy \
  --source-account DEPLOYER_PUBLIC_KEY \
  --rpc-url https://soroban.stellar.org \
  --network-passphrase "Public Global Stellar Network ; September 2015" \
  --wasm-hash WASM_HASH
```

Update the contract ID in your environment variables.

## Security Considerations

### SSL/TLS

Always use HTTPS in production:

```nginx
# Nginx configuration
server {
    listen 443 ssl http2;
    server_name api.payflow.io;

    ssl_certificate /etc/letsencrypt/live/api.payflow.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.payflow.io/privkey.pem;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

server {
    listen 80;
    server_name api.payflow.io;
    return 301 https://$server_name$request_uri;
}
```

### Firewall Rules

Configure firewall to only allow necessary traffic:

```bash
# Allow SSH
ufw allow 22/tcp

# Allow HTTP/HTTPS
ufw allow 80/tcp
ufw allow 443/tcp

# Allow PostgreSQL (only from application server)
ufw allow from 10.0.0.10 to any port 5432

# Enable firewall
ufw enable
```

### Secrets Management

Never commit secrets to Git. Use environment variables or a secrets manager:

- AWS Secrets Manager
- HashiCorp Vault
- Azure Key Vault
- Google Secret Manager

### Rate Limiting

Configure rate limiting in production:

```typescript
// apps/api/src/index.ts
await fastify.register(rateLimit, {
  max: 100, // 100 requests per window
  timeWindow: '1 minute',
  skipOnError: true,
});
```

## Monitoring and Logging

### Application Logging

Configure structured logging:

```typescript
// apps/api/src/index.ts
fastify.log.level = process.env.LOG_LEVEL || 'info';
```

### Health Checks

Add health check endpoint:

```typescript
// apps/api/src/routes/health.routes.ts
export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/health', async (request, reply) => {
    const db = getDatabase();
    try {
      await db.execute(sql`SELECT 1`);
      return reply.send({ status: 'healthy', database: 'connected' });
    } catch (error) {
      return reply.status(503).send({ status: 'unhealthy', database: 'disconnected' });
    }
  });
}
```

### Metrics

Add Prometheus metrics:

```bash
pnpm add fastify-metrics
```

```typescript
await fastify.register(metrics, { endpoint: '/metrics' });
```

### Log Aggregation

Use log aggregation services:

- ELK Stack (Elasticsearch, Logstash, Kibana)
- Datadog
- Splunk
- Loki

## Scaling

### Horizontal Scaling

Use a load balancer to distribute traffic:

```nginx
upstream payflow_api {
    server 10.0.0.1:3001;
    server 10.0.0.2:3001;
    server 10.0.0.3:3001;
}

server {
    listen 443 ssl;
    server_name api.payflow.io;

    location / {
        proxy_pass http://payflow_api;
    }
}
```

### Database Scaling

- Use read replicas for read-heavy workloads
- Implement connection pooling
- Consider database sharding for very large deployments

### Caching

Add Redis for caching:

```bash
pnpm add fastify-redis
```

```typescript
await fastify.register(redis, {
  host: process.env.REDIS_HOST,
  port: 6379,
});
```

## Troubleshooting

### Common Issues

**Database Connection Failed**
- Check DATABASE_URL is correct
- Verify PostgreSQL is running
- Check firewall rules

**Payment Verification Failing**
- Verify Stellar RPC URL is accessible
- Check smart contract is deployed
- Verify network passphrase matches

**High Memory Usage**
- Check for memory leaks
- Adjust Node.js memory limit: `NODE_OPTIONS=--max-old-space-size=4096`
- Review database connection pool size

### Health Check Script

Create a health check script:

```bash
#!/bin/bash
# health-check.sh

curl -f http://localhost:3001/health || exit 1
```

Run periodically:

```bash
*/5 * * * * /path/to/health-check.sh
```

## Support

For deployment issues:
- Email: support@payflow.io
- GitHub Issues: https://github.com/Finrail/PayFlow/issues
- Documentation: https://docs.payflow.io
