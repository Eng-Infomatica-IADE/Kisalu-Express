# 1) build
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration production

# 2) servir como SPA estática
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-headers.conf /etc/nginx/kisalu-headers.conf
COPY --from=build /app/dist/kisalu-admin/browser /usr/share/nginx/html
EXPOSE 80
