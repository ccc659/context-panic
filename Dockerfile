# Multi-stage production container for Google Cloud Run
FROM node:22-alpine AS builder
WORKDIR /app

ARG VITE_SITE_URL=https://contextpanic.com
ENV VITE_BUILD_TARGET=web
ENV VITE_SITE_URL=${VITE_SITE_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM nginx:1.27-alpine AS runtime
# Cloud Run injects PORT (default 8080); nginx official entrypoint runs envsubst on /etc/nginx/templates/*.template
ENV PORT=8080

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
