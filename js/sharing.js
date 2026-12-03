const $ = id => document.getElementById(id);
const viewer = !!$('expenses');
const key = 'amichas.links.v1';
const links = () => JSON.parse(localStorage.getItem(key) || '[]');
const status = msg => { if ($('status')) $('status').textContent = msg; };
let services;
async function connect() {
  if (!window.firebaseConfig?.projectId) throw Error('Falta conectar la app web en firebase-config.js.');
  const base = 'https://www.gstatic.com/firebasejs/11.10.0/firebase-';
  const [app, authSDK, dbSDK] = await Promise.all(['app','auth','firestore'].map(name => import(base + name + '.js')));
  const appInstance = app.initializeApp(window.firebaseConfig);
  return { ...authSDK, ...dbSDK, auth: authSDK.getAuth(appInstance), db: dbSDK.getFirestore(appInstance) };
}
export function backend() { return services ||= connect().catch(err => {services = null; throw err;}); }
function rowsFor(state, member) {
  return state.transactions.flatMap(tx => {
    if (tx.type !== 'expense' || tx.splitMode === 'personal') return [];
    const shares = Equilibra.Calc.computeExpenseShares(tx, state.members);
    if (!(shares[member] > 0 || tx.paidById === member)) return [];
    if (!Object.keys(shares).some(id => id !== member && shares[id] > 0) && tx.paidById === member) return [];
    return [{title: tx.title, date: tx.date, total: tx.amount, share: shares[member] / 100, paid: tx.paidById === member}];
  }).sort((a,b) => b.date.localeCompare(a.date));
}
function payload(link) {
  const state = Equilibra.Store.getState();
  return {owner:link.owner,email:link.email,currency:state.settings.currency,rows:rowsFor(state,link.member)};
}
const ref = (s,id) => s.doc(s.db,'amichasInvites',id);
const cache = new Map();
async function sync(s,link,create = false) {
  const data = payload(link), signature = JSON.stringify(data);
  if (cache.get(link.id) === signature) return;
  if (create) await s.setDoc(ref(s,link.id),data); else await s.updateDoc(ref(s,link.id),data);
  cache.set(link.id,signature);
}
function address(id) { const url = new URL('./compartido.html', location.href); url.hash = id; return url.href; }
async function ownerPanel() {
  Equilibra.UI.openModal(`<div class="modal-header"><h2 class="modal-title">Compartir gastos</h2><button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button></div><div class="modal-body"><button class="btn" data-action="copy-summary">Copiar resumen del mes</button><p id="status" role="status"></p><button id="login" class="btn btn-primary" hidden>Continuar con Google</button><form id="invite" hidden><label class="form-label" for="member">Integrante</label><select class="select" id="member"></select><label class="form-label" for="email">Correo de Google del integrante</label><input class="input" id="email" required type="email"><button class="btn btn-primary">Crear liga privada</button></form><div id="links"></div><button class="btn" id="logout" hidden>Cerrar sesión</button></div>`);
  try { const s = await backend(); await s.auth.authStateReady(); controls(s); } catch(e) {status(e.message);}
}
function controls(s) {
  const user = s.auth.currentUser;
  $('login').hidden = !!user; $('logout').hidden = !user;
  $('login').onclick = async () => { try {await s.signInWithPopup(s.auth,new s.GoogleAuthProvider()); if (!viewer) controls(s);} catch(e){status(e.message);} };
  $('logout').onclick = async () => {await s.signOut(s.auth); if (!viewer) ownerPanel();};
  if (viewer) return;
  status(user ? user.email : 'Inicia sesión para crear una liga privada.');
  if (!user) return;
  $('invite').hidden = false;
  $('member').replaceChildren(...Equilibra.Store.getState().members.map(m => new Option(m.name,m.id)));
  const refresh = () => {
    $('links').replaceChildren();
    for (const link of links().filter(l => l.owner === user.uid)) {
      const row = document.createElement('p'), input = document.createElement('input'), revoke = document.createElement('button');
      input.className='input'; input.readOnly=true; input.value=address(link.id); input.onclick=()=>input.select();
      revoke.className='btn'; revoke.textContent='Revocar acceso';
      revoke.onclick=async()=>{try {await s.deleteDoc(ref(s,link.id)); localStorage.setItem(key,JSON.stringify(links().filter(l=>l.id!==link.id))); refresh();} catch(e){status(e.message);}};
      row.append(link.email,input,revoke); $('links').append(row);
    }
  };
  refresh();
  $('invite').onsubmit=async event=>{
    event.preventDefault(); const button=event.target.querySelector('button'); button.disabled=true;
    try {
      const email=$('email').value.trim().toLowerCase(), member=$('member').value;
      const all=links(); let link=all.find(l=>l.owner===user.uid && l.email===email && l.member===member);
      if (!link) {link={id:s.doc(s.collection(s.db,'amichasInvites')).id,member,email,owner:user.uid}; all.push(link); localStorage.setItem(key,JSON.stringify(all));}
      await sync(s,link,true); refresh(); status('Liga lista. Copia la dirección y envíala al integrante.');
    } catch(e){status(e.message);} finally{button.disabled=false;}
  };
}
async function startViewer() {
  const s=await backend(); let stop;
  s.onAuthStateChanged(s.auth,user=>{
    stop?.(); $('expenses').replaceChildren(); controls(s);
    if (!user) {status('Entra con el correo de Google que recibió la invitación.'); return;}
    const id=location.hash.slice(1);
    if (!/^[a-zA-Z0-9]{20}$/.test(id)) {status('Liga inválida.');return;}
    status('Consultando gastos…');
    stop=s.onSnapshot(ref(s,id),snap=>{
      const data=snap.data(); $('expenses').replaceChildren();
      if (!data){status('Liga revocada.');return;}
      const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:data.currency});
      status(data.rows.length ? 'Tu parte de los gastos compartidos' : 'Todavía no hay gastos compartidos.');
      for(const tx of data.rows){const p=document.createElement('p'); p.textContent=tx.date+' · '+tx.title+' · Total '+money.format(tx.total)+' · Tu parte '+money.format(tx.share)+(tx.paid?' · Pagaste tú':''); $('expenses').append(p);}
    },()=>{$('expenses').replaceChildren();status('Acceso no disponible. Revisa tu cuenta o pide una liga vigente.');});
  });
}
if(viewer) startViewer().catch(e=>status(e.message));
else {
  window.openSharePanel=ownerPanel;
  let queue=Promise.resolve();
  const update=()=>{if(!links().length)return; queue=queue.then(async()=>{
    const s=await backend(); await s.auth.authStateReady();
    if (!window.Groups?.ownsPersonalData(s.auth.currentUser?.uid)) return;
    for(const link of links().filter(l=>l.owner===s.auth.currentUser?.uid)) await sync(s,link);
  }).catch(()=>Equilibra.UI.toast('Hay gastos pendientes de sincronizar. Vuelve a abrir la app con conexión.'));};
  Equilibra.Store.subscribe(update); update(); window.addEventListener('online',update);
}

