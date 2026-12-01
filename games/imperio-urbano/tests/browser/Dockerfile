FROM gamecenter-runtime:local AS runtime
FROM gamecenter-browser-tests:local
COPY --from=runtime /app/node_modules /node_modules
WORKDIR /workspace
CMD ["node", "games/imperio-urbano/tests/browser/match.mjs"]
