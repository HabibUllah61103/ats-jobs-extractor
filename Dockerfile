FROM apify/actor-node:22 AS builder
COPY package*.json tsconfig.json ./
RUN npm install --include=dev
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM apify/actor-node:22
COPY --from=builder /usr/src/app/package*.json ./
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/dist ./dist
CMD ["node", "dist/main.js"]
