import assert from 'node:assert/strict';

export async function verifyActionCards(browser,base){
  const context=await browser.newContext({viewport:{width:1100,height:1500}}),page=await context.newPage();
  try{
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));await page.goto(base);
    const result=await page.evaluate(async base=>{
      document.head.innerHTML='<title>4 Colors · símbolos de acción</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#17182d;color:#fff9ee;font:16px sans-serif}h1{font-size:25px;margin:0 0 18px}section{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}figure{margin:0;text-align:center;background:#27243f;border-radius:16px;padding:8px}img{display:block;width:200px;height:300px;object-fit:contain;margin:auto}figcaption{padding:5px;font-size:13px}</style>';
      document.body.innerHTML='<h1>4 Colors · bloqueo y cambio de sentido · 2D / 3D</h1><section></section>';
      const cards=[];
      for(const mode of ['2d','3d'])for(const color of ['red','yellow','green','blue'])for(const value of ['skip','reverse']){
        const face=`${color}-${value}`,img=new Image(),loaded=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('No carga '+face));});
        img.src=new URL(`./assets/cards/${mode}/${face}.png`,base).href;await loaded;
        if(img.naturalWidth!==256||img.naturalHeight!==384)throw Error('Dimensiones incorrectas');
        const figure=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=`${face} · ${mode}`;figure.append(img,caption);document.querySelector('section').append(figure);cards.push({face,mode,img});
      }
      function mask(img,x,y,scale,flip=false){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');
        ctx.translate(32,32);if(flip)ctx.rotate(Math.PI);ctx.drawImage(img,x-64*scale,y-64*scale,128*scale,128*scale,-32,-32,64,64);
        const pixels=ctx.getImageData(0,0,64,64).data;
        return Array.from({length:4096},(_,i)=>{const dx=i%64-31.5,dy=Math.floor(i/64)-31.5;return dx*dx+dy*dy<=1024&&pixels[i*4]>210&&pixels[i*4+1]>210&&pixels[i*4+2]>210&&pixels[i*4+3]>200;});
      }
      const comparisons=[];
      for(const {face,mode,img}of cards){
        if(mode!=='2d')continue;
        const reference=mask(img,128,192,1),pixelsPerUnit=384/3.22;
        for(const [corner,x,y,flip]of [['upper',128-.64*pixelsPerUnit,192-1.17*pixelsPerUnit,false],['lower',128+.64*pixelsPerUnit,192+1.17*pixelsPerUnit,true]]){
          const copy=mask(img,x,y,.3,flip);let shared=0,total=0;
          for(let i=0;i<reference.length;i++){if(reference[i]&&copy[i])shared++;total+=Number(reference[i])+Number(copy[i]);}
          comparisons.push({face,corner,dice:2*shared/total});
        }
      }
      return {faces:8,renders:cards.length,comparisons};
    },base);
    for(const item of result.comparisons)assert.ok(item.dice>=.85,JSON.stringify({message:'La esquina del PNG no coincide con el símbolo central',...item}));
    await page.screenshot({path:'/artifacts/four-colors/action-cards.png',fullPage:true});return result;
  }finally{await context.close();}
}
