import * as THREE from 'three';

// Cada GLB incluye volumen, relieve de tinta y símbolos. Se apila su caja real,
// no una separación fija que pueda hacer atravesar una carta con la anterior.
export function createDiscardStack(models,cards){
  const stack=new THREE.Group();let top=0;
  models.forEach((model,index)=>{
    const card=model.scene.clone(true);
    card.rotation.y=((Number(cards[index].id.slice(1))*13%23)-11)*Math.PI/180;
    const bounds=new THREE.Box3().setFromObject(card);
    card.position.y+=top-bounds.min.y;
    top+=bounds.max.y-bounds.min.y+.012;
    stack.add(card);
  });
  stack.userData.height=top;return stack;
}
