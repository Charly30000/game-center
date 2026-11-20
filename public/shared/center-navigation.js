// La marca pertenece al centro; cada juego aporta su confirmación integrada.
export function installCenterNavigation({isPlaying,confirmLeave}) {
  const link=document.querySelector('a.brand');
  link?.addEventListener('click',event=>{
    if(!isPlaying())return;
    event.preventDefault();
    confirmLeave(()=>location.assign(link.href));
  });
}
