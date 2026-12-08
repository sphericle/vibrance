# syntax=docker/dockerfile:1

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

# Install all dependencies (dev deps are needed for prisma + commandkit build)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openssl ca-certificates && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Generate the Prisma client and compile the bot.
# This stage is also used by the `migrate` service, since it has the prisma CLI.
FROM deps AS build
COPY . .
RUN pnpm run build

# Production dependencies only
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod

# Final runtime image
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
# The Prisma client is bundled into dist, so ./generated isn't needed here.
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
# Call commandkit directly so corepack doesn't try to download pnpm at startup.
CMD ["./node_modules/.bin/commandkit", "start"]
