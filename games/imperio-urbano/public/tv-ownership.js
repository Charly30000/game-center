import * as THREE from 'three';
import {TOKEN_COLORS} from './tokens.js';
import {DEVELOPMENT_Y} from './tv-space.js';

const rowWidth=512, rowHeight=112, columns=4, rows=Math.ceil(TOKEN_COLORS.length*2/columns);

export function ownershipPlaques(){
  const canvas=document.createElement('canvas');
  canvas.width=rowWidth*columns;
  canvas.height=rowHeight*rows;
  const ink=canvas.getContext('2d');
  const atlas=new THREE.CanvasTexture(canvas);
  atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.anisotropy=2;
  const material=new THREE.MeshBasicMaterial({map:atlas});
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
  mesh.visible=false;
  let previousPeople='',previousDeeds='';

  function print(players){
    ink.clearRect(0,0,canvas.width,canvas.height);
    for(const person of players){
      for(const mortgaged of [false,true]){
        const cell=person.token*2+Number(mortgaged);
        ink.save();
        ink.translate((cell%columns)*rowWidth,Math.floor(cell/columns)*rowHeight);
        ink.fillStyle='#142b2d';
        ink.fillRect(0,0,rowWidth,rowHeight);
        ink.fillStyle=TOKEN_COLORS[person.token];
        ink.fillRect(5,5,rowWidth-10,rowHeight-10);
        ink.fillStyle=mortgaged?'#473b30':'#0e363a';
        ink.fillRect(30,13,rowWidth-60,rowHeight-26);
        ink.fillStyle='#fff7de';
        ink.textBaseline='middle';
        ink.textAlign='center';
        const name=person.name;
        const reserve=mortgaged?68:0;
        let size=54,text=name;
        ink.font='700 '+size+'px system-ui, sans-serif';
        while(ink.measureText(name).width>418-reserve&&size>28){
          size-=2;
          ink.font='700 '+size+'px system-ui, sans-serif';
        }
        const shortened=Array.from(name);
        while(ink.measureText(text).width>418-reserve&&shortened.length>1){
          shortened.pop();
          text=shortened.join('')+'…';
        }
        ink.fillText(text,(rowWidth-reserve)/2,rowHeight/2+1);
        if(mortgaged){
          const x=rowWidth-68,centerY=rowHeight/2;
          ink.strokeStyle='#fff7de';
          ink.lineWidth=5;
          ink.beginPath();
          ink.arc(x,centerY-9,11,Math.PI,0);
          ink.lineTo(x+11,centerY+2);
          ink.moveTo(x-11,centerY-9);
          ink.lineTo(x-11,centerY+2);
          ink.stroke();
          ink.fillRect(x-16,centerY,32,23);
          ink.fillStyle='#473b30';
          ink.fillRect(x-2,centerY+7,4,9);
        }
        ink.restore();
      }
    }
    atlas.needsUpdate=true;
  }

  function update(lots,game){
    const people=JSON.stringify(game.players.map(({token,name})=>[token,name]));
    if(people!==previousPeople){print(game.players);previousPeople=people;}
    const owners=new Map(game.players.map(({id,token})=>[id,token]));
    const owned=lots.flatMap(lot=>{
      const deed=game.deeds[lot.id], token=owners.get(deed?.owner);
      return token===undefined?[]:[{lot,cell:token*2+Number(Boolean(deed.mortgaged))}];
    });
    const deeds=owned.map(({lot,cell})=>lot.id+'='+cell).join(',');
    if(deeds===previousDeeds)return;
    previousDeeds=deeds;
    const vertices=[],uv=[],indices=[];
    for(const {lot,cell} of owned){
      const [x,z]=lot.ownerPlate, [ax,az]=lot.along, [ix,iz]=lot.inward;
      const first=vertices.length/3;
      for(const [dx,depth] of [[-1.36,-.29],[1.36,-.29],[-1.36,.29],[1.36,.29]]){
        vertices.push(x+ax*dx+ix*depth,.094,z+az*dx+iz*depth);
      }
      const column=cell%columns,row=Math.floor(cell/columns);
      const left=(column+.004)/columns,right=(column+.996)/columns;
      const high=1-(row+.018)/rows, low=1-(row+.982)/rows;
      uv.push(left,low,right,low,left,high,right,high);
      indices.push(first,first+1,first+2,first+1,first+3,first+2);
    }
    mesh.geometry.dispose();
    mesh.geometry=new THREE.BufferGeometry();
    mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    mesh.geometry.setIndex(indices);
    mesh.visible=!!owned.length;
  }
  return {mesh,update};
}

export function mortgageSigns(model,lots){
  const mesh=new THREE.InstancedMesh(model.geometry,model.material,lots.length);
  mesh.name='mortgage-signs';
  mesh.count=0;
  mesh.visible=false;
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  const moving=model.clone();
  moving.name='mortgage-sign-motion';
  moving.visible=false;
  const placements=lots.map(lot=>{
    const position=new THREE.Vector3(lot.development[0],DEVELOPMENT_Y,lot.development[1]);
    const heading=-Math.atan2(lot.along[1],lot.along[0]);
    const matrix=new THREE.Matrix4().makeRotationY(heading).setPosition(position);
    return {id:lot.id,position,heading,matrix};
  });
  let visible=[];

  function update(deeds,locked){
    const next=placements.filter(({id})=>deeds[id]?.mortgaged&&!locked.has(id));
    if(next.length===visible.length&&next.every((site,index)=>site===visible[index]))return;
    visible=next;
    mesh.count=visible.length;
    mesh.visible=mesh.count>0;
    visible.forEach(({matrix},index)=>mesh.setMatrixAt(index,matrix));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  }
  function setPose(tile,pose){
    moving.visible=Boolean(pose);
    if(!pose)return;
    const {position,heading}=placements[tile];
    moving.position.set(position.x,position.y+pose.height,position.z);
    moving.rotation.set(0,heading+(pose.turn??0),pose.tilt);
    moving.scale.setScalar(pose.scale??1);
  }
  return {mesh,moving,update,setPose};
}
