import {requireThat} from './errors.mjs';

export const validSeat=(seat,board)=>seat===null||Number.isInteger(seat)&&seat>=0&&seat<board;

// Resolve only the shared centre. Explicit reservations, including offline ones, stay intact.
export function resolveSeats(participants,reservations,board,randomIndex){
  const fixed=reservations.filter(p=>p.seat!==null);
  requireThat(fixed.every(p=>validSeat(p.seat,board))&&new Set(fixed.map(p=>p.seat)).size===fixed.length,'Hay casilleros inválidos o repetidos.');
  const available=Array.from({length:board},(_,i)=>i).filter(seat=>!fixed.some(p=>p.seat===seat));
  requireThat(available.length>=participants.filter(p=>p.seat===null).length,'No quedan casas libres.');
  return participants.map(p=>({...p,seat:p.seat===null?available.splice(randomIndex(available.length),1)[0]:p.seat}));
}
