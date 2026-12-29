import {getPreferences,savePreferences,readRooms,removeRoom,parseInvitation,roomLink} from './room-book.js';
const $=id=>document.getElementById(id);
let account=null, authEnabled=false;
const tabs=[...document.querySelectorAll('[data-tab]')];
const show=(id,yes)=>{$(id).hidden=!yes;};
function selectTab(name){
  if(name==='admin'&&!account?.isAdmin)name='play';
  for(const tab of tabs){tab.classList.toggle('selected',tab.dataset.tab===name);tab.setAttribute('aria-current',tab.dataset.tab===name?'page':'false');show('view-'+tab.dataset.tab,tab.dataset.tab===name);}
  if(name==='rooms')renderRooms();
  if(name==='play'&&account)loadPublic();
  if(name==='profile')renderProfile();
  if(name==='settings')loadSettings();
}
for(const btn of tabs)btn.addEventListener('click',()=>selectTab(btn.dataset.tab));
function metric(host,value,label){
  const box=document.createElement('div');box.className='metric';
  const strong=document.createElement('strong');strong.textContent=String(value);
  const title=document.createElement('span');title.textContent=label;box.append(strong,title);host.append(box);
}
async function request(path,method='GET',data,headers={}){
  const r=await fetch(path,{method,headers:{'Content-Type':'application/json',...headers},credentials:'same-origin',cache:'no-store',
    body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
  const value=await r.json();if(!r.ok)throw Error(value.error||'HTTP_'+r.status);return value;
}
function renderRooms(){
  const target=$('roomList');target.replaceChildren();const rooms=readRooms();
  if(!rooms.length){const p=document.createElement('p');p.textContent='В этой вкладке пока нет комнат. Создайте новую или войдите по приглашению.';target.append(p);}
  for(const r of rooms){
    const card=document.createElement('article');card.className='card';
    const title=document.createElement('h2');title.textContent=(Array.isArray(r.players)?r.players.join(' · '):'Каркассон');
    const info=document.createElement('p');info.textContent=(r.phase==='finished'?'Завершена':'Последний известный ход: '+(r.revision||0))+' · '+(r.player||'Игрок');
    const buttons=document.createElement('div');buttons.className='room-actions';
    const go=document.createElement('a');go.href=roomLink(r);go.className='primary';go.textContent=r.phase==='finished'?'Посмотреть итоги':'Вернуться';
    const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Убрать из списка';remove.onclick=()=>{removeRoom(r.room);renderRooms();};
    buttons.append(go,remove);card.append(title,info,buttons);target.append(card);
  }
  if(account)loadAccountRooms(target,new Set(rooms.map(r=>r.room)));
}
async function loadAccountRooms(target,already){
  try{
    const list=await request('/api/account/rooms');
    if($('view-rooms').hidden)return;
    for(const room of list.rooms.filter(r=>!already.has(r.id))){
      const card=document.createElement('article');card.className='card';
      const title=document.createElement('h2');title.textContent=room.players.join(' · ');
      const info=document.createElement('p');info.textContent=(room.phase==='finished'?'Завершена':'Ход: '+room.revision)+' · Комната аккаунта';
      const go=document.createElement('button');go.className='primary';go.type='button';go.textContent='Восстановить вход';
      go.onclick=async()=>{if(!confirm('Восстановить доступ на этом устройстве? Предыдущая личная ссылка перестанет работать.'))return;go.disabled=true;try{
        const result=await request('/api/account/rejoin','POST',{room:room.id});location.href=roomLink({room:result.room,token:result.token});
      }catch(e){info.textContent='Не удалось: '+e.message;go.disabled=false;}};
      card.append(title,info,go);target.append(card);
    }
  }catch{}
}
function renderProfile(){
  show('guestPanel',!account);show('accountPanel',!!account);show('authPanel',!account);
  if(account){
    $('profileName').textContent=account.name;
    const stats=$('accountStats');stats.replaceChildren();
    metric(stats,account.level,'Уровень');metric(stats,account.xp,'Опыт');metric(stats,account.rating,'Рейтинг');metric(stats,account.matches,'Партий');metric(stats,account.wins,'Побед');
  }else{
    const done=readRooms().filter(r=>r.phase==='finished');
    const stats=$('guestStats');stats.replaceChildren();metric(stats,done.length,'Партий в этой вкладке');metric(stats,done.filter(r=>r.won).length,'Побед');metric(stats,'—','Рейтинг');
    $('authNote').textContent=authEnabled?'Вход по одноразовой ссылке. Без паролей.':'Регистрация подготовлена, но почтовый провайдер пока не подключён. Доступна гостевая игра.';
    show('loginForm',authEnabled);show('verify',authEnabled&&Boolean(verificationToken));
  }
}
function loadSettings(){
  const prefs=getPreferences();$('settingName').value=account?.name||prefs.name;$('settingTimer').value=String(prefs.timerSeconds);$('settingCounts').checked=prefs.showTileCounts;$('settingMotion').checked=prefs.reducedMotion;
}
$('settingsForm').onsubmit=async e=>{
  e.preventDefault();const name=$('settingName').value.trim().slice(0,45);
  if(!name)return;$('settingsStatus').textContent='';
  const ok=savePreferences({name,timerSeconds:Number($('settingTimer').value),showTileCounts:$('settingCounts').checked,reducedMotion:$('settingMotion').checked});
  try{if(account){account=(await request('/api/auth/profile','POST',{name})).account;$('identity').textContent=account.name;}$('settingsStatus').textContent=ok?'Настройки сохранены.':'Профиль обновлён; локальные настройки не сохранились.';}
  catch(e){$('settingsStatus').textContent='Локальные настройки сохранены, профиль не обновлён: '+e.message;}
};
$('joinForm').onsubmit=e=>{e.preventDefault();const invite=parseInvitation($('invite').value,location.origin);if(!invite){$('joinStatus').textContent='Нужна личная ссылка на этот же сайт. Проверьте адрес.';return;}location.href=invite.url;};
let verificationToken=null;
function readVerification(){
  const token=location.hash.match(/^#verify=([a-f0-9]{64})$/)?.[1];
  if(token){verificationToken=token;history.replaceState(null,"","/");}
  return !!token;
}
readVerification();
window.addEventListener("hashchange",()=>{if(readVerification())selectTab("profile");});
$('loginForm').onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;
  try{await request('/api/auth/start','POST',{email:$('email').value});$('authStatus').textContent='Если адрес корректный, письмо со ссылкой уже отправлено.';}
  catch(e){$('authStatus').textContent='Не удалось отправить ссылку. Попробуйте позже.';}
  finally{btn.disabled=false;}
};
$('verify').onclick=async()=>{
  if(!verificationToken)return;$('verify').disabled=true;
  try{account=(await request('/api/auth/verify','POST',{token:verificationToken})).account;verificationToken=null;updateIdentity();selectTab('profile');}
  catch(e){$('authStatus').textContent='Ссылка недействительна или истекла. Запросите новую.';}
  finally{$('verify').disabled=false;}
};
$('logout').onclick=async()=>{try{await request('/api/auth/logout','POST',{});account=null;updateIdentity();selectTab('profile');}catch{}};
$('adminForm').onsubmit=async e=>{
  e.preventDefault();$('adminStatus').textContent='Загрузка…';$('adminMetrics').replaceChildren();$('adminChart').replaceChildren();show('chartLabel',false);show('chartNote',false);
  try{
    const result=await request('/api/admin/metrics','POST',{}, {'X-Admin-Key':$('adminKey').value});
    $('adminKey').value='';$('adminStatus').textContent='Снимок на '+new Date(result.now).toLocaleTimeString();
    for(const [key,label] of [['rooms','Комнат в памяти'],['playing','Незавершённых'],['finished','Завершённых'],['moves','Ходов'],['accounts','Аккаунтов'],['savedRooms','Сохранений'],['roomStorageMiB','Файлы MiB'],['requestCount','Запросов с запуска'],['errors','Ошибок 5xx'],['rssMiB','Память MiB'],['uptimeSec','Работа, секунд']])metric($('adminMetrics'),result[key],label);
    if(Array.isArray(result.series)){
      const max=Math.max(1,...result.series.map(p=>p.requests));
      for(const row of result.series){
        const bar=document.createElement('span');bar.className='chartbar'+(row.errors?' has-errors':'');
        bar.style.height=Math.round(100*row.requests/max)+'%';
        bar.title=new Date(row.minute).toLocaleTimeString()+' · '+row.requests+' запросов · '+row.errors+' ошибок';
        $('adminChart').append(bar);
      }
      show('chartLabel',true);show('chartNote',true);
    }
  }catch{$('adminStatus').textContent='Доступ запрещён или метрики недоступны.';$('adminKey').value='';}
};
async function loadPublic(){
  show('publicControls',!!account);if(!account)return;
  $('publicNote').textContent='Открытые дружеские партии с подтверждёнными аккаунтами. Частные комнаты не публикуются.';
  try{
    const data=await request('/api/public/rooms');const host=$('publicList');host.replaceChildren();
    if(!data.rooms.length){const p=document.createElement('p');p.textContent='Свободных комнат пока нет.';host.append(p);}
    for(const room of data.rooms){
      const card=document.createElement('div');card.className='card';
      const title=document.createElement('strong');title.textContent=room.title;
      const info=document.createElement('p');info.textContent=room.players+' / '+room.capacity+' · '+(room.timerSeconds?room.timerSeconds+' сек.':'без таймера');
      const btn=document.createElement('button');btn.className='primary';btn.type='button';btn.textContent='Присоединиться';
      btn.onclick=async()=>{btn.disabled=true;try{const info=await request('/api/public/join','POST',{room:room.id});location.href=roomLink(info);}catch(e){$('publicStatus').textContent='Не удалось: '+e.message;btn.disabled=false;loadPublic();}};
      card.append(title,info,btn);host.append(card);
    }
  }catch{$('publicStatus').textContent='Список временно недоступен.';}
}
$('refreshPublic').onclick=loadPublic;
$('publicForm').onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;const prefs=getPreferences();
  try{const result=await request('/api/public/create','POST',{title:$('lobbyTitle').value,capacity:Number($('lobbyCapacity').value),timerSeconds:prefs.timerSeconds,showTileCounts:prefs.showTileCounts});location.href=roomLink(result);}
  catch(e){$('publicStatus').textContent='Не удалось создать комнату: '+e.message;}finally{btn.disabled=false;}
};
function updateIdentity(){$('identity').textContent=account?.name||'Гость';$('adminNav').hidden=!account?.isAdmin;show('publicControls',!!account);renderProfile();if(account)loadPublic();}
(async()=>{
  try{const h=await request('/health');$('connection').textContent=h.ok?'Сервер онлайн':'Проверка сервера';}catch{$('connection').textContent='Нет связи';}
  try{const me=await request('/api/auth/me');account=me.account;authEnabled=me.enabled;}catch{authEnabled=false;}
  updateIdentity();
  if(verificationToken)selectTab('profile');

})();
