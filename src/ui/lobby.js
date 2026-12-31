import {getPreferences,savePreferences,readRooms,removeRoom,parseInvitation,roomLink} from './room-book.js';
import {formatApiError} from './error-messages.js';
const $=id=>document.getElementById(id);
let account=null, authEnabled=false,emailEnabled=false,telegramEnabled=false;
const ENTRY_MODE='carc-entry-mode-v1',PENDING_INVITE='carc-pending-invite-v1',AUTH_RETURN='carc-auth-return-v1';
const readLocal=key=>{try{return localStorage.getItem(key);}catch{return null;}};
const writeLocal=(key,value)=>{try{value===null?localStorage.removeItem(key):localStorage.setItem(key,value);}catch{}};
const readTab=key=>{try{return sessionStorage.getItem(key);}catch{return null;}};
const writeTab=(key,value)=>{try{value===null?sessionStorage.removeItem(key):sessionStorage.setItem(key,value);}catch{}};
let entryOpen=true,entryNameMode=null;

const tabs=[...document.querySelectorAll('[data-tab]')];
const show=(id,yes)=>{$(id).hidden=!yes;};
function selectTab(name){
  if(entryOpen)return;
  show('backToMenu',name!=='play');
  if(name==='admin'&&!account?.isAdmin)name='play';
  for(const tab of tabs){const active=tab.dataset.tab===name;tab.classList.toggle('selected',active);tab.setAttribute('aria-current',active?'page':'false');show('view-'+tab.dataset.tab,active);if(active&&window.matchMedia('(max-width: 700px)').matches){tab.scrollIntoView({behavior:getPreferences().reducedMotion?'auto':'smooth',inline:'nearest',block:'nearest'});}}
  if(name!=='profile')show('logoutAllConfirm',false);
  if(name==='rooms')renderRooms();
  if(name==='create')loadCreate();
  if(name==='join'&&account)loadPublic();
  if(name==='profile'){renderProfile();if(account)loadMatches();}
  if(name==='settings')loadSettings();
}
for(const btn of tabs)btn.addEventListener('click',()=>selectTab(btn.dataset.tab));
for(const btn of document.querySelectorAll('[data-menu-target]'))btn.onclick=()=>selectTab(btn.dataset.menuTarget);
$('backToMenu').onclick=()=>selectTab('play');
function showEntry(message='',connectionError=false){
  entryOpen=true;entryNameMode=null;show('gameShell',false);show('entryScreen',true);show('entryNameForm',false);show('entryChoices',true);
  show('entryTelegram',telegramEnabled);show('entryEmail',emailEnabled);show('entryRetry',connectionError);
  $('entryTelegram').disabled=false;$('entryGuest').disabled=false;
  $('entryTitle').textContent='Добро пожаловать';
  $('entryDescription').textContent=connectionError?'Не удалось проверить сохранённый вход. Повторите подключение или выберите гостевой режим.':'Выберите, как хотите играть.';
  $('entryStatus').textContent=message;
}
function showName(mode){
  entryOpen=true;entryNameMode=mode;show('gameShell',false);show('entryScreen',true);show('entryNameForm',true);show('entryChoices',false);show('entryRetry',false);
  $('entryTitle').textContent='Как вас называть?';$('entryDescription').textContent=mode==='account'?'Ник сохранится в аккаунте на всех устройствах.':'Ник сохранится в этом браузере.';
  $('entryName').value=mode==='account'?account.name:getPreferences().name;
  show('entryNameBack',mode==='guest');$('entryStatus').textContent='';
}
function openMenu(tab='play',resumeInvite=true){
  entryOpen=false;entryNameMode=null;show('entryScreen',false);show('gameShell',true);updateIdentity();
  if(resumeInvite&&pendingInvite){selectTab('join');previewInvitation(pendingInvite);}else selectTab(tab);
}
function finishEntry(tab='play'){
  if(account){writeLocal(ENTRY_MODE,'account');if(account.profileConfigured===false){showName('account');return;}}
  openMenu(tab);
}
$('entryGuest').onclick=()=>showName('guest');
$('entryNameBack').onclick=()=>showEntry();
$('entryNameForm').onsubmit=async e=>{
  e.preventDefault();const mode=entryNameMode,name=$('entryName').value.trim(),button=e.submitter;
  if(!name||name.length>45||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name)){$('entryStatus').textContent='Введите корректный ник до 45 символов.';return;}
  button.disabled=true;$('entryStatus').textContent='Сохраняем…';
  try{
    if(mode==='account'){account=(await request('/api/auth/profile','POST',{name})).account;writeLocal(ENTRY_MODE,'account');}
    else{savePreferences({...getPreferences(),name});writeLocal(ENTRY_MODE,'guest');}
    createNames=[];openMenu();
  }catch{$('entryStatus').textContent='Не удалось сохранить ник. Попробуйте ещё раз.';}
  finally{button.disabled=false;}
};
$('entryEmail').onclick=()=>{writeTab(AUTH_RETURN,'play');openMenu('profile',false);};
$('changeEntryMode').onclick=()=>{writeLocal(ENTRY_MODE,null);showEntry();};
$('entryRetry').onclick=()=>boot();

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
function filterRooms(){
  const phase=$('roomPhase').value,cards=$('roomList').children;
  let shown=0;
  for(const card of cards){
    card.hidden=phase!=='all'&&card.dataset.phase!==phase;
    if(!card.hidden)shown++;
  }
  $('roomFilterStatus').textContent=!cards.length||phase==='all'?'':
    shown?'Показано комнат: '+shown+' из '+cards.length:'Нет комнат с таким статусом. Выберите «Все комнаты».';
}
$('roomPhase').onchange=filterRooms;
function finishedSummary(result){
  if(!Number.isFinite(result?.score))return 'Завершена';
  return (result.won?'Первое место':'Завершена')+' · '+result.score+' очк.';
}
let roomsRequest=0;
$('retryRooms').onclick=renderRooms;
function renderRooms(){
  const requestId=++roomsRequest;
  const target=$('roomList');target.replaceChildren();
  // Only the server can confirm seats belonging to the current account.
  const rooms=readRooms().filter(r=>!r.accountSeat);
  show('retryRooms',false);
  $('roomsStatus').textContent=account?'Загружаем комнаты аккаунта…':
    rooms.length?'':'В этой вкладке пока нет комнат. Создайте новую или войдите по приглашению.';
  for(const r of rooms){
    const card=document.createElement('article');card.className='card';card.dataset.roomId=r.room;
    card.dataset.phase=r.phase==='finished'?'finished':'active';
    const title=document.createElement('h2');title.textContent=(Array.isArray(r.players)?r.players.join(' · '):'Каркассон');
    const info=document.createElement('p');info.textContent=(r.phase==='finished'?finishedSummary(r):'Последний известный ход: '+(r.revision||0))+' · '+(r.player||'Игрок');
    const buttons=document.createElement('div');buttons.className='room-actions';
    const go=document.createElement('a');go.href=roomLink(r);go.className='primary';go.textContent=r.phase==='finished'?'Посмотреть итоги':'Вернуться';
    const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Убрать из списка';remove.onclick=()=>{
      if(!window.confirm('Убрать комнату «'+title.textContent+'» из списка? Для возврата понадобится личная ссылка. Партия сохранится.'))return;
      removeRoom(r.room);
      renderRooms();
      loadContinue();
    };
    buttons.append(go,remove);card.append(title,info,buttons);target.append(card);
  }
  filterRooms();
  if(account)loadAccountRooms(target,requestId);
}
async function loadAccountRooms(target,requestId){
  const owner=account?.id;
  const current=()=>requestId===roomsRequest&&!$('view-rooms').hidden&&account?.id===owner;
  try{
    const list=await request('/api/account/rooms');
    if(!current())return;
    loadContinue(list.rooms);
    $('roomsStatus').textContent=list.rooms.length||target.childElementCount?'':'Комнат пока нет. Создайте новую или войдите по приглашению.';
    for(const room of list.rooms){
      // Prefer an authenticated account route over a tab-local bearer link.
      target.querySelector('[data-room-id="'+room.id+'"]')?.remove();
      const card=document.createElement('article');card.className='card';card.dataset.roomId=room.id;
      card.dataset.phase=room.phase==='finished'?'finished':'active';
      const result=account.recentMatches?.find(match=>match.room===room.id);
      const title=document.createElement('h2');title.textContent=room.players.join(' · ');
      const info=document.createElement('p');info.textContent=(room.phase==='finished'?finishedSummary(result):'Ход: '+room.revision)+' · Комната аккаунта';
      const go=document.createElement('a');go.className='primary';go.textContent=room.phase==='finished'?'Посмотреть итоги':'Продолжить на этом устройстве';
      go.href=roomLink({room:room.id,accountSeat:true});
      const updated=document.createElement('p');updated.textContent='Обновлено '+new Date(room.updated).toLocaleString();
      card.append(title,info,updated,go);target.append(card);
    }
    filterRooms();
  }catch{
    if(!current())return;
    $('roomsStatus').textContent='Не удалось загрузить комнаты аккаунта.';
    show('retryRooms',true);
  }
}
let continueRequest=0;
window.addEventListener('online',()=>{
  if(!entryOpen&&account)loadContinue();
});
async function loadContinue(accountRooms){
  const requestId=++continueRequest;
  const owner=account?.id;let candidate=readRooms().find(r=>r.phase==='playing'&&!r.accountSeat);
  if(owner){try{
    const rooms=accountRooms??(await request('/api/account/rooms')).rooms;
    if(account?.id!==owner)return;
    const active=rooms.find(r=>r.phase==='playing');if(active)candidate={room:active.id,accountSeat:true,players:active.players,revision:active.revision};
  }catch{}}
  if(requestId!==continueRequest||account?.id!==owner)return;
  if(!candidate)$('continueGame').removeAttribute('href');
  show('continueCard',!!candidate);if(candidate){$('continueGame').href=roomLink(candidate);$('continueInfo').textContent=(candidate.players||[]).join(' · ')+' · ход '+(candidate.revision||0);}
}
let archiveOwner=null,archiveRequest=0,nextCursor=null;
const archiveRooms=new Set();
function clearMatches(){
  archiveRooms.clear();
  nextCursor=null;
  $('recentMatches').replaceChildren();
  show('moreMatches',false);
}
function appendMatches(matches){
  for(const result of matches){
    if(archiveRooms.has(result.room))continue;
    archiveRooms.add(result.room);
    const row=document.createElement('article');row.className='card';
    const title=document.createElement('strong');title.textContent=finishedSummary(result);
    const detail=document.createElement('p');
    detail.textContent=new Date(result.finished).toLocaleString()+' · +'+result.xp+' XP'+(Number.isInteger(result.ratingDelta)?' · Elo '+(result.ratingDelta>=0?'+':'')+result.ratingDelta+' → '+result.ratingAfter:'');
    row.append(title,detail);
    if(result.replayAvailable===true){
      const link=document.createElement('a');link.className='secondary';
      link.href=roomLink({room:result.room,accountSeat:true});link.textContent='Итоги и повтор';
      row.append(link);
    }else if(result.replayAvailable===false)row.append('Повтор недоступен');
    $('recentMatches').append(row);
  }
}
async function loadMatches(cursor=null){
  if(!account)return;
  const id=++archiveRequest,status=$('matchesStatus'),more=$('moreMatches');
  more.disabled=true;
  status.textContent='Загружаем историю…';
  try{
    const query=new URLSearchParams({limit:'20'});
    if(cursor!==null)query.set('cursor',cursor);
    const response=await fetch('/api/account/matches?'+query,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(id!==archiveRequest)return;
    if(response.status===404){
      clearMatches();
      appendMatches(account.recentMatches||[]);
      status.textContent='Архив на этом сервере недоступен. Показаны последние партии из профиля (до 10).';
      return;
    }
    if(!response.ok){
      if(response.status===401)clearMatches();
      if(response.status===400)show('moreMatches',false);
      status.textContent=({
        400:'Обновите историю, чтобы начать с первой страницы.',
        401:'Сеанс завершён. Войдите снова.',
        429:'Слишком много запросов. Повторите через минуту.',
        503:'История временно недоступна. Попробуйте позже.'
      })[response.status]||'Не удалось загрузить историю. Повторите попытку.';
      return;
    }
    const page=await response.json();
    if(id!==archiveRequest)return;
    if(cursor===null)clearMatches();
    const previousCount=archiveRooms.size;
    appendMatches(page.matches);
    nextCursor=page.nextCursor;
    show('moreMatches',nextCursor!==null);
    if(cursor!==null&&archiveRooms.size>previousCount&&!$('view-profile').hidden){
      const firstNew=$('recentMatches').children[previousCount];
      firstNew.tabIndex=-1;
      firstNew.focus();
    }
    status.textContent=archiveRooms.size?'Загружено партий: '+archiveRooms.size+(nextCursor===null?' · Конец истории':''):'Завершённых партий пока нет.';
  }catch{
    if(id===archiveRequest)status.textContent='Не удалось загрузить историю. Проверьте связь и повторите попытку.';
  }finally{if(id===archiveRequest)more.disabled=false;}
}
$('refreshMatches').onclick=()=>loadMatches();
$('moreMatches').onclick=()=>loadMatches(nextCursor);
function renderProfile(){
  if(archiveOwner!==account?.id){
    archiveOwner=account?.id;
    archiveRequest++;
    clearMatches();
    $('matchesStatus').textContent='';
  }
  show('guestPanel',!account);show('accountPanel',!!account);show('authPanel',!account);show('verifyPanel',emailEnabled&&Boolean(verificationToken));
  if(account){
    $('profileName').textContent=account.name;
    $('identityLinks').textContent='Telegram: '+(account.telegramLinked?'привязан':'не привязан')+' · Почта: '+(account.emailLinked?'подтверждена':'не подтверждена')+'. Оба способа ведут в один аккаунт.';
    show('linkEmailForm',emailEnabled&&!account.emailLinked);show('linkTelegram',telegramEnabled&&!account.telegramLinked);

    const stats=$('accountStats');stats.replaceChildren();
    metric(stats,account.level,'Уровень');metric(stats,account.xp,'Опыт');metric(stats,account.rating,'Elo');metric(stats,account.ratedMatches??0,'Рейтинговых партий');metric(stats,account.matches,'Партий');metric(stats,account.wins,'Первых мест (в т.ч. ничьи)');metric(stats,account.matches?Math.round(100*account.wins/account.matches)+'%':'—','Доля первых мест');metric(stats,account.averageScore??'—','Средний счёт');metric(stats,account.bestScore??'—','Лучший счёт');metric(stats,account.afkWarnings||0,'AFK за 30 дней');
  }else{
    const done=readRooms().filter(r=>!r.accountSeat&&r.phase==='finished');
    const stats=$('guestStats');stats.replaceChildren();metric(stats,done.length,'Сохранённых завершённых партий');metric(stats,done.filter(r=>r.won).length,'Первых мест (в т.ч. ничьи)');metric(stats,'—','Рейтинг');
    $('authNote').textContent=authEnabled?'Вход через Telegram или подтверждённую почту (если подключена). Без паролей.':'Регистрация подготовлена, но провайдеры пока не подключены. Доступна гостевая игра.';
    show('loginForm',emailEnabled);show('telegramLogin',telegramEnabled);
  }
}
$('fullMatchHistory').onclick=()=>{$('roomPhase').value='all';selectTab('rooms');};
function loadSettings(){
  const prefs=getPreferences();$('settingName').value=account?.name||prefs.name;$('settingTimer').value=String(prefs.timerSeconds);$('settingCounts').checked=prefs.showTileCounts;$('settingMotion').checked=prefs.reducedMotion;
}
$('settingsForm').onsubmit=async e=>{
  e.preventDefault();const name=$('settingName').value.trim().slice(0,45);
  if(!name)return;$('settingsStatus').textContent='';
  const ok=savePreferences({name,timerSeconds:Number($('settingTimer').value),showTileCounts:$('settingCounts').checked,reducedMotion:$('settingMotion').checked});
  try{if(account){account=(await request('/api/auth/profile','POST',{name})).account;}createNames=[];updateIdentity();$('settingsStatus').textContent=ok?'Настройки сохранены.':'Профиль обновлён; локальные настройки не сохранились.';}
  catch(e){$('settingsStatus').textContent='Локальные настройки сохранены, профиль не обновлён: '+formatApiError(e);}
};
const participantLabel=p=>p.name+(Number.isInteger(p.rating)?' · Elo '+p.rating:' · без рейтинга')+(p.ready===true?' · готов':'');
function renderParticipants(host,participants,fallbackText){
  host.replaceChildren();
  if(participants?.length){
    for(const p of participants){
      const chip=document.createElement('span');
      chip.className='participant-chip'+(p.ready===true?' is-ready':'');
      chip.textContent=participantLabel(p);
      host.append(chip);
    }
    return;
  }
  const chip=document.createElement('span');
  chip.className='participant-chip';
  chip.textContent=fallbackText;
  host.append(chip);
}
let selectedRoom=null,previewOpener=null;
function clearPreview(){
  selectedRoom=null;
  previewOpener=null;
  pendingInvite=null;
  writeTab(PENDING_INVITE,null);
  show('roomPreview',false);
  $('joinStatus').textContent='';
}
$('invite').oninput=clearPreview;
function previewRoom(details,opener=$('invite')){
  previewOpener=opener;
  selectedRoom=details;
  show('roomPreview',true);
  $('previewTitle').textContent=details.title||'Дружеская партия';
  $('previewMode').textContent=(details.public?"Открытая":"Приватная · личное приглашение")+(details.ranked?" · рейтинговая":" · дружеская");
  const host=$('previewSettings');host.replaceChildren();
  metric(host,details.capacity,'Игроков');
  metric(host,details.timerSeconds?details.timerSeconds+' сек.':'Нет','Лимит хода');
  metric(host,details.showTileCounts?'Да':'Нет','Состав тайлов');
  metric(host,details.requireReady?'Да':'Нет','Готовность всех');metric(host,details.chatEnabled?'Да':'Нет','Чат');metric(host,details.timePenaltyEnabled?'Да':'Нет','Штраф за время');metric(host,details.afkForfeitEnabled?details.afkGraceSeconds+' сек.':'Нет','AFK до поражения');
  renderParticipants($('previewNames'),details.participants,details.names||'Занято: '+details.players+'/'+details.capacity);
  $('previewStatus').textContent='';
  $('confirmJoin').textContent=details.finished?'Посмотреть итоги':'Присоединиться';
  if(!$('view-join').hidden){
    $('previewTitle').focus({preventScroll:true});
    $('roomPreview').scrollIntoView({block:'start'});
  }
}
async function previewInvitation(invite){
  selectedRoom=null;
  show('roomPreview',false);
  $('joinStatus').textContent='Загружаем настройки…';
  try{
    const s=await request('/api/rooms/'+invite.room,'GET',undefined,{Authorization:'Bearer '+invite.token});
    if(pendingInvite!==invite)return;
    $('joinStatus').textContent='';
    previewRoom({title:s.roomTitle,public:s.publicLobby===true,capacity:s.players.length,players:s.players.length,
      ranked:s.ranked===true,timerSeconds:s.timerSeconds||0,showTileCounts:s.showTileCounts===true,requireReady:s.requireReady===true,chatEnabled:s.chatEnabled===true,timePenaltyEnabled:s.timePenaltyEnabled===true,afkForfeitEnabled:s.afkForfeitEnabled===true,afkGraceSeconds:s.afkGraceSeconds,names:s.players.map(p=>p.name).join(' · '),participants:s.seatInfo?.filter(p=>p.status!=='open'),
      finished:s.phase==='finished',invite});
  }catch(e){
    if(pendingInvite!==invite)return;
    $('joinStatus').textContent=e.message==='LOGIN_REQUIRED'?'Войдите в аккаунт, которому принадлежит место, затем откройте приглашение снова.':formatApiError(e,'Комната не найдена или ссылка недействительна.');}
}
$('joinForm').onsubmit=async e=>{
  e.preventDefault();const invite=parseInvitation($('invite').value,location.origin);
  if(!invite){$('joinStatus').textContent='Нужна личная ссылка на этот же сайт. Проверьте адрес.';return;}
  pendingInvite=invite;writeTab(PENDING_INVITE,invite.url);
  await previewInvitation(invite);
};
$('cancelJoin').onclick=()=>{
  const opener=previewOpener;
  clearPreview();
  (opener?.isConnected?opener:$('invite')).focus();
};
$('confirmJoin').onclick=async()=>{
  if(!selectedRoom)return;const chosen=selectedRoom;
  if(chosen.ranked&&!account){$('previewStatus').textContent='Для рейтинговой партии войдите в свой аккаунт.';return;}
  if(chosen.invite){pendingInvite=null;writeTab(PENDING_INVITE,null);location.href=roomLink(chosen.invite);return;}
  $('confirmJoin').disabled=true;
  try{const joined=await request('/api/public/join','POST',{room:chosen.id});location.href=roomLink(joined);}
  catch(e){$('previewStatus').textContent=formatApiError(e,'Не удалось присоединиться к комнате.');}
  finally{$('confirmJoin').disabled=false;}
};
let createNames=[];
function drawCreateNames(){
  const n=Number($('roomCapacity').value),privateRoom=$('roomMode').value==='private';
  const box=$('privateNames');box.replaceChildren();box.hidden=!privateRoom;
  while(createNames.length<n)createNames.push('Игрок '+(createNames.length+1));createNames=createNames.slice(0,n);
  if(!privateRoom)return;
  createNames.forEach((name,i)=>{
    const label=document.createElement('label'),input=document.createElement('input');
    const id='roomPlayer'+i;label.htmlFor=id;label.textContent='Имя игрока '+(i+1);
    input.id=id;input.value=name;input.required=true;input.maxLength=45;input.oninput=()=>{createNames[i]=input.value;};
    box.append(label,input);
  });
}
function roomModeChanged(){
  const mode=$('roomMode').value;
  $('roomModeNote').textContent=mode==='public'?(account?'В комнату могут войти игроки с подтверждёнными аккаунтами.':'Для открытой комнаты сначала зарегистрируйтесь.'):'Доступ только по личному приглашению.';
  $('roomRanked').disabled=!account;if(!account)$('roomRanked').checked=false;
  if($('roomRanked').checked)$('roomReady').checked=true;
  $('roomReady').disabled=$('roomRanked').checked;
  drawCreateNames();
}
function loadCreate(){
  const pref=getPreferences();$('roomTimer').value=String(pref.timerSeconds);$('roomCounts').checked=pref.showTileCounts;
  if(!createNames.length) createNames=[account?.name||pref.name,'Игрок 2'];
  $('createStatus').textContent='';roomModeChanged();timerChanged();
}
function timerChanged(){
  const enabled=Number($('roomTimer').value)>0;
  const afkOn=enabled&&$('roomAFK').checked;
  $('roomPenalty').disabled=!enabled;$('roomAFK').disabled=!enabled;
  if(!enabled){$('roomPenalty').checked=false;$('roomAFK').checked=false;}
  $('roomGrace').disabled=!afkOn;
  $('roomPenaltyLabel').classList.toggle('is-disabled',!enabled);
  $('roomAFKLabel').classList.toggle('is-disabled',!enabled);
  $('roomGraceField').classList.toggle('is-disabled',!afkOn);
  $('roomTimerRulesNote').textContent=enabled?'Можно выбрать что-то одно: штраф очками или техническое поражение за AFK.':'Штраф за просрочку и AFK-поражение доступны при включённом лимите на ход.';
}
$('roomPenalty').onchange=()=>{if($('roomPenalty').checked)$('roomAFK').checked=false;timerChanged();};$('roomAFK').onchange=()=>{if($('roomAFK').checked)$('roomPenalty').checked=false;timerChanged();};
$('roomTimer').onchange=timerChanged;
$('roomRanked').onchange=roomModeChanged;$('roomMode').onchange=roomModeChanged;$('roomCapacity').onchange=drawCreateNames;
$('goCreate').onclick=()=>selectTab('create');$('goJoin').onclick=()=>selectTab('join');
$('createOpenFromJoin').onclick=()=>{selectTab('create');$('roomMode').value='public';roomModeChanged();};
$('createRoomForm').onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;
  const common={ranked:$('roomRanked').checked,title:$('roomTitle').value,timerSeconds:Number($('roomTimer').value),showTileCounts:$('roomCounts').checked,requireReady:$('roomReady').checked,chatEnabled:$('roomChat').checked,timePenaltyEnabled:$('roomPenalty').checked,afkForfeitEnabled:$('roomAFK').checked,afkGraceSeconds:Number($('roomGrace').value)};
  try{
    let result;
    if($('roomMode').value==='public'){
      if(!account){$('createStatus').textContent='Для открытой комнаты требуется вход.';return;}
      result=await request('/api/public/create','POST',{...common,capacity:Number($('roomCapacity').value)});
    }else{
      result=await request('/api/rooms','POST',{...common,players:createNames.map(name=>({name}))});
      try{sessionStorage.setItem("carcassonne-invites-"+result.room,JSON.stringify(result.tokens));}catch{}
      result.token=result.tokens[0];
    }
    location.href=roomLink(result);
  }catch(e){$('createStatus').textContent=formatApiError(e,'Не удалось создать комнату.');}
  finally{btn.disabled=false;}
};
let verificationToken=null;
function readVerification(){
  const token=location.hash.match(/^#verify=([a-f0-9]{64})$/)?.[1];
  if(token){verificationToken=token;history.replaceState(null,"","/");}
  return !!token;
}
readVerification();
let pendingInvite=parseInvitation(readTab(PENDING_INVITE)||'',location.origin);
function readJoinHash(){if(!location.hash.startsWith('#join='))return false;clearPreview();$('invite').value='';pendingInvite=parseInvitation(location.href,location.origin);writeTab(PENDING_INVITE,pendingInvite?.url||null);history.replaceState(null,'','/');return Boolean(pendingInvite);}
readJoinHash();
window.addEventListener("hashchange",()=>{if(readVerification())openMenu('profile',false);else if(readJoinHash()&&!entryOpen){selectTab('join');previewInvitation(pendingInvite);}});
$('loginForm').onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;
  try{await request('/api/auth/start','POST',{email:$('email').value});$('authStatus').textContent='Если адрес корректный, письмо со ссылкой уже отправлено.';}
  catch(e){$('authStatus').textContent='Не удалось отправить ссылку. Попробуйте позже.';}
  finally{btn.disabled=false;}
};
$('linkEmailForm').onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;
  try{await request('/api/auth/start','POST',{email:$('linkEmail').value,linkAccount:true});$('linkStatus').textContent='Откройте ссылку из письма в этом же браузере.';}
  catch(e){$('linkStatus').textContent=e.message==='REAUTH_REQUIRED'?'Для привязки заново войдите в свой аккаунт.':'Не удалось отправить письмо. Попробуйте позже.';}
  finally{btn.disabled=false;}
};
async function telegramSignIn(linkAccount,fromEntry=false){
  const btn=$(linkAccount?'linkTelegram':fromEntry?'entryTelegram':'telegramLogin'),status=$(linkAccount?'linkStatus':fromEntry?'entryStatus':'authStatus');btn.disabled=true;
  writeTab(AUTH_RETURN,linkAccount?'profile':'play');
  try{const r=await request('/api/auth/telegram/start','POST',{linkAccount});const url=new URL(r.authorizationUrl);
    if(url.origin!=='https://oauth.telegram.org'||url.pathname!=='/auth')throw Error('INVALID_URL');
    location.href=url.href;
  }catch(e){status.textContent=e.message==='REAUTH_REQUIRED'?'Для привязки заново войдите в свой аккаунт.':'Не удалось начать вход через Telegram. Попробуйте позже.';btn.disabled=false;}
}
$('telegramLogin').onclick=()=>telegramSignIn(false);
$('entryTelegram').onclick=()=>telegramSignIn(false,true);
$('linkTelegram').onclick=()=>telegramSignIn(true);
$('verify').onclick=async()=>{
  if(!verificationToken)return;$('verify').disabled=true;
  try{const wasAccount=!!account;account=(await request('/api/auth/verify','POST',{token:verificationToken})).account;verificationToken=null;writeTab(AUTH_RETURN,null);finishEntry(wasAccount?'profile':'play');}
  catch(e){$('verifyStatus').textContent='Не удалось подтвердить ссылку. Проверьте, что вы используете тот же аккаунт и браузер; если срок истёк, запросите новую.';}
  finally{$('verify').disabled=false;}
};
$('logout').onclick=async()=>{try{await request('/api/auth/logout','POST',{});account=null;writeLocal(ENTRY_MODE,null);writeTab(AUTH_RETURN,null);show('logoutAllConfirm',false);createNames=[];updateIdentity();showEntry();}catch(e){$('linkStatus').textContent=formatApiError(e,'Не удалось выйти из аккаунта.');}};
$('logoutAll').onclick=()=>{show('logoutAllConfirm',true);};
$('cancelLogoutAll').onclick=()=>{show('logoutAllConfirm',false);};
$('confirmLogoutAll').onclick=async()=>{
  const btn=$('confirmLogoutAll');btn.disabled=true;
  try{await request('/api/auth/logout-all','POST',{});account=null;writeLocal(ENTRY_MODE,null);writeTab(AUTH_RETURN,null);show('logoutAllConfirm',false);createNames=[];updateIdentity();showEntry();}
  catch(e){$('linkStatus').textContent=formatApiError(e,'Не удалось завершить сеансы.');}
  finally{btn.disabled=false;}
};
$('adminForm').onsubmit=async e=>{
  e.preventDefault();$('adminStatus').textContent='Загрузка…';$('adminMetrics').replaceChildren();$('adminChart').replaceChildren();show('chartLabel',false);show('chartNote',false);
  try{
    const result=await request('/api/admin/metrics','POST',{}, {'X-Admin-Key':$('adminKey').value});
    $('adminKey').value='';$('adminStatus').textContent='Снимок на '+new Date(result.now).toLocaleTimeString();
    for(const [key,label] of [['rooms','Всего комнат'],['playing','Незавершённых'],['recentRooms','Комнат с действиями за 15 мин'],['finished','Завершённых'],['moves','Ходов'],['accounts','Аккаунтов'],['savedRooms','Сохранений'],['roomStorageMiB','Файлы MiB'],['requestCount','Запросов с запуска'],['errors','Ошибок 5xx'],['clientErrors','Ответов 4xx'],['rateLimited','Из них 429 (лимит)'],['abortedRequests','Прерванных запросов'],['activeHandlers','Других активных обработчиков'],['longPolls','Долгих ожиданий'],['eventLoopBusyPct','Занятость event loop с запуска, %'],['rssMiB','Память MiB'],['uptimeSec','Работа, секунд']])metric($('adminMetrics'),result[key]??'—',label);
    if(result.moveLatencyMs){const m=result.moveLatencyMs;
      metric($('adminMetrics'),m.count,'Ходов в выборке (15 мин, до 512)');
      metric($('adminMetrics'),m.p50??'—','Медиана хода, мс');
      metric($('adminMetrics'),m.p95??'—','95% ходов не дольше, мс');
      metric($('adminMetrics'),m.max??'—','Макс. задержка хода, мс');
    }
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
for(const option of $('roomTimer').options)$('filterTimer').append(option.cloneNode(true));
function filterPublic(cards){
  const capacity=$('filterCapacity').value,timer=$('filterTimer').value,rule=$('filterRule').value;
  let count=0;
  for(const {room,card} of cards){
    card.hidden=!!((capacity&&room.capacity!==Number(capacity))||
      (timer&&room.timerSeconds!==Number(timer))||(rule&&!room[rule]));
    if(!card.hidden)count++;
  }
  $('publicStatus').textContent=!cards.length?'Свободных комнат пока нет.':
    count?'Показано комнат: '+count+' из '+cards.length:'Нет совпадений. Измените или сбросьте фильтры.';
}
$('resetPublic').onclick=()=>{
  $('publicFilters').reset();
  $('publicFilters').onchange?.();
};
let publicRequest=0;
async function loadPublic(){
  show('publicControls',!!account);if(!account)return;
  const requestId=++publicRequest,owner=account.id,host=$('publicList');
  const current=()=>requestId===publicRequest&&owner===account?.id;
  host.replaceChildren();
  $('publicFilters').onchange=null;
  $('publicStatus').textContent='Загружаем комнаты…';
  $('publicNote').textContent='Открытые дружеские и рейтинговые партии с подтверждёнными аккаунтами. Частные комнаты не публикуются.';
  try{
    const data=await request('/api/public/rooms');
    if(!current())return;
    const cards=[];
    for(const room of data.rooms){
      const card=document.createElement('div');card.className='card';
      const title=document.createElement('strong');title.textContent=room.title;
      const info=document.createElement('p');info.textContent=room.players+' / '+room.capacity+(room.ranked?' · Elo':' · дружеская')+' · '+(room.timerSeconds?room.timerSeconds+' сек.':'без таймера')+' · тайлы '+(room.showTileCounts?'видны':'скрыты')+(room.timePenaltyEnabled?' · штраф':'')+(room.afkForfeitEnabled?' · AFK-поражение':'')+(room.chatEnabled?' · чат':'');
      const btn=document.createElement('button');btn.className='primary';btn.type='button';btn.textContent='Посмотреть';
      btn.onclick=()=>{clearPreview();previewRoom({...room,public:true},btn);};
      const participants=document.createElement('div');participants.className='participant-chips';
      if(room.participants?.length)renderParticipants(participants,room.participants,'');
      card.append(title,info,...(participants.children.length?[participants]:[]),btn);host.append(card);
      cards.push({room,card});
    }
    $('publicFilters').onchange=()=>filterPublic(cards);
    filterPublic(cards);
  }catch{if(current())$('publicStatus').textContent='Список временно недоступен.';}
}
$('refreshPublic').onclick=loadPublic;
function updateIdentity(){$('identity').textContent=account?.name||'Гость';$('menuGreeting').textContent=account?'Рады видеть, '+account.name+'!':'Гостевой режим · '+getPreferences().name;$('adminNav').hidden=!account?.isAdmin;show('publicControls',!!account);renderProfile();loadContinue();if(account&&!$('view-join').hidden)loadPublic();}
async function boot(){
  entryOpen=true;show('entryScreen',true);show('gameShell',false);show('entryChoices',false);show('entryNameForm',false);show('entryRetry',false);
  $('entryTitle').textContent='Добро пожаловать';$('entryDescription').textContent='Проверяем, сохранён ли ваш вход…';$('entryStatus').textContent='';
  const [health,me]=await Promise.allSettled([request('/health'),request('/api/auth/me')]);
  $('connection').textContent=health.status==='fulfilled'&&health.value.ok?'Сервер онлайн':'Нет связи';
  if(me.status!=='fulfilled'){showEntry('Сервер не подтвердил состояние сессии.',true);return;}
  account=me.value.account;authEnabled=me.value.enabled;emailEnabled=me.value.emailEnabled;telegramEnabled=me.value.telegramEnabled;
  const callback=location.hash==='#profile'||location.hash==='#authError=telegram';
  const failed=location.hash==='#authError=telegram',returnTab=readTab(AUTH_RETURN)==='profile'?'profile':'play';
  if(callback){history.replaceState(null,'','/');writeTab(AUTH_RETURN,null);}
  updateIdentity();
  if(verificationToken){openMenu('profile',false);return;}
  if(account){finishEntry(callback&&returnTab==='profile'?'profile':'play');if(failed&&!entryOpen){selectTab('profile');$('linkStatus').textContent='Привязка Telegram не завершена. Попробуйте ещё раз.';}return;}
  if(failed){showEntry('Вход через Telegram не завершён. Попробуйте ещё раз.');return;}
  if(readLocal(ENTRY_MODE)==='guest'){openMenu();return;}
  showEntry(readLocal(ENTRY_MODE)==='account'?'Срок входа истёк или вы вышли на другом устройстве. Войдите снова.':'');
}
boot();
