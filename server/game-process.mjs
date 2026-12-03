// Punto de entrada común para los juegos registrados.
export function listenGame(server) {
  if (process.send) {
    if (!process.connected) process.exit(0);
    process.once('disconnect', () => process.exit(0));
  }
  server.listen(process.send ? 0 : Number(process.env.PORT ?? 0), '127.0.0.1', () => {
    const { port } = server.address();
    if (process.send) process.send({ port });
    else console.log(`Juego disponible en 127.0.0.1:${port}`);
  });
}
