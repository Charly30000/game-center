export class GameError extends Error {
  constructor(message,code='INVALID_ACTION'){super(message);this.code=code;}
}
export const requireThat=(condition,message,code)=>{if(!condition)throw new GameError(message,code);};
