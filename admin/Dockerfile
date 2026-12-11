FROM node:24.11.1-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:24.11.1-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24.11.1-alpine AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
RUN addgroup -S rased && adduser -S -G rased rased
COPY --from=build --chown=rased:rased /app/public ./public
COPY --from=build --chown=rased:rased /app/.next/standalone ./
COPY --from=build --chown=rased:rased /app/.next/static ./.next/static
USER rased
EXPOSE 3000
CMD ["node", "server.js"]
