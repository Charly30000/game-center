// Añadir únicamente la configuración específica del juego. Las opciones
// comunes, como effects, ya las gestiona la carcasa.
export function createGameSettings(host,{action}){
  return {update(state){},dispose(){host.replaceChildren();}};
}
