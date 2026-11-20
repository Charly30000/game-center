// Operaciones explícitas de arranque/apagado, independientes de las partidas.
export async function retireGames({docker,owner,onRetired=()=>{}}) {
  const filters=encodeURIComponent(JSON.stringify({label:[`app.gamecenter.owner=${owner}`]}));
  const containers=await docker.request('GET',`/containers/json?all=true&filters=${filters}`);
  for(const container of containers){
    const labels=container.Labels||{},id=labels['app.gamecenter.game'];
    if(labels['app.gamecenter.owner']!==owner||!id)continue;
    if(container.State==='running')await docker.request('POST',`/containers/${container.Id}/stop?t=5`);
    await docker.request('DELETE',`/containers/${container.Id}`);
    onRetired(id);
  }
}

export async function recreateGames(manager,games,callbacks={}) {
  await retireGames({docker:manager.docker,owner:manager.owner,onRetired:callbacks.onRetired});
  for(const game of games){
    await manager.createContainer(game);
    callbacks.onCreated?.(game.id);
  }
}
