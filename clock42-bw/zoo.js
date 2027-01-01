'use strict';
(()=>{
 const select=$('zodiacAge'), note=$('zodiacNote'), remove=$('zodiacRemove');
 const faces=[...document.querySelectorAll('[data-zoo]')];
 let flags, previous;
 const show=t=>note.textContent=t;
 function previews(){
  for(const el of faces)el.querySelector('img').src='previews/zoo-'+(20+3*Number(select.value)+Number(el.dataset.zoo))+'.png';
 }
 select.onchange=previews;
 window.zooAlbum=f=>{
  flags=f;
  show(f&128?'Đã cài 12 con giáp ở ô ảnh 3. Chọn tuổi rồi bấm một mẫu để hiển thị.':f&8?'Ô ảnh 3 đang có ảnh. Nếu muốn dùng bộ con giáp, hãy giữ bản gốc và tự xóa ảnh 3 trong album.':'Lần chọn mẫu đầu tiên sẽ hỏi trước khi cài bộ tranh vào ô ảnh 3.');
  window.zooControls();
 };
 window.zooControls=()=>{
  const ok=gatt?.connected&&[240,241,242].includes(firmware);
  if(!ok){flags=undefined;previous=undefined;show('Kết nối đồng hồ 4.2 đen trắng v1.08 trở lên để sử dụng.');}
  const ready=ok&&cap?.ready&&cap.crc===Font420Bundle.crc32;
  if(ok&&!ready)show('Vào Cài đặt → Cài chữ và mặt đồng hồ → Cài vào đồng hồ để dùng bộ mới.');
  if(ok&&previous!==currentMode){
   previous=currentMode;
   if(currentMode>=20&&currentMode<=58){select.value=String(Math.floor((currentMode-20)/3));previews();}
  }
  select.disabled=busy;
  remove.disabled=busy||!ok||!(flags&128);
  remove.hidden=!(flags&128);
  for(const el of faces){
   el.disabled=busy||!ready||!!(flags&8);
   el.setAttribute('aria-current',String(!!ok&&currentMode===20+3*Number(select.value)+Number(el.dataset.zoo)));
  }
 };
 async function state(){
  const data=await request(126,Uint8Array.of(1));
  if(data.length!==18)throw Error('Chưa xác định được ô ảnh 3.');
  window.zooAlbum(data[5]);return data[5];
 }
 function run(job){return action(async()=>{
  const token=session;
  function check(){if(token!==session||!gatt?.connected||![240,241,242].includes(firmware))throw Error('Vui lòng kết nối lại đồng hồ v1.08.');}
  try{check();await job(check);}
  catch(e){if(token===session)show(customerError(e));throw e;}
 });}
 for(const el of faces)el.onclick=()=>run(async check=>{
  const mode=20+3*Number(select.value)+Number(el.dataset.zoo);
  const f=await state();check();
  if(f&8)return;
  if(!(f&128)){
   if(!siteConfirm('Cài 12 con giáp vào ô ảnh 3? Ô này sẽ dành cho bộ tranh đến khi bạn gỡ bộ. Ảnh 1 và 2 được giữ nguyên.'))return;
   show('Đang chuẩn bị ô ảnh 3…');
   await ensureSceneSamples();check();await window.prepareZooThird();check();
   const data=Uint8Array.from(atob(window.zooPack),c=>c.charCodeAt(0));
   if(data.length!==23040||crc32(data)!==window.zooCRC)throw Error('Bộ tranh không đầy đủ.');
   await writeSavedObject(137,data,(n,total)=>show('Đang cài bộ tranh · '+Math.floor(n*100/total)+'%'));
   check();if(!((await state())&128))throw Error('Chưa xác nhận được bộ tranh.');
   await window.album42Ready();check();
  }
  show('Đang chuyển mặt đồng hồ…');await sync(mode);show('Đã hiển thị '+siteOriginal(el)+' · '+siteOriginal(select.selectedOptions[0]));status('Đã chuyển mặt con giáp.');
 });
 remove.onclick=()=>run(async check=>{
  if(!((await state())&128)||!siteConfirm('Gỡ 12 con giáp để dùng lại ô ảnh 3? Nếu đang dùng mặt con giáp, đồng hồ sẽ về Kim lịch tháng.'))return;
  check();if(currentMode==null||(currentMode>=20&&currentMode<=58))await sync(18);
  check();await request(140);check();await window.album42Ready();if((await state())&128)throw Error('Chưa gỡ được bộ tranh.');
 });
 previews();window.zooControls();
})();
