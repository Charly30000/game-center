// Proyectar el gesto hacia el tablero permite la misma interacción a su
// izquierda, derecha o debajo, sin depender de la orientación solicitada.
export function towardsBoard(drag,point,rack,board){
  const dx=board.left+board.width/2-rack.left-rack.width/2,dy=board.top+board.height/2-rack.top-rack.height/2;
  const horizontal=Math.abs(dx)>Math.abs(dy),sign=Math.sign(horizontal?dx:dy)||-1;
  const advance=(horizontal?point.x-drag.x:point.y-drag.y)*sign;
  const across=Math.abs(horizontal?point.y-drag.y:point.x-drag.x);
  const outside=horizontal?(sign<0?point.x<rack.left-12:point.x>rack.right+12):(sign<0?point.y<rack.top-12:point.y>rack.bottom+12);
  return drag.mode==='pending'?advance>10&&advance>across*.7:drag.mode==='reorder'&&outside;
}
