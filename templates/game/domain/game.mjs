import {GameError} from './errors.mjs';

// Punto de extensión del juego. El ciclo de sesiones permanece en GameHub.
export function createRules(){
  return {
    initialSettings:()=>({}),
    updateSettings(current,changes){
      if(Object.keys(changes).length)throw new GameError('Configuración desconocida.');
      return current;
    },
    start(){return {};},
    action(){throw new GameError('Acción desconocida.');},
  };
}
