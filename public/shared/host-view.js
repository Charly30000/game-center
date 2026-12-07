import {activeGameDialog, controls} from './remote-navigation.js';

export function openGameDialog(dialog, host) {
  if (host) {
    dialog.dataset.hostDialog = '';
    dialog.show();
  } else dialog.showModal();
}

export function installHostViewControl(switchView) {
  const button = document.createElement('button');
  button.id = 'host-view';
  button.type = 'button';
  button.hidden = true;
  document.querySelector('#connection').before(button);

  let state, available = false, switching = false;
  function refresh() {
    button.hidden = !available;
    button.disabled = switching || !state?.online;
    const label = !state?.online ? 'Reconectando…' : state.role === 'tv' ? 'Ver jugador' : 'Ver TV';
    if (button.textContent !== label) button.textContent = label;
  }
  button.onclick = async () => {
    if (button.hidden || button.disabled) return;
    const focused = document.activeElement === button;
    switching = true;
    refresh();
    try { await switchView(state.role === 'tv' ? 'player' : 'tv'); }
    finally {
      switching = false;
      refresh();
      if (focused && !button.hidden && !button.disabled) button.focus({preventScroll:true});
    }
  };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || button.hidden || button.disabled) return;
    const dialog = activeGameDialog();
    if (!dialog) return;
    const items = controls(dialog), active = document.activeElement;
    const edge = event.shiftKey ? items[0] : items.at(-1);
    const target = active === button ? (event.shiftKey ? items.at(-1) : items[0]) : active === edge ? button : null;
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    target.focus({preventScroll:true});
  }, true);
  return (snapshot, active, online) => {
    available = active && Boolean(snapshot?.host);
    state = {role:snapshot?.role, online};
    refresh();
  };
}

export function createPlayerDeviceSelection({app, identify, token, inLobby, recover, onSelect, resumeDuringPlay = true}) {
  let host = false, selecting = false;
  return function bindPlayerDevices() {
    for (const button of app.querySelectorAll('[data-role="player"],[data-role="host"]')) {
      button.onclick = async () => {
        if (selecting) return;
        selecting = true;
        host = button.dataset.role === 'host';
        try {
          onSelect();
          const credential = token();
          if (credential && (resumeDuringPlay || host || inLobby())) {
            if (await identify({role:'player',host,token:credential})) return;
            if (token()) return;
          }
          if (inLobby()) await identify({role:'player',host});
          else recover();
        } finally { selecting = false; }
      };
    }
    for (const button of app.querySelectorAll('[data-claim]')) {
      button.onclick = () => identify({role:'player',host,claimPlayerId:button.dataset.claim});
    }
  };
}
