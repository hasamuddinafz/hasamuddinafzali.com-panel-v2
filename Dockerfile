# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# The addresses are built into the page.
ARG VITE_API_URL=https://api.hasamuddinafzali.com
ARG VITE_WEBSITE_URL=https://hasamuddinafzali.com
ENV VITE_API_URL=$VITE_API_URL VITE_WEBSITE_URL=$VITE_WEBSITE_URL
# Only the app is checked here. The test files are not part of the image.
RUN pnpm exec tsc -p tsconfig.app.json && pnpm exec vite build

FROM nginxinc/nginx-unprivileged:alpine AS runtime
ARG VITE_API_URL=https://api.hasamuddinafzali.com
# The content security policy allows calls to this address only.
ENV API_ORIGIN=$VITE_API_URL \
    NGINX_ENVSUBST_FILTER=API_ORIGIN
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
