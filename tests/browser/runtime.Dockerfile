ARG RUNTIME_IMAGE=gamecenter-runtime:local
FROM ${RUNTIME_IMAGE} AS runtime
FROM gamecenter-browser-tests:local
COPY --from=runtime /app /app
RUN ln -s /app/node_modules /node_modules
WORKDIR /app
CMD ["node", "tests/browser/game-center.mjs"]
