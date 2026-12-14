# Stage 1: build the Angular app (production config, uses src/environments/environment.ts)
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# Stage 2: serve static files with nginx; /api is proxied to the backend container
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/khali-gadi-front/browser /usr/share/nginx/html
EXPOSE 80
