import {backend} from './sharing.js';

const store = Equilibra.Store;
const $ = id => document.getElementById(id);
const toast = message => Equilibra.UI.toast(message);
let sdk, account, groups = [], hidden = {}, stopGroups, stopExpenses;
let ready = false, backupReady = false, revision = 0, backupQueue = Promise.resolve(), timer;
const email = () => account.email.toLowerCase();
const groupRef = id => sdk.doc(sdk.db, 'expenseGroups', id);
const privateRef = uid => sdk.doc(sdk.db, 'personalAccounts', uid);
let groupError='';
function setStatus(message) {
  const status=$('backup-state');
  const denied=/permission/i.test(message);
  status.textContent=groupError || (denied?'Firestore denegó el acceso. Revisa las reglas publicadas de aMichas.':message);
  status.hidden=!groupError && !denied && !/pendiente|Modo local|conflicto|cambios locales/i.test(message);
}
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(label, action) {
  const node = el('button', label, 'btn btn-secondary btn-sm');
  node.type = 'button';
  node.onclick = async () => {
    node.disabled = true;
    try { await action(); } catch(error) { toast(error.message); }
    finally { node.disabled = false; }
  };
  return node;
}
function field(root, label, node) {
  const wrapper = el('label', label, 'form-group');
  wrapper.append(node); root.append(wrapper); return node;
}
function input(root, label, type = 'text') {
  const node = el('input', '', 'input'); node.type = type;
  return field(root, label, node);
}
async function login() {
  sdk ||= await backend();
  if (!sdk.auth.currentUser) await sdk.signInWithPopup(sdk.auth,new sdk.GoogleAuthProvider());
}
function requireAccount() {
  if (!account || !ready) throw Error('Inicia sesión con Google y espera a que carguen tus grupos.');
}
function inviteBox(root,g) {
  if (!g.inviteToken) {
    if(g.owner===account.uid)root.append(button('Activar invitación por liga',async()=>{
      await sdk.updateDoc(groupRef(g.id),{inviteToken:crypto.randomUUID()});
      detail(g.id);
    }));
    return;
  }
  if(g.kind==='single' && g.members.length>=2)return;
  const url=new URL('./index.html',location.href);
  url.hash='invitar='+g.id+'.'+g.inviteToken;
  root.append(button('Copiar liga',async()=>{await navigator.clipboard.writeText(url.href);toast('Liga copiada');}));
  const wa=el('a','WhatsApp','btn share-wa');
  wa.href='https://wa.me/?text='+encodeURIComponent('Te invito a compartir gastos en aMichas. Abre la liga y acepta la invitación: '+url.href);
  wa.target='_blank';wa.rel='noopener noreferrer';root.append(wa);
  if(['localhost','127.0.0.1'].includes(url.hostname)) root.append(el('small','Esta liga local funciona en esta PC. Para invitar a otro celular, abre la app publicada y comparte desde ahí.'));
}
function invitation() {
  const match=/^#invitar=([A-Za-z0-9]{20})\.([0-9a-f-]{36})$/.exec(location.hash);
  if(!match)return;
  const [,id,token]=match;
  const body=modal('Invitación a compartir gastos');
  body.append(el('p','Al aceptar entrarás al grupo y podrás consultar sus gastos.'));
  function clear(){const url=new URL(location.href);url.hash='';history.replaceState(null,'',url);}
  if(!account)body.append(button('Continuar con Google',login));
  else body.append(button('Aceptar invitación',async()=>{
    if(!groups.some(g=>g.id===id)){
      await sdk.updateDoc(groupRef(id),{members:sdk.arrayUnion(email()),joinProof:{uid:account.uid,token},activity:crypto.randomUUID()});
    }
    const snap=await sdk.getDocFromServer(groupRef(id));
    if(!groups.some(g=>g.id===id))groups.push({...snap.data(),id});
    clear();detail(id);
  }));
  body.append(button('Ahora no',()=>{clear();Equilibra.UI.closeModal();}));
}
function shortName(address) {
  const word = String(address || '').split('@')[0].split(/[._+\-\d\s]/)[0];
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : 'Integrante';
}
function myName() {
  if (!account) return 'Invitado';
  return store.getState().settings.profileName || account.displayName?.trim().split(/\s+/)[0] || shortName(account.email);
}
function memberName(g, address) {
  return address === email() ? myName() : g?.aliases?.[address] || shortName(address);
}
function spaceName(g) {
  const other = g.members.find(address => address !== email());
  return g.kind === 'single' && other ? memberName(g,other) : g.name;
}
const publishing = new Set();
async function publishNames() {
  if (!backupReady || !account) return;
  const address=email(), name=myName();
  for (const group of groups) {
    const key=group.id+address;
    if (group.aliases?.[address]===name || publishing.has(key)) continue;
    publishing.add(key);
    try { await sdk.updateDoc(groupRef(group.id),new sdk.FieldPath('aliases',address),name); }
    catch(error) { setStatus('Nombre compartido pendiente. '+error.message); }
    finally { publishing.delete(key); }
  }
}
function editProfile() {
  if(!account){renderProfile();document.querySelector('[data-profile]').click();return;}
  const body=modal('Editar perfil');
  const name=input(body,'Nombre visible'); name.value=myName(); name.maxLength=40;
  const photo=input(body,'Foto de perfil','file'); photo.accept='image/*';
  const preview=el('img','','profile-preview');preview.alt='Vista previa de tu foto';
  let selected=store.getState().settings.profilePhoto || '';
  function display(){preview.hidden=!(selected || account.photoURL);if(!preview.hidden)preview.src=selected || account.photoURL;}
  display();body.append(preview);
  const save=button('Guardar perfil',async()=>{
    const label=name.value.trim();if(!label || label.includes('@'))throw Error('Escribe un nombre de hasta 40 caracteres.');
    store.updateSettings({profileName:label,profilePhoto:selected});renderProfile();await publishNames();Equilibra.UI.closeModal();toast('Perfil guardado');
  });
  let generation=0;
  photo.onchange=async()=>{
    const current=++generation, file=photo.files[0];if(!file)return;
    save.disabled=true;
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();image.src=url;await image.decode();
      const side=Math.min(image.naturalWidth,image.naturalHeight);
      const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
      canvas.getContext('2d').drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,160,160);
      if(current===generation){selected=canvas.toDataURL('image/jpeg',0.82);display();}
    }catch{toast('Selecciona una imagen compatible.');}
    finally{URL.revokeObjectURL(url);if(current===generation)save.disabled=false;}
  };
  body.append(save);
}
function renderProfile() {
  for(const node of document.querySelectorAll('[data-profile]')){
    node.replaceChildren();
    const name=myName();
    const avatar=el('span','','profile-avatar');
    avatar.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>';
    const photo=account && (store.getState().settings.profilePhoto || account.photoURL);
    if(photo){
      const img=el('img');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=photo;avatar.append(img);
    }
    const labels=el('span','','profile-labels');labels.append(el('strong',name),el('small',account?'Mi perfil':'Iniciar sesión'));
    node.append(avatar,labels);node.setAttribute('aria-label',name+' · '+(account?'Mi perfil':'Iniciar sesión'));
    node.onclick=()=>{const body=modal('Mi perfil');body.append(el('strong',name),el('p',account?'Cuenta de Google':'Guarda un respaldo de tus gastos y comparte un grupo con Google.'),button(account?'Cerrar sesión':'Continuar con Google',async()=>{
      if(account){clearTimeout(timer);await syncBackup(store.getState());await sdk.signOut(sdk.auth);}else await login();
      if(!location.hash.startsWith('#invitar='))Equilibra.UI.closeModal();
    }));};
  }
}
async function syncBackup(state) {
  if (!backupReady || !account) return;
  const uid = account.uid, serialized = JSON.stringify(state);
  if (new Blob([serialized]).size > 950000) {setStatus('Respaldo pendiente: el tamaño supera el límite. Exporta tus datos en Ajustes.');return;}
  backupQueue = backupQueue.catch(()=>{}).then(async()=>{
    if (!backupReady || account?.uid !== uid) return;
    const ref = privateRef(uid);
    const next = await sdk.runTransaction(sdk.db,async tx=>{
      const snap = await tx.get(ref);
      if ((snap.data()?.revision || 0) !== revision) throw Error('Tu respaldo cambió en otro dispositivo. Recarga antes de continuar.');
      tx.set(ref,{serialized,revision:revision+1},{merge:true}); return revision+1;
    });
    if(account?.uid===uid) {revision=next;
      if(JSON.stringify(store.getState())===serialized) localStorage.removeItem('amichas.pending.'+uid);
      else localStorage.setItem('amichas.pending.'+uid,String(next));
      setStatus('Respaldo actualizado');}
  }).catch(e=>setStatus('Respaldo pendiente. '+e.message));
  return backupQueue;
}
store.subscribe(state=>{
  if (!backupReady) return;
  localStorage.setItem('amichas.pending.'+account.uid,String(revision));
  clearTimeout(timer); setStatus('Guardando respaldo…');
  timer=setTimeout(()=>syncBackup(state),250);
});
function showGroups() {
  return groups.filter(g=>hidden[g.id] !== g.activity);
}
// These subscriptions belong to the session, so closing a dialog cannot clear the ledger.
const ledgers=new Map();
function syncLedgers(){
  const visible=showGroups(), ids=new Set(visible.map(g=>g.id));
  for(const [id,entry] of ledgers) if(!ids.has(id)){entry.stop();ledgers.delete(id);}
  for(const g of visible){
    if(ledgers.has(g.id))continue;
    const entry={rows:[],stop:()=>{}};
    ledgers.set(g.id,entry);
    entry.stop=sdk.onSnapshot(sdk.collection(groupRef(g.id),'expenses'),snap=>{
      if(ledgers.get(g.id)!==entry)return;
      entry.loaded=true;entry.rows=snap.docs.map(d=>({...d.data(),id:d.id}));
      document.dispatchEvent(new Event('shared-ledger-change'));
    },err=>{entry.error=err.message;setStatus('Sincronización pendiente: '+err.message);document.dispatchEvent(new Event('shared-ledger-change'));});
  }
  document.dispatchEvent(new Event('shared-ledger-change'));
}
function allocation(tx, group) {
  const members = tx.openSplit && !tx.settled ? group.members : tx.participants;
  const weights = tx.weights || members.map(() => 1);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const parts = weights.map(weight => Math.floor(tx.cents * weight / total));
  const order = weights.map((weight, index) => ({index, remainder: tx.cents * weight % total}))
    .sort((a,b) => b.remainder - a.remainder || a.index - b.index);
  const missing = tx.cents - parts.reduce((sum,value) => sum+value,0);
  for(const item of order.slice(0,missing)) parts[item.index]++;
  const index=members.indexOf(email());
  return {count:Math.min(weights.length,members.length),share:parts[index] || 0,percent:weights[index] == null ? 0 : weights[index]*100/total};
}
function monthlyGroups(ym) {
  return showGroups().filter(g=>g.kind==='group').map(g=>{
    const entry=ledgers.get(g.id);
    const summary={id:g.id,name:g.name,currency:g.currency,loaded:!!entry?.loaded,error:entry?.error,
      total:0,share:0,monthTotal:0,monthShare:0,count:0,monthCount:0};
    for(const tx of entry?.rows || []){
      const {share}=allocation(tx,g);
      summary.total+=tx.cents;summary.share+=share;summary.count++;
      if(tx.date.slice(0,7)===ym){
        summary.monthTotal+=tx.cents;summary.monthShare+=share;summary.monthCount++;
      }
    }
    return summary;
  });
}
function splitEditor(root, labels) {
  const mode=el('select','','select');mode.add(new Option('Partes iguales','equal'));mode.add(new Option('Por porcentaje','custom'));
  field(root,'División del gasto',mode);
  const controls=el('div','','split-weights'),status=el('small');
  status.setAttribute('aria-live','polite');root.append(controls,status);
  const inputs=[],sliders=[];
  function values(){return inputs.map(input=>input.value===''?NaN:Number(input.value));}
  function validate(){
    const numbers=values(), sum=numbers.reduce((a,b)=>a+b,0);
    const valid=numbers.every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&sum===100;
    status.classList.toggle('invalid-split',!valid);
    status.textContent=valid?'Total: 100%':Number.isFinite(sum)?'Total: '+sum+'%. '+(sum<100?'Falta '+(100-sum):'Sobran '+(sum-100))+'%.':'Completa todos los porcentajes.';
    inputs[0].setCustomValidity(mode.value==='custom'&&!valid?'El reparto debe sumar 100%.':'');
    return valid;
  }
  labels.forEach((label,i)=>{
    const row=el('div','','weight-row'),number=el('input','','input'),slider=el('input');
    controls.append(row);number.type='number';slider.type='range';
    for(const node of [number,slider]){node.min='0';node.max='100';node.step='1';node.value=String(Math.floor(100/labels.length)+(i<100%labels.length?1:0));}
    field(row,label+' (%)',number);slider.setAttribute('aria-label','Porcentaje de '+label);row.append(slider);
    inputs.push(number);sliders.push(slider);
    function change(value){
      number.value=value;slider.value=value;
      if(labels.length===2 && value!=='' && Number(value)>=0 && Number(value)<=100){inputs[1-i].value=sliders[1-i].value=100-Number(value);}
      validate();
    }
    number.oninput=()=>change(number.value);slider.oninput=()=>change(slider.value);
  });
  function refresh(){controls.hidden=status.hidden=mode.value==='equal';inputs.forEach(n=>n.disabled=controls.hidden);validate();}
  mode.onchange=refresh;refresh();
  return ()=>{if(mode.value==='equal')return null;if(!validate())throw Error('El reparto debe sumar 100%.');return values();};
}
function withSharedExpenses(state){
  if(!account)return state;
  const rows=[];
  for(const g of showGroups()){
    if(g.currency!==state.settings.currency)continue;
    for(const tx of ledgers.get(g.id)?.rows || []){
      const people=tx.openSplit && !tx.settled ? g.members : tx.participants;
      const index=people.indexOf(email());
      if(index<0)continue;
      const cents=allocation(tx,g).share;
      const self=state.members[0].id;
      rows.push({id:g.id+'/'+tx.id,groupId:g.id,type:'expense',date:tx.date,title:tx.title,
        amount:cents/100,paidById:self,splitMode:'equal',participants:[self],splitValues:{},
        notes:spaceName(g),groupTotal:tx.cents/100,groupPayer:memberName(g,tx.payer)});
    }
  }
  return {...state,transactions:[...state.transactions,...rows]};
}
function onListChanged() {
  syncLedgers();
  document.dispatchEvent(new Event('amichas-groups'));
  const panelBody=$('group-list');
  if (panelBody && $('app-modal').classList.contains('is-open')) listGroups(panelBody);
}
async function session(user) {
  clearTimeout(timer); stopGroups?.(); stopExpenses?.(); ready=false; backupReady=false; groups=[]; hidden={};
  const guest = !account && user ? structuredClone(store.getState()) : null;
  account=user;groupError="";
  store.switchAccount(user?.uid);
  renderProfile();setStatus('');onListChanged();invitation();
  if (!user) return;
  const uid=user.uid;
  stopGroups=sdk.onSnapshot(sdk.query(sdk.collection(sdk.db,'expenseGroups'),sdk.where('members','array-contains',email())),snap=>{
    if(account?.uid!==uid)return;
    groups=snap.docs.map(d=>({...d.data(),id:d.id})); ready=true; onListChanged();if(!snap.metadata.hasPendingWrites)publishNames();
    const showing=$('group-body')?.dataset.group; if(showing && $('app-modal').classList.contains('is-open')) detail(showing);
    const url=new URL(location.href), id=url.searchParams.get('grupo');
    if(id && !snap.metadata.fromCache) {
      url.searchParams.delete('grupo'); history.replaceState(null,'',url);
      if(groups.some(g=>g.id===id)) detail(id);else toast('Esta cuenta no tiene invitación al grupo.');
    }
  },e=>{groupError=e.code==='permission-denied'?'Firestore denegó el acceso a grupos. Publica las reglas actualizadas de aMichas.':e.message;setStatus(groupError);});
  const snap=await sdk.getDocFromServer(privateRef(uid));
  if(account?.uid!==uid)return;
  const saved=snap.data(); revision=saved?.revision || 0; hidden=saved?.hidden || {};
  const pending=localStorage.getItem('amichas.pending.'+uid);
  if(pending!==null && Number(pending)!==revision) {
    setStatus('Hay cambios locales y remotos. Exporta tus datos en Ajustes antes de reconciliar las versiones.');return;
  }
  if(saved?.serialized && pending===null) store.importFullState(JSON.parse(saved.serialized));
  else if(!saved?.serialized && pending===null && guest && (guest.transactions.length || guest.recurring.length) && confirm('¿Guardar en esta cuenta los datos locales de invitado?')) store.importFullState(guest);
  backupReady=true;renderProfile();onListChanged();publishNames();
  if(!saved?.serialized || pending!==null) await syncBackup(store.getState()); else setStatus('Respaldo cargado');
}
function modal(title) {
  stopExpenses?.();
  Equilibra.UI.openModal('<div class="modal-header"><h2 class="modal-title" id="group-heading"></h2><button class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button></div><div class="modal-body" id="group-body"></div>');
  $('group-heading').textContent=title; return $('group-body');
}
function listGroups(root) {
  root.replaceChildren();
  for(const g of showGroups()) root.append(button(spaceName(g),()=>detail(g.id)));
  if(!root.childElementCount) root.append(el('p',account?'Todavía no tienes grupos o gastos compartidos activos.':'Inicia sesión para crear o abrir grupos.'));
}
function draftGroup(name, kind) {
  if(!name.trim()) throw Error('Escribe un nombre para el grupo.');
  return {name:name.trim(),aliases:{[email()]:myName()},members:[email()],inviteToken:crypto.randomUUID(),owner:account.uid,kind,currency:store.getState().settings.currency,activity:crypto.randomUUID()};
}
function panel() {
  const body=modal('Grupos y gastos compartidos');
  if(!account) body.append(button('Continuar con Google',async()=>{await login();panel();}));
  const list=el('div');list.id='group-list';body.append(list);listGroups(list);
  if(account) {
    for(const kind of ['single','group']){
      const name=input(body,kind==='single'?'Nombre de la persona':'Nombre del grupo');
      body.append(button(kind==='single'?'Agregar persona':'Crear grupo',async()=>{
        requireAccount();const ref=sdk.doc(sdk.collection(sdk.db,'expenseGroups'));
        const data=draftGroup(name.value,kind);await sdk.setDoc(ref,data);
        if(!groups.some(g=>g.id===ref.id))groups.push({...data,id:ref.id});
        detail(ref.id);
      }));
    }
  }
  const summary=el('button','Copiar resumen del mes','btn btn-secondary btn-sm'); summary.dataset.action='copy-summary'; body.append(summary);
  if(localStorage.getItem('amichas.links.v1')) body.append(button('Administrar ligas anteriores',()=>window.openSharePanel()));
}
function detail(id) {
  const g=groups.find(g=>g.id===id);
  if(!g){panel();return;}
  const body=modal(spaceName(g));body.classList.add('shared-space');body.dataset.group=id;
  const people=el('div','','space-members');
  for(const address of g.members)people.append(el('span',memberName(g,address),'member-chip'));
  body.append(people);
  if(g.owner===account.uid && !(g.kind==='single' && g.members.length===2)){
    const options=el('div','','invite-actions');inviteBox(options,g);body.append(options);
  }
  body.append(button(g.kind==='group'?'Agregar gasto al grupo':'Agregar gasto con esta persona',()=>{
    Equilibra.UI.openTransactionModal({defaultDate:Equilibra.newMovementDate()});const select=$('expense-dest');const scope=$('expense-scope');scope.value=g.kind==='single'?'person':'group';scope.dispatchEvent(new Event('change'));select.value=id;select.dispatchEvent(new Event('change'));
  }));
  const ledger=el('section');body.append(ledger);
  syncLedgers();
  function renderHistory(){
    ledger.replaceChildren();
    const entry=ledgers.get(id);
    if(entry?.error){ledger.append(el('p','No se pudo actualizar el historial.'));return;}
    if(!entry?.loaded){ledger.append(el('p','Cargando gastos…'));return;}
    ledger.append(el('h3','Historial completo · '+entry.rows.length));
    if(!entry.rows.length)ledger.append(el('p','Todavía no hay gastos.'));
    for(const x of [...entry.rows].sort((a,b)=>b.date.localeCompare(a.date))) {
      const box=el('article','','card');
      const money=c=>new Intl.NumberFormat('es-MX',{style:'currency',currency:g.currency}).format(c/100);
      box.classList.add('expense-tile');
      const participants=x.openSplit && !x.settled ? g.members : x.participants;
      const {count:n,share,percent}=allocation(x,g);
      box.append(el('strong',x.title),el('p',x.date+' · '+money(x.cents)+' · Pagó '+memberName(g,x.payer)),el('p',n===1 && x.openSplit && !x.settled ? 'División pendiente de aceptación' : 'Tu parte ('+Number(percent.toFixed(2))+'%): '+money(share)+' · '+(x.settled?'Liquidado':'Pendiente')));
      const receipt = localStorage.getItem('amichas.receipt.'+account.uid+'.'+x.id);
      if(receipt?.startsWith('data:image/jpeg;base64,')) box.append(button('Ver comprobante',()=>{
        const img=el('img');img.src=receipt;img.alt='Comprobante del gasto';img.style.maxWidth='100%';box.append(img);
      }));
      if(!x.settled && n>1 && x.payer===email())box.append(button('Marcar como liquidado',async()=>{
        if(!confirm('¿Confirmas que recibiste todos los pagos de este gasto?'))return;
        const batch=sdk.writeBatch(sdk.db);batch.update(sdk.doc(groupRef(id),'expenses',x.id),x.openSplit ? {settled:true,participants:g.members} : {settled:true});batch.update(groupRef(id),{activity:crypto.randomUUID()});await batch.commit();
      }));
      ledger.append(box);
    }
  }
  renderHistory();
  document.addEventListener('shared-ledger-change',renderHistory);
  stopExpenses=()=>document.removeEventListener('shared-ledger-change',renderHistory);
}
function form(formNode, existing) {
  if(existing)return;
  const root=$('group-destination'), mode=el('select','','select');mode.id='expense-dest';
  const scope=el('select','','select');scope.id='expense-scope';
  for(const [label,value] of [['Personal',''],['Con una persona','person'],['En grupo','group']])scope.add(new Option(label,value));
  field(root,'Compartir este gasto',scope);
  field(root,'',mode);
  const targetLabel=el('span');mode.parentNode.prepend(targetLabel);
  const extras=el('div');root.append(extras);
  let kind='expense',name,payer,readWeights,groupDraftId,expenseId;
  const relatives=new Map();
  function options(){
    const prev=mode.value;mode.replaceChildren();relatives.clear();
    mode.parentNode.hidden=!scope.value;targetLabel.textContent=scope.value==='person'?'Persona':'Grupo';
    if(!scope.value){mode.add(new Option('Personal',''));return;}
    const direct=scope.value==='person', spaces=groups.filter(g=>g.kind===(direct?'single':'group'));
    for(const g of spaces)mode.add(new Option(spaceName(g),g.id));
    if(direct){
      const known=new Set(spaces.flatMap(g=>g.members));
      for(const g of groups.filter(g=>g.kind==='group'))for(const address of g.members){
        if(address===email()||known.has(address))continue;
        known.add(address);const key='member:'+address;relatives.set(key,{address,g});
        mode.add(new Option(memberName(g,address)+' · '+g.name,key));
      }
    }
    mode.add(new Option(direct?'Invitar a otra persona':'Crear grupo',direct?'person':'new'));
    if([...mode.options].some(o=>o.value===prev))mode.value=prev;
  }
  scope.onchange=()=>{options();render();};
  function render() {
    const value=mode.value; extras.replaceChildren(); name=payer=null;
    root.hidden=kind!=='expense';
    if(kind==='expense') {
      $('tx-split-panel').style.display=value?'none':'';
      $('tx-paidby').closest('.form-group').hidden=!!value;
    } else $('tx-paidby').closest('.form-group').hidden=false;
    if(kind!=='expense' || !value)return;
    if(!account) {extras.append(button('Iniciar sesión con Google',async()=>{await login();render();}));return;}
    if(value==='new'||value==='person')name=input(extras,value==='new'?'Nombre del grupo':'Nombre de la persona');
    const g=groups.find(g=>g.id===value);
    payer=el('select','','select');field(extras,'Pagado por',payer);
    function payers(){
      const previous=payer.value;let members=g?.members || [email()];
      payer.replaceChildren(...members.map(m=>new Option(memberName(g,m),m)));if(members.includes(previous))payer.value=previous;
    }
    const relative=relatives.get(value);
    payers();if(relative)payer.add(new Option(memberName(relative.g,relative.address),relative.address));
    const labels=(g?.members || [email()]).map(m=>memberName(g,m));if(labels.length===1)labels.push(relative?memberName(relative.g,relative.address):'Primera persona invitada');
    readWeights=splitEditor(extras,labels);
    if(labels.length===2 && !relative && (!g || g.members.length===1))extras.append(el('small','El porcentaje reservado se asignará a quien acepte primero.'));
  }
  options();mode.onchange=render;
  const refresh=()=>{if(!formNode.isConnected){document.removeEventListener('amichas-groups',refresh);return;}options();if(!payer)render();};
  document.addEventListener('amichas-groups',refresh);
  return {set type(v){kind=v;queueMicrotask(render);},active:()=>!!mode.value,
    async save(x){
      requireAccount(); const value=mode.value;const relative=relatives.get(value);const create=value==='person'||value==='new'||!!relative;
      let g=groups.find(g=>g.id===value);
      if(create){
        g=relative?draftGroup(memberName(relative.g,relative.address),'single'):draftGroup(name.value,value==='person'?'single':'group');
        if(relative){g.members.push(relative.address);g.sourceGroup=relative.g.id;}
      }
      if(!g)throw Error('Selecciona un grupo disponible.');
      const group=create?(groupDraftId ||= sdk.doc(sdk.collection(sdk.db,'expenseGroups'))):groupRef(g.id);
      const doc=sdk.doc(sdk.collection(group,'expenses'),expenseId ||= crypto.randomUUID());
      const cents=Math.round(x.amount*100);
      if(!Number.isSafeInteger(cents*100)||cents<1)throw Error('Revisa el monto del gasto.');
      const weights=readWeights();if(weights && weights.length!==Math.max(2,g.members.length))throw Error('Cambió la lista de integrantes. Vuelve a elegir el destino.');
      const batch=sdk.writeBatch(sdk.db);
      if(create)batch.set(group,g);else batch.update(group,{activity:crypto.randomUUID()});
      batch.set(doc,{title:x.title,date:x.date,cents,payer:payer.value,participants:g.members,openSplit:!weights || g.members.length===1,...(weights?{weights}:{}),settled:false,author:account.uid});
      await batch.commit();
      if(x.receipt)try{localStorage.setItem('amichas.receipt.'+account.uid+'.'+doc.id,x.receipt);}catch{toast('Gasto guardado. No hay espacio local para el comprobante.');}
      if(create && !groups.some(item=>item.id===group.id)) groups.push({...g,id:group.id});
      toast('Gasto compartido guardado');return group.id;
    }};
}
async function reset() {
  if(account) {
    requireAccount();if(!backupReady)throw Error('Espera a que se cargue el respaldo antes de restablecer.');
    const next={...hidden};
    for(const g of groups) {
      const pending=await sdk.getDocsFromServer(sdk.query(sdk.collection(groupRef(g.id),'expenses'),sdk.where('settled','==',false),sdk.limit(1)));
      if(pending.empty) {
        const history=await sdk.getDocsFromServer(sdk.query(sdk.collection(groupRef(g.id),'expenses'),sdk.limit(1)));
        if(!history.empty) next[g.id]=g.activity;
      }
    }
    await sdk.setDoc(privateRef(account.uid),{hidden:next},{merge:true});hidden=next;
    const prefix='amichas.receipt.'+account.uid+'.';Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k));
  }
  store.resetToEmpty();if(account){clearTimeout(timer);await syncBackup(store.getState());}onListChanged();toast('Tus datos personales se restablecieron.');
}
window.Groups={monthlyGroups,editProfile,withSharedExpenses,panel,form,reset,detail,ownsPersonalData:uid=>backupReady && !!uid && account?.uid===uid,stopDetail:()=>stopExpenses?.()};
$('groups-open').onclick=panel;
renderProfile();invitation();window.addEventListener('hashchange',invitation);
backend().then(s=>{sdk=s;s.onAuthStateChanged(s.auth,u=>session(u).catch(e=>setStatus('Conexión pendiente. '+e.message)));}).catch(()=>setStatus('Modo local. Conéctate para respaldar y compartir.'));
