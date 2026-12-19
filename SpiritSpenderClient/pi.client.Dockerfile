# Build with --platform linux/arm64. The Angular build itself runs on the platform of the build machine.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /usr/src/app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:prod

FROM nginx:1.30-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /usr/src/app/dist/SpiritSpenderClient/browser /usr/share/nginx/html
