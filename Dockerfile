FROM node:24-alpine AS dependencies
WORKDIR /app
RUN npm install --global pnpm@11.25.0 && chown node:node /app
USER node
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM dependencies AS source
COPY --chown=node:node . .

FROM source AS development
EXPOSE 5173
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s CMD wget -q -O /dev/null http://127.0.0.1:5173/ || exit 1
CMD ["pnpm", "exec", "vite", "--mode", "dev", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]

FROM source AS build
ARG FRONTEND_ENV=production
ARG BACKEND_BASE_URL
ARG VITE_API_URL
ARG VITE_API_MODE
RUN pnpm run "build:${FRONTEND_ENV}" && mv dist/api-location.conf /tmp/api-location.conf

FROM nginxinc/nginx-unprivileged:1.28-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /tmp/api-location.conf /etc/nginx/api-location.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
USER 101
