const $ = id => document.getElementById(id);
let profile = null;
function addLog(line) {
  const box = $('log');
  const stamp = new Date().toLocaleTimeString('pl-PL');
  box.textContent = `[${stamp}] ${line}\n` + box.textContent;
}
function showProfile(p) {
  profile = p;
  $('profile').innerHTML = `<div class="avatar">${p.name.slice(0,1).toUpperCase()}</div><div><b>${escapeHtml(p.name)}</b><small>${p.mode === 'microsoft' ? 'KONTO MICROSOFT' : 'PROFIL OFFLINE'}</small></div>`;
  $('accountStatus').textContent = p.mode === 'microsoft' ? 'ZALOGOWANO' : 'OFFLINE';
  $('accountStatus').style.color = '#ff7781';
  $('play').disabled = false;
  $('launchText').textContent = 'GOTOWY DO GRY';
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('ram').addEventListener('input',()=> $('ramValue').textContent = `${$('ram').value} GB`);
$('msLogin').addEventListener('click', async()=>{
  $('msLogin').disabled = true;
  try { const p = await window.gazik.loginMicrosoft(); showProfile(p); addLog(`Zalogowano Microsoft: ${p.name}`); }
  catch(e){ addLog(`Błąd logowania: ${e.message}`); alert(`Logowanie nie powiodło się:\n${e.message}`); }
  finally{$('msLogin').disabled=false;}
});
$('offlineLogin').addEventListener('click', async()=>{
  try { const p = await window.gazik.loginOffline($('nickname').value); showProfile(p); }
  catch(e){alert(e.message);}
});
$('play').addEventListener('click',async()=>{
  if(!profile)return;
  $('play').disabled=true;$('launchText').textContent='URUCHAMIANIE...';
  try { await window.gazik.launchGame({ram:Number($('ram').value)}); addLog('Start instalacji/uruchamiania Minecraft 1.21.4 Fabric.'); }
  catch(e){addLog(`Nie udało się uruchomić: ${e.message}`);alert(`Nie udało się uruchomić gry:\n${e.message}`);$('play').disabled=false;$('launchText').textContent='GOTOWY DO GRY';}
});
$('clearLog').addEventListener('click',()=> $('log').textContent='Dziennik wyczyszczony.');
window.gazik.onLog(addLog);
window.gazik.onProfile(showProfile);
window.gazik.onLaunchState(s=>{ $('launchText').textContent=s.text.toUpperCase(); $('play').disabled=s.busy || !profile; });
window.gazik.onProgress(p=>{ if(p && p.task) addLog(`Postęp: ${p.task}`); });
