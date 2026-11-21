import test from 'node:test';
import assert from 'node:assert/strict';
import {seatPositions} from '../public/table-layout.js';

test('cualquier jugador entre 2 y 10 se sitúa abajo y mantiene el orden horario de sus rivales',()=>{
  for(let count=2;count<=10;count++)for(let own=0;own<count;own++){
    const seats=seatPositions(count,own),mine=seats[own];assert.ok(Math.abs(mine.x-50)<1e-8);assert.ok(seats.every((seat,index)=>index===own||seat.y<mine.y-1));
    const angle=seat=>Math.atan2(seat.y-50,seat.x-50);let total=0;
    for(let index=0;index<count;index++){const delta=(angle(seats[(index+1)%count])-angle(seats[index])+Math.PI*2)%(Math.PI*2);assert.ok(delta>0);total+=delta;}
    assert.ok(Math.abs(total-Math.PI*2)<1e-8,'Una vuelta ordenada, sin invertir ni saltar asientos');
  }
});

test('la vista de TV mantiene su primer asiento arriba',()=>{
  const seats=seatPositions(10);assert.ok(Math.abs(seats[0].x-50)<1e-8);assert.ok(seats.every(seat=>seat.y>=seats[0].y));
});
