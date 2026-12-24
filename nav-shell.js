/* Page shell only: groups the tabs, summarises the connection state and explains
   which actions need a clock. Never sends Bluetooth commands. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('.tab-button[data-tab]')];
const groups=[...document.querySelectorAll('.nav-group[data-nav]')];
const lastTab={};

/* ---------- Groups ---------- */
// Other modules still open tabs by clicking .tab-button, so follow its active class.
function syncNav(){
 const active=tabs.find(tab=>tab.classList.contains('active'))||tabs[0],name=active.dataset.navGroup;
 lastTab[name]=active;document.body.dataset.nav=name;
 for(const group of groups){
  if(group.dataset.nav===name)group.setAttribute('aria-current','true');else group.removeAttribute('aria-current');
 }
 for(const tab of tabs){
  if(tab===active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  tab.classList.toggle('in-group',tab.dataset.navGroup===name);
 }
 syncImageMode(active);
 document.querySelector('.tab-buttons').classList.toggle('single',tabs.filter(tab=>tab.dataset.navGroup===name).length<2);
}

/* ---------- One place for photos ---------- */
// Full screen and Clock and image keep their own editor and transfer; the shell
// shows them as one tab with a switch and hands the chosen photo across.
const IMAGE_TABS=['tab-image','tab-clock-image'],FILE_INPUTS={'tab-image':'image_file','tab-clock-image':'clock-image-file'};
const imageMode=$('image-mode'),imageTab=tabs.find(tab=>tab.dataset.tab==='tab-image');
let lastImageTab='tab-image',photo=null,handingOver=false;
const transferBusy=()=>!!(window.VNTransport?.busy()||window.PhotoAlbumShared?.busy()||window.EpdDfuBusy?.()||(typeof clockImageUploadBusy!=='undefined'&&clockImageUploadBusy));
function syncImageMode(active){
 const name=active.dataset.tab,shown=IMAGE_TABS.includes(name);
 imageTab.classList.toggle('stands-in',shown&&active!==imageTab);
 if(!shown)return;
 if(active!==imageTab)imageTab.setAttribute('aria-current','page');
 lastImageTab=name;
 for(const button of imageMode.children)button.setAttribute('aria-pressed',String(button.dataset.imageTab===name));
 const bar=$(name).querySelector('.tab-header-bar');
 if(imageMode.parentNode!==bar){
  const focused=imageMode.contains(document.activeElement);
  bar.append(imageMode);
  if(focused)imageMode.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
 }
 handOver(name);
}
function handOver(name){
 if(!photo||photo.shownIn.has(name)||transferBusy())return;
 // The photo may have been cleared since; chosen art is never replaced.
 if($(FILE_INPUTS[photo.from]).files[0]!==photo.file||(name==='tab-clock-image'&&window.ArtClock?.selected()))return;
 const input=$(FILE_INPUTS[name]),data=new DataTransfer();
 data.items.add(photo.file);input.files=data.files;photo.shownIn.add(name);
 handingOver=true;try{input.dispatchEvent(new Event('change',{bubbles:true}));}finally{handingOver=false;}
}
for(const name of IMAGE_TABS)$(FILE_INPUTS[name]).addEventListener('change',event=>{
 const file=event.target.files[0];
 if(!handingOver&&file)photo={file,from:name,shownIn:new Set([name])};
});
const openTab=name=>tabs.find(tab=>tab.dataset.tab===name).click();

const navObserver=new MutationObserver(syncNav);
for(const tab of tabs)navObserver.observe(tab,{attributes:true,attributeFilter:['class']});
syncNav();

function openGroup(name){
 const members=tabs.filter(tab=>tab.dataset.navGroup===name&&!tab.hidden);
 (members.includes(lastTab[name])?lastTab[name]:members[0])?.click();
}

/* ---------- Connection state ---------- */
const NEEDS_CLOCK=[
 '#time-setter','.sleep-actions button','#generateBtn','#copyBtn',
 '#vn-check','#vn-save','#vn-face2',
 '#date-mark-read','#date-mark-save','#date-mark-open','#date-mark-recover','#date-mark-clear',
 '#tab-image .studio-action-buttons button','#clock-image-upload-button',
 '#photo-check','#photo-save','#photo-schedule-save','#photo-stop',
 '#photo-slots>div>button:first-of-type','[id^="photo-delete"]',
 '#vn-install','#vn-setup-check','#vn-flash-recover','#vn-recover','#vn-reinstall','#led-probe',
 '#price-send','#legacy-settings button'
].join(',');
const connected=()=>typeof gattServer!=='undefined'&&!!gattServer?.connected;
const message=$('ble-message');let messageTimer=0;
function say(text,needsClock=false){
 clearTimeout(messageTimer);
 message.textContent=text;message.hidden=!text;message.classList.toggle('needs-clock',needsClock);
 if(text)messageTimer=setTimeout(()=>{message.hidden=true;},needsClock?6000:15000);
}
let stateKey='';
function syncState(){
 const on=connected(),known=typeof bleDevice!=='undefined'&&!!bleDevice;
 const oldClock=on&&typeof deviceProtocol!=='undefined'&&deviceProtocol===PROTOCOL_DA14585;
 const pickers=!!(window.ClockFacePicker?.supported?.()&&window.CalendarFacePicker?.supported?.());
 const key=[on,known,oldClock,pickers].join();if(key===stateKey)return;stateKey=key;
 document.body.classList.toggle('is-connected',on);
 $('reconnectbutton').hidden=on||!known;
 $('ble-options').hidden=on;
 // Clocks without a face list still need the plain mode switch.
 $('quick-mode-card').hidden=!on||pickers;
 $('legacy-settings').hidden=on&&!oldClock;
 for(const button of document.querySelectorAll(NEEDS_CLOCK)){
  if(on)button.removeAttribute('aria-disabled');else button.setAttribute('aria-disabled','true');
 }
 if(on&&message.classList.contains('needs-clock'))say('');
}
syncState();setInterval(syncState,500);

/* ---------- Clicks ---------- */
// Capture on window so a running transfer sees the real tab button, not the group.
window.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target:null;if(!target)return;
 const group=target.closest('.nav-group');
 if(group){event.stopImmediatePropagation();openGroup(group.dataset.nav);window.scrollTo(0,0);return;}
 const mode=target.closest('#image-mode button');
 if(mode){if(mode.getAttribute('aria-pressed')!=='true')openTab(mode.dataset.imageTab);return;}
 // Pressing Photos returns to the layout used last; modules calling click() still get full screen.
 if(event.isTrusted&&target.closest('.tab-button')===imageTab&&lastImageTab!=='tab-image'){
  event.preventDefault();event.stopImmediatePropagation();openTab(lastImageTab);return;
 }
 if(!connected()&&target.closest(NEEDS_CLOCK)){
  event.preventDefault();event.stopImmediatePropagation();
  say('Kết nối đồng hồ trước, rồi bấm lại.',true);return;
 }
},true);
window.addEventListener('pointerdown',event=>{
 const options=$('ble-options');
 if(options.open&&!options.contains(event.target))options.open=false;
},true);

