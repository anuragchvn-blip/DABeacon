# Multi-stage build for minimal image size
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies
RUN npm ci

# Copy source
COPY src ./src
COPY scripts ./scripts

# Build TypeScript
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Copy package files and install production dependencies only
COPY package*.json ./
RUN npm ci --only=production

# Copy built application
COPY --from=builder /app/dist ./dist
COPY migrations ./migrations

# Create non-root user
RUN addgroup -g 1001 -S dabeacon && \
    adduser -S dabeacon -u 1001

USER dabeacon

EXPOSE 3000

CMD ["node", "dist/index.js"]
