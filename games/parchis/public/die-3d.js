const orientations={1:[0,0],2:[Math.PI/2,0],3:[0,-Math.PI/2],4:[0,Math.PI/2],5:[-Math.PI/2,0],6:[0,Math.PI]};

export function createThemedDie(host){
  const button=host.closest('button'),models=new Map();
  let renderer,scene,tilt,model,camera,loader,pending,settings,frame,disposed=false,loadingTheme,contextLost=false;
  const clearFrame=()=>{if(frame)cancelAnimationFrame(frame);frame=null;};
  function fallback(){clearFrame();button.classList.remove('has-die-model');host.dataset.status='fallback';}
  async function initialise(){
    if(pending)return pending;
    pending=(async()=>{
      const [THREE,{GLTFLoader}]=await Promise.all([import('three'),import('three/addons/loaders/GLTFLoader.js')]);
      if(disposed)return;
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(96,96,false);
      renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
      host.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
      renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;fallback();});
      renderer.domElement.addEventListener('webglcontextrestored',()=>{contextLost=false;if(settings)update(settings);});
      scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,1,.1,30);camera.position.set(0,0,5.4);
      scene.add(new THREE.HemisphereLight(0xffffff,0x343850,2.5));
      const key=new THREE.DirectionalLight(0xfff0d0,3.5);key.position.set(3,5,6);scene.add(key);
      const rim=new THREE.DirectionalLight(0xa0c7ff,2);rim.position.set(-4,1,-2);scene.add(rim);
      tilt=new THREE.Group();tilt.rotation.set(.22,-.30,0);scene.add(tilt);loader=new GLTFLoader();
    })();
    return pending;
  }
  function render(){
    clearFrame();if(disposed||!settings?.enabled||!model||document.hidden)return;
    const die=settings.die,elapsed=die?Math.max(0,settings.now()-die.startedAt):Infinity;
    const progress=die?Math.min(1,elapsed/die.duration):1,ease=(1-progress)**3;
    const [x,y]=orientations[die?.value||1],spin=!settings.reduced&&die&&progress<1;
    model.rotation.set(x+(spin?Math.PI*2*(2+die.seed%2)*ease:0),y+(spin?Math.PI*2*(3+die.seed%3)*ease:0),spin?Math.PI*2*ease:0);
    renderer.render(scene,camera);if(spin)frame=requestAnimationFrame(render);
  }
  async function update(next){
    settings=next;
    if(!next.enabled){clearFrame();button.classList.remove('has-die-model');host.dataset.status='2d';return;}
    try{
      await initialise();if(disposed||!settings.enabled)return;if(contextLost){fallback();return;}
      const theme=settings.theme;
      if(host.dataset.theme!==theme){
        if(loadingTheme===theme)return;
        loadingTheme=theme;button.classList.remove('has-die-model');host.dataset.status='loading';
        if(!models.has(theme))models.set(theme,loader.loadAsync(new URL(`./assets/dice/${theme}.glb`,import.meta.url).href).then(gltf=>gltf.scene));
        const nextModel=await models.get(theme);
        if(loadingTheme===theme)loadingTheme=null;
        if(disposed||settings.theme!==theme||!settings.enabled)return;
        if(model)tilt.remove(model);model=nextModel;tilt.add(model);host.dataset.theme=theme;loadingTheme=null;
      }
      button.classList.add('has-die-model');host.dataset.status='ready';render();
    }catch{loadingTheme=null;fallback();}
  }
  const visibility=()=>document.hidden?clearFrame():render();document.addEventListener('visibilitychange',visibility);
  return {update,dispose(){disposed=true;clearFrame();document.removeEventListener('visibilitychange',visibility);for(const asset of models.values())asset.then(root=>root.traverse(obj=>{obj.geometry?.dispose();if(obj.material)for(const mat of [].concat(obj.material))mat.dispose();})).catch(()=>{});models.clear();renderer?.dispose();renderer?.forceContextLoss();host.replaceChildren();}};
}