const menuButton=$('app-menu-button'),menu=$('app-menu');
menuButton.addEventListener('click',()=>{
 const open=menu.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('ble-options').open){$('ble-options').open=false;$('ble-options').querySelector('summary').focus();}
});

/* ---------- One-line connection bar on phones ---------- */
const summary=$('ble-summary'),details=$('ble-details'),bar=summary.closest('.ble-status-bar');
let openedAt=0;
function toggleDetails(open){
 bar.classList.toggle('is-open',open);summary.setAttribute('aria-expanded',String(open));openedAt=window.scrollY;
}
function syncSummary(){
 const checking=!$('clock-check').hidden&&$('clock-check-retry').hidden?$('clock-check-text').textContent:'';
 const name=$('device-protocol').textContent.replace(/^[^:]*:\s*/,'');
 const volts=/^[\d.]+ V/.exec($('shared-battery-value').textContent)?.[0];
 const text=checking||(!message.hidden&&message.textContent)||[name,volts].filter(Boolean).join(' · ');
 if($('ble-summary-text').textContent!==text)$('ble-summary-text').textContent=text;
}
const summaryObserver=new MutationObserver(syncSummary);
for(const id of ['device-protocol','shared-battery-value','ble-message','clock-check'])
 summaryObserver.observe($(id),{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});
syncSummary();
summary.addEventListener('click',()=>toggleDetails(!bar.classList.contains('is-open')));
$('connectbutton').addEventListener('click',()=>toggleDetails(false));
window.addEventListener('pointerdown',event=>{
 if(bar.classList.contains('is-open')&&!bar.contains(event.target))toggleDetails(false);
},true);
window.addEventListener('scroll',()=>{
 if(bar.classList.contains('is-open')&&Math.abs(window.scrollY-openedAt)>24)toggleDetails(false);
},{passive:true});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&bar.classList.contains('is-open')){toggleDetails(false);summary.focus();}
});

/* ---------- Activity ---------- */
// The full log lives under Device; its latest line stays next to the connection.
new MutationObserver(()=>{
 const lines=$('log').innerText.split('\n').map(line=>line.trim()).filter(Boolean),last=lines[lines.length-1];
 if(last)say(last.replace(/^\d\d:\d\d:\d\d : (> )?/,''));
}).observe($('log'),{childList:true});

/* ---------- Update sections ---------- */
function reveal(fold){if(!fold.open){fold.open=true;fold.scrollIntoView({block:'start'});}}
// The automatic check prepares its package in the .zip section.
new MutationObserver(()=>{if(!$('dfu-start-button').disabled)reveal($('zip-fold'));})
 .observe($('dfu-start-button'),{attributes:true,attributeFilter:['disabled']});
let setupText=$('vn-setup-status').textContent;
new MutationObserver(()=>{
 const text=$('vn-setup-status').textContent,first=!setupText||!connected();setupText=text;
 if(!first&&$('tab-dfu').classList.contains('active'))$('setup-fold').open=true;
}).observe($('vn-setup-status'),{childList:true,characterData:true,subtree:true});
$('vn-go-setup')?.addEventListener('click',()=>{$('setup-fold').open=true;});
})();
