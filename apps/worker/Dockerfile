FROM node:22-alpine AS builder
WORKDIR /app
COPY apps/worker/package.json apps/worker/tsconfig.json ./
COPY apps/api/prisma ./prisma
RUN npm install && npm install prisma@^5.22.0 --no-save && npx prisma generate
COPY apps/worker/src ./src
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
CMD ["node", "dist/index.js"]
