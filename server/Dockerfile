FROM node:24.11.1-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24.11.1-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S omanbus && adduser -S -G omanbus omanbus
COPY --from=build --chown=omanbus:omanbus /app/package*.json ./
COPY --from=build --chown=omanbus:omanbus /app/node_modules ./node_modules
COPY --from=build --chown=omanbus:omanbus /app/dist ./dist
COPY --chown=omanbus:omanbus migrations ./migrations
USER omanbus
EXPOSE 3000
CMD ["node", "dist/server.js"]
