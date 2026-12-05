/* NeuroPlay cloud accounts and progress sync. */
(function(){
 'use strict';
 const config=window.NEUROPLAY_SUPABASE_CONFIG||{};
 const configured=!!(config.url&&config.anonKey&&!config.url.includes('TU-PROYECTO')&&!config.anonKey.includes('TU-ANON'));
 let client=null,user=null,busy=false,adminAllowed=false;
 function setMetric(id,value){const el=$(id);if(el)el.textContent=Number(value||0).toLocaleString('es-CL');}
 function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}

 function pushStatus(message,isError=false){const el=$('np-push-status');if(el){el.textContent=message;el.style.color=isError?'var(--no)':'var(--t3)';}}
 function urlBase64ToUint8Array(base64String){
  const padding='='.repeat((4-base64String.length%4)%4);
  const raw=atob((base64String+padding).replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from([...raw].map(ch=>ch.charCodeAt(0)));
 }
 async function pushInvoke(action,extra={}){
  if(!client||!user)throw new Error('Inicia sesión como administrador.');
  const {data,error}=await client.functions.invoke('np-admin-push',{body:{action,...extra}});
  if(error)throw error;
  if(data?.error)throw new Error(data.error+(data.detail?': '+data.detail:''));
  return data;
 }
 window.npGenerateVapidKeys=async()=>{
  try{
   if(!client||!user)throw new Error('Inicia sesión como administrador.');
   const {data,error}=await client.functions.invoke('np-admin-push',{body:{action:'generate-vapid-keys'}});
   if(error)throw error;if(data?.error)throw new Error(data.error);
   $('np-vapid-public').value=data.publicKey;$('np-vapid-private').value=data.privateKey;$('np-vapid-subject').value=data.subject;
   $('np-vapid-output').style.display='block';
   pushStatus('Claves generadas. Guarda los tres valores en los secretos de Supabase antes de activar notificaciones.');
  }catch(error){pushStatus(error.message||'No se pudieron generar las claves.',true);}
 };
 window.npEnableAdminPush=async()=>{
  try{
   if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw new Error('Este navegador no admite notificaciones push.');
   if(Notification.permission==='denied')throw new Error('Las notificaciones están bloqueadas en los permisos del navegador. Habilítalas desde la configuración del sitio.');
   pushStatus('Solicitando permiso y preparando el dispositivo…');
   const permission=await Notification.requestPermission();
   if(permission!=='granted')throw new Error('No se concedió permiso para enviar notificaciones.');
   const {publicKey}=await pushInvoke('public-key');
   const registration=await navigator.serviceWorker.ready;
   let subscription=await registration.pushManager.getSubscription();
   if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(publicKey)});
   await pushInvoke('subscribe',{subscription:subscription.toJSON()});
   pushStatus('Notificaciones activadas en este dispositivo. Envía una prueba para comprobar la recepción.');
  }catch(error){pushStatus(error.message||'No se pudieron activar las notificaciones.',true);}
 };
 window.npTestAdminPush=async()=>{
  try{pushStatus('Enviando notificación de prueba…');const result=await pushInvoke('send-test');pushStatus('Prueba enviada: '+result.sent+' de '+result.total+' dispositivos.');}
  catch(error){pushStatus(error.message||'No se pudo enviar la prueba.',true);}
 };

 function renderAdmin(data){
  setMetric('np-m-users',data.registered_users);setMetric('np-m-confirmed',data.confirmed_users);
  setMetric('np-m-dau',data.active_today);setMetric('np-m-wau',data.active_7d);setMetric('np-m-mau',data.active_30d);
  setMetric('np-m-sessions',data.sessions_today);setMetric('np-m-started',data.games_started_7d);setMetric('np-m-completed',data.games_completed_7d);
  setMetric('np-m-signups',data.signups_30d);setMetric('np-m-logins',data.logins_7d);setMetric('np-m-onboarding',data.onboarding_completed_30d);
  setMetric('np-m-first-game',data.first_game_users_30d);setMetric('np-m-second-session',data.second_session_users_30d);
  const alerts=$('np-admin-alerts');if(alerts){const rows=data.alert_inbox||[];const unread=rows.filter(x=>x.is_active&&!x.read_at).length;const badge=$('np-admin-alert-unread');if(badge)badge.textContent=unread?unread+' nuevas':'Sin nuevas';alerts.innerHTML=rows.length?rows.map(x=>'<div style="padding:10px 11px;border-radius:10px;border:1px solid '+(x.is_active?(x.level==='warning'||x.level==='critical'?'var(--no)':'var(--a)'):'var(--b)')+';background:var(--s2);opacity:'+(x.is_active?'1':'.65')+'"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div style="font-size:12px;font-weight:700;color:var(--t)">'+escapeHTML(x.title||'Alerta')+'</div><span style="font-size:9px;color:var(--t3);white-space:nowrap">'+(x.is_active?(x.read_at?'ACTIVA':'NUEVA'):'RESUELTA')+'</span></div><div style="font-size:11px;color:var(--t3);margin-top:4px;line-height:1.45">'+escapeHTML(x.detail||'')+'</div><div style="font-size:9px;color:var(--t4);margin-top:5px">Detectada: '+new Date(x.first_seen_at).toLocaleString('es-CL')+'</div></div>').join(''):'<div style="padding:10px 11px;border-radius:10px;background:var(--s2);font-size:12px;color:var(--t3)">Sin notificaciones registradas. El sistema guardará aquí las alertas nuevas y su resolución.</div>';}
  const funnel=$('np-admin-funnel');if(funnel){const rows=data.activation_funnel_30d||[];funnel.innerHTML=rows.length?rows.map((x,i)=>'<div style="padding:9px 10px;background:var(--s2);border-radius:10px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:12px"><strong>'+(i+1)+'. '+String(x.stage||'Etapa')+'</strong><span><strong>'+Number(x.users||0)+'</strong> usuarios · '+Number(x.conversion_pct||0)+'%</span></div><div style="height:6px;margin-top:7px;background:var(--b);border-radius:8px;overflow:hidden"><div style="height:100%;width:'+Math.max(0,Math.min(100,Number(x.conversion_pct||0)))+'%;background:var(--a);border-radius:8px"></div></div></div>').join(''):'<p style="font-size:12px;color:var(--t3)">Todavía no hay usuarios registrados en los últimos 30 días.</p>';}
  const updated=$('np-admin-updated');if(updated)updated.textContent='Actualizado: '+new Date(data.generated_at).toLocaleString('es-CL');
  const daily=$('np-admin-daily');if(daily){const rows=data.daily_active_14d||[];const max=Math.max(1,...rows.map(x=>Number(x.users||0)));daily.innerHTML=rows.map(x=>{const height=Math.max(4,Math.round(Number(x.users||0)/max*74));const day=new Date(x.day+'T12:00:00').toLocaleDateString('es-CL',{weekday:'short'});return '<div style="min-width:0;text-align:center"><div style="height:82px;display:flex;align-items:flex-end;justify-content:center"><div title="'+x.users+' usuarios" style="width:100%;max-width:24px;height:'+height+'px;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,var(--a),var(--a2))"></div></div><div style="font-size:9px;color:var(--t3);overflow:hidden">'+day+'</div><div style="font-size:10px;color:var(--t);font-weight:700">'+Number(x.users||0)+'</div></div>';}).join('');}
  const cohorts=$('np-admin-cohorts');if(cohorts){const rows=data.cohort_retention_14d||[];cohorts.innerHTML=rows.length?rows.map(x=>{const pct=(n)=>x.cohort_size?Math.round(Number(n||0)/Number(x.cohort_size)*100):0;return '<div style="display:grid;grid-template-columns:1.1fr .8fr .8fr .8fr;gap:5px;padding:8px 6px;border-bottom:1px solid var(--b);font-size:11px"><span>'+x.cohort_day+'</span><strong>'+x.cohort_size+'</strong><span>'+pct(x.returned_day_1)+'%</span><span>'+pct(x.returned_day_7)+'%</span></div>';}).join(''):'<p style="font-size:12px;color:var(--t3)">Aún no hay cohortes suficientes.</p>';}const games=$('np-admin-games');if(games){const rows=data.popular_games_30d||[];games.innerHTML=rows.length?rows.map((x,i)=>'<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--s2);border-radius:10px;font-size:12px"><span>'+(i+1)+'. '+String(x.game_key||'Juego')+'</span><strong>'+Number(x.plays||0)+' partidas</strong></div>').join(''):'<p style="font-size:12px;color:var(--t3)">Todavía no hay partidas registradas.</p>';}
  const abandons=$('np-admin-abandons');if(abandons){const rows=data.abandon_by_game_30d||[];abandons.innerHTML=rows.length?rows.map(x=>'<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--s2);border-radius:10px;font-size:12px"><span>'+String(x.game_key||'Juego')+'</span><strong>'+Number(x.abandons||0)+' abandonos · '+Number(x.abandon_pct||0)+'% de inicios</strong></div>').join(''):'<p style="font-size:12px;color:var(--t3)">No hay abandonos registrados todavía.</p>';}
  const screens=$('np-admin-screens');if(screens){const rows=data.popular_screens_30d||[];screens.innerHTML=rows.length?rows.map(x=>'<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--s2);border-radius:10px;font-size:12px"><span>'+String(x.screen||'Pantalla')+'</span><strong>'+Number(x.views||0)+' visitas</strong></div>').join(''):'<p style="font-size:12px;color:var(--t3)">Las visitas aparecerán a medida que se navegue por la app.</p>';}
 }
 async function checkAdmin(){
  adminAllowed=false;
  const entry=$('np-admin-entry'),panel=$('np-admin-panel');
  if(entry)entry.style.display='none';if(panel)panel.style.display='none';
  if(!client||!user)return;
  const {data,error}=await client.rpc('np_admin_analytics');
  if(error)return;
  adminAllowed=true;if(entry)entry.style.display='block';
  renderAdmin(data||{});
 }
 async function loadAdmin(){
  const error=$('np-admin-error');
  if(!client||!user){if(error)error.textContent='La sesión no está disponible. Vuelve a iniciar sesión.';return;}
  if(error)error.textContent='Cargando métricas…';
  const {data, error:rpcError}=await client.rpc('np_admin_analytics');
  if(rpcError){if(error)error.textContent='Error al consultar el panel: '+rpcError.message;return;}
  adminAllowed=true;
  const {data:inboxData,error:inboxError}=await client.rpc('np_admin_refresh_alert_inbox');
  renderAdmin({...((data)||{}),alert_inbox:inboxError?[]:(inboxData||[])});
  if(!inboxError)client.functions.invoke('np-admin-push',{body:{action:'send-alerts'}}).then(({error:pushError})=>{if(pushError)console.info('NeuroPlay push:',pushError.message);}).catch(()=>{});
  if(inboxError&&error)error.textContent='Métricas cargadas; no se pudo actualizar la bandeja: '+inboxError.message;
  else if(error)error.textContent='';
 }
 window.npOpenAdmin=()=>{
  const p=$('np-admin-panel');
  if(!p)return;
  p.style.display='block';
  p.scrollIntoView({behavior:'smooth',block:'start'});
  loadAdmin();
 };
 window.npCloseAdmin=()=>{const p=$('np-admin-panel');if(p)p.style.display='none';};
 window.npLoadAdmin=loadAdmin;
 window.npMarkAdminAlertsRead=async()=>{if(!client||!user)return;const {error}=await client.rpc('np_admin_mark_alerts_read');if(error){const el=$('np-admin-error');if(el)el.textContent='No se pudieron marcar las alertas: '+error.message;return;}await loadAdmin();};

 const analyticsSessionId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'np-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  async function trackEvent(eventName,gameKey=null,metadata={}){
  if(!client||!user)return;
  try{await client.from('np_events').insert({session_id:analyticsSessionId,event_name:eventName,game_key:gameKey,metadata});}catch(error){console.warn('NeuroPlay analytics:',error.message||error);}
 }
 window.npTrackEvent=trackEvent;
 const $=id=>document.getElementById(id);
 function status(message,error=false){const el=$('np-account-status');if(el){el.textContent=message;el.style.color=error?'var(--no)':'var(--t3)';}}
 async function consumeNativeAuthRedirect(url){
  if(!client||!url)return;
  try{
   const callback=new URL(url);
   const hash=new URLSearchParams(callback.hash.replace(/^#/,''));
   const accessToken=hash.get('access_token'),refreshToken=hash.get('refresh_token');
   const code=callback.searchParams.get('code');
   const authError=hash.get('error_description')||callback.searchParams.get('error_description');
   if(authError)throw new Error(authError);
   if(accessToken&&refreshToken){
    const {error}=await client.auth.setSession({access_token:accessToken,refresh_token:refreshToken});
    if(error)throw error;
   }else if(code){
    const {error}=await client.auth.exchangeCodeForSession(code);
    if(error)throw error;
   }else return;
   window.__NP_NATIVE_AUTH_URL=undefined;
   status('Cuenta confirmada. Sincronizando progreso…');
  }catch(error){status('No se pudo completar la confirmación: '+(error.message||'inténtalo nuevamente'),true);}
 }
 window.addEventListener('np:native-auth-url',event=>{void consumeNativeAuthRedirect(event.detail?.url);});
 function render(){
  const email=$('np-account-email-label'),auth=$('np-account-auth'),signed=$('np-account-signed'),sync=$('np-sync-button'),out=$('np-logout-button'),remove=$('np-delete-account-button');
  if(email)email.textContent=user?user.email:'Sin sesión iniciada';
  if(auth)auth.style.display=user?'none':'block';if(signed)signed.style.display=user?'block':'none';
  if(sync)sync.disabled=!user||busy;if(out)out.disabled=!user||busy;if(remove)remove.disabled=!user||busy;
  if(typeof window.npSetAccountGate==='function')window.npSetAccountGate(!!user);
  // Keep the latest operation/status message; rendering controls must not overwrite it.
 }
 async function init(){
  if(!configured){render();status('Modo local activo. Configura Supabase para habilitar cuentas y respaldo en la nube.');return;}
  if(!window.supabase?.createClient){status('No se pudo cargar el servicio de cuentas.',true);return;}
  client=window.supabase.createClient(config.url,config.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  await consumeNativeAuthRedirect(window.__NP_NATIVE_AUTH_URL);
  const {data,error}=await client.auth.getSession();if(error)status(error.message,true);
  user=data.session?.user||null;render();
  status(user?'Cuenta conectada. Revisando respaldo…':'Conecta una cuenta para sincronizar tu progreso entre dispositivos.');
  client.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;render();checkAdmin();});
  if(user){await checkAdmin();await trackEvent('app_open');await sync('merge');}
 }
 async function register(){
  if(!client)return status('Configura primero las credenciales de Supabase.',true);
  const email=$('np-auth-email')?.value.trim(),password=$('np-auth-password')?.value;
  if(!email||!password)return status('Ingresa correo y contraseña.',true);
  if(password.length<8)return status('La contraseña debe tener al menos 8 caracteres.',true);
  busy=true;render();status('Creando cuenta…');
  const emailRedirectTo=typeof window.npGetAuthRedirectUrl==='function'?window.npGetAuthRedirectUrl():window.location.origin+window.location.pathname;
  const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo}});busy=false;
  if(error){
   const message=String(error.message||'');
   if(/duplicate key|users_email_partial_key|already registered|user already registered/i.test(message)){
    status('Esta cuenta ya fue creada. Revisa tu correo para confirmar la dirección; después inicia sesión.',true);
   }else if(/over_email_send_rate_limit|after 8 seconds|429/i.test(message)){
    status('Espera unos segundos antes de solicitar otro correo. Revisa también Spam o Promociones.',true);
   }else status(message,true);
   render();return;
  }
  user=data.session?.user||null;render();
  if(data.session){await checkAdmin();await trackEvent('app_open');await sync('merge');}else status('Cuenta creada. Revisa tu correo para confirmar la dirección.');
 }
 async function login(){
  if(!client)return status('Configura primero las credenciales de Supabase.',true);
  const email=$('np-auth-email')?.value.trim(),password=$('np-auth-password')?.value;
  if(!email||!password)return status('Ingresa correo y contraseña.',true);
  busy=true;render();status('Iniciando sesión…');
  const {data,error}=await client.auth.signInWithPassword({email,password});busy=false;
  if(error){status(error.message,true);render();return;}
  user=data.user;render();await checkAdmin();await trackEvent('login');await trackEvent('app_open');await sync('merge');
 }
 async function logout(){
  if(!client||!user)return;busy=true;render();
  const {error}=await client.auth.signOut();busy=false;
  if(error)status(error.message,true);else{user=null;}
  render();if(!error)status('Sesión cerrada. Tu copia local permanece en este dispositivo.');
 }
 async function deleteAccount(){
  if(!client||!user)return status('Inicia sesión para eliminar tu cuenta.',true);
  const confirmed=window.confirm('Eliminarás tu cuenta de NeuroPlay, el respaldo en la nube y los datos asociados. Esta acción no se puede deshacer. ¿Deseas continuar?');
  if(!confirmed)return;
  busy=true;render();status('Eliminando cuenta y datos…');
  try{
   const {data,error}=await client.functions.invoke('np-account-delete',{body:{confirm:true}});
   if(error)throw error;
   if(data?.error)throw new Error(data.error);
   await client.auth.signOut({scope:'local'});
   Object.keys(localStorage).filter(key=>key.startsWith('np_')).forEach(key=>localStorage.removeItem(key));
   user=null;
   status('Tu cuenta y los datos asociados fueron eliminados.');
   window.setTimeout(()=>window.location.replace('./'),900);
  }catch(error){
   status('No se pudo eliminar la cuenta: '+(error.message||'inténtalo nuevamente'),true);
  }finally{busy=false;render();}
 }
 function snapshot(){
  const keys=['np_xp','np_coins','np_level','np_streak','np_sessions','np_best','np_quests','np_skins','np_themes','np_skin','np_theme','np_glvls','np_skills','np_history','np_last_active','np_preferences','np_inky_color','np_inky_expression','np_inky_accessory','np_inky_style','np_inky_name','np_achievement_claims','np_tutorial_seen_focus','np_tutorial_seen_memory','np_tutorial_seen_impulse','np_tutorial_seen_puzzle','np_tutorial_seen_sound','np_tutorial_seen_reaction','np_tutorial_seen_word','np_tutorial_seen_color'];
  const result={};keys.forEach(k=>{const raw=localStorage.getItem(k);if(raw!==null){try{result[k]=JSON.parse(raw);}catch(_){result[k]=raw;}}});
  result._syncedAt=new Date().toISOString();result._app='NeuroPlay';return result;
 }
 function restore(data){
  if(!data||typeof data!=='object')return;
  Object.entries(data).forEach(([key,value])=>{if(key.startsWith('np_')&&key!=='np_schema')localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));});
  if(typeof window.updateUI==='function')window.updateUI();
  if(typeof window.renderAchievements==='function')window.renderAchievements();
 }
 async function sync(mode='merge'){
  if(!client||!user)return status('Inicia sesión para sincronizar.',true);if(busy)return;
  busy=true;render();status('Sincronizando progreso…');
  try{
   const {data,error}=await client.from('np_progress').select('progress,updated_at').eq('user_id',user.id).maybeSingle();
   if(error)throw error;
   const local=snapshot();
   if(data?.progress){
    if(mode==='download'){
     restore(data.progress);
    }else if(mode==='upload'){
     const {error:upsertError}=await client.from('np_progress').upsert({user_id:user.id,schema_version:1,progress:local},{onConflict:'user_id'});if(upsertError)throw upsertError;
    }else if(hasLocalProgress()){
     status('Hay progreso en este dispositivo y un respaldo en la nube. Elige “Guardar en la nube” para subir este dispositivo o “Restaurar respaldo” para descargar el de la nube.');
     return;
    }else{
     restore(data.progress);
    }
   }else{
    const {error:insertError}=await client.from('np_progress').insert({user_id:user.id,schema_version:1,progress:local});if(insertError)throw insertError;
   }
   status('Progreso sincronizado · '+new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}));
  }catch(error){status('Error de sincronización: '+(error.message||'inténtalo nuevamente'),true);}
  finally{busy=false;render();}
 }
 function hasLocalProgress(){return Number(localStorage.getItem('np_sessions')||0)>0||!!localStorage.getItem('np_history');}
 window.npAccountRegister=register;window.npAccountLogin=login;window.npAccountLogout=logout;window.npDeleteAccount=deleteAccount;
 window.npSyncProgress=()=>sync('upload');window.npDownloadProgress=()=>sync('download');
 document.addEventListener('DOMContentLoaded',init);
})();
