# Build args available to all stages
ARG BUILD_NUMBER
ARG GIT_REF
ARG GIT_BRANCH

# Stage: base image
FROM ghcr.io/ministryofjustice/hmpps-node:24-alpine AS base

ARG BUILD_NUMBER
ARG GIT_REF
ARG GIT_BRANCH

ENV TZ=Europe/London
RUN ln -snf "/usr/share/zoneinfo/$TZ" /etc/localtime && echo "$TZ" > /etc/timezone

WORKDIR /app

# Cache breaking and ensure required build / git args defined
RUN test -n "$BUILD_NUMBER" || (echo "BUILD_NUMBER not set" && false)
RUN test -n "$GIT_REF" || (echo "GIT_REF not set" && false)
RUN test -n "$GIT_BRANCH" || (echo "GIT_BRANCH not set" && false)

# Define env variables for runtime health / info
ENV BUILD_NUMBER=${BUILD_NUMBER}
ENV GIT_REF=${GIT_REF}
ENV GIT_BRANCH=${GIT_BRANCH}

# Stage: build assets
FROM base as build

ARG BUILD_NUMBER
ARG GIT_REF
ARG GIT_BRANCH

RUN npm install -g npm@12
COPY package*.json .npmrc ./
RUN CYPRESS_INSTALL_BINARY=0 NPM_CONFIG_AUDIT=false NPM_CONFIG_FUND=false npm run setup

ENV NODE_ENV='production'

COPY . .

# SKIP_SENTRY_UPLOAD controls whether the Sentry sourcemap upload runs during the build.
# - false (default): normal CI/production build, including the Sentry upload.
# - true: local builds only. Skips the upload, e.g. when a VPN/proxy intercepts TLS and the
#   upload fails with "self-signed certificate in certificate chain".
# For local docker compose builds the value comes from the environment/.env file
# (SKIP_SENTRY_UPLOAD) via docker-compose.yml. CI does not set it, so the default applies.
ARG SKIP_SENTRY_UPLOAD=false
RUN --mount=type=secret,id=sentry,required=false \
    if [ "$SKIP_SENTRY_UPLOAD" = "true" ]; then \
      node esbuild/esbuild.config.js --build; \
    else \
      SENTRY_AUTH_TOKEN=$(cat /run/secrets/sentry) npm run build; \
    fi

RUN npm prune --no-audit --omit=dev

# Stage: copy production assets and dependencies
FROM ghcr.io/ministryofjustice/hmpps-node:24-alpine-runtime

ARG BUILD_NUMBER
ARG GIT_REF
ARG GIT_BRANCH

COPY --from=build --chown=appuser:appgroup /app/package.json /app/package-lock.json ./
COPY --from=build --chown=appuser:appgroup /app/whats-new ./whats-new

COPY --from=build --chown=appuser:appgroup /app/assets ./assets
COPY --from=build --chown=appuser:appgroup /app/dist ./dist
COPY --from=build --chown=appuser:appgroup \
    /app/node_modules ./node_modules

EXPOSE 3000 3001
ENV BUILD_NUMBER=${BUILD_NUMBER}
ENV GIT_REF=${GIT_REF}
ENV GIT_BRANCH=${GIT_BRANCH}
ENV NODE_ENV='production'
USER 2000

CMD [  "sh", "-c", "node $NODE_OPTIONS dist/server.js | ./node_modules/.bin/bunyan -o short" ]
