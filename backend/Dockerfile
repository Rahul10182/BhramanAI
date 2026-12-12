# Build context: repository root (.)
FROM node:22-alpine AS builder
WORKDIR /app

# Build MCP servers
COPY mcp-servers ./mcp-servers
RUN for dir in /app/mcp-servers/*; do \
      if [ -f "$dir/package.json" ]; then \
        echo "Building MCP server: $dir"; \
        (cd "$dir" && npm ci && npm run build); \
        touch "$dir/.env"; \
      fi; \
    done

# Build backend
COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

# Production runtime
FROM node:22-alpine AS runner
WORKDIR /app/backend
ENV NODE_ENV=production

COPY --from=builder /app/mcp-servers /app/mcp-servers
COPY --from=builder /app/backend/package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/backend/dist ./dist

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup && chown -R appuser:appgroup /app
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "dist/server.js"]
