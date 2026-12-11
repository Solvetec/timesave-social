(() => {
  'use strict';
  const panel=$('tsNotices'), list=$('tsNoticeList'), count=$('tsNoticeCount'), status=$('tsNoticeStatus');
  let session='', generation=0, busy=false, last=0;
  function reset(next){ generation++; session=next; busy=false; last=0; panel.open=false; panel.hidden=!next; list.replaceChildren(); count.textContent='–'; status.textContent='Planungswarnungen werden geladen.'; }
  async function load(force=false){
    const active=auth && !$('appShell').hidden ? auth : '';
    if(active!==session)reset(active);
    if(!active || document.hidden || busy || (!force && Date.now()-last<60000))return;
    busy=true; last=Date.now(); const ticket=generation;
    try{
      const data=await api('/api/planning/notifications');
      if(ticket!==generation || auth!==active || $('appShell').hidden)return;
      list.replaceChildren(); count.textContent=String(data.items.length)+(data.more?'+':'');
      status.textContent=data.items.length?'Diese Hinweise können sich bei der nächsten Hintergrundprüfung ändern.':'Keine gespeicherten Warnungen. Das ist keine Garantie für eine erfolgreiche Veröffentlichung.';
      for(const item of data.items){
        const row=document.createElement('article'); row.className='ts-notice-row';
        const title=document.createElement('strong'); const date=new Date(item.due_at);
        title.textContent=item.platform+' · '+(Number.isNaN(date.getTime())?'Termin unbekannt':date.toLocaleString('de-DE'));
        row.append(title);
        for(const message of item.messages){const p=document.createElement('p');p.textContent=message;row.append(p);}
        list.append(row);
      }
      if(data.more)status.textContent+=' Weitere Hinweise findest du in der Planung.';
    }catch(e){if(ticket===generation && auth===active){list.replaceChildren();count.textContent='–';status.textContent='Hinweise konnten nicht geladen werden. Bitte aktualisieren.';}}
    finally{if(ticket===generation)busy=false;}
  }
  $('tsNoticeRefresh').addEventListener('click',()=>load(true));
  panel.addEventListener('toggle',()=>{if(panel.open)load(true);});
  new MutationObserver(()=>{if($('appShell').hidden){reset('');}else load();}).observe($('appShell'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',()=>load());
  setInterval(load,5000); load();
})();
