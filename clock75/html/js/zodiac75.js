(function(root){
'use strict'
const S=root.EPDResourceStore,B=root.EPDResourceBuilder,A=root.Album75,H=root.Season75
const raw=Uint8Array.from(atob(root.Zodiac75Data),c=>c.charCodeAt(0))
const labels='Thân Dậu Tuất Hợi Tý Sửu Dần Mão Thìn Tỵ Ngọ Mùi'.split(' ')
const part={id:19,type:20,offset:0x66000,size:0xc000,schema:1,flags:0}
const mono=Uint8Array.from(atob(root.Zodiac75BW),c=>c.charCodeAt(0))
const withSun={bw:Uint8Array.from(atob(root.Z75SunBW),c=>c.charCodeAt(0)),color:Uint8Array.from(atob(root.Z75SunColor),c=>c.charCodeAt(0))}
function artwork(ink,sun){return sun?withSun[ink]:ink==='bw'?mono:raw}
function picture(i,ink='color',text='black',sun=false){
 const src=artwork(ink,sun),red=text==='red'?1:0
 if(!Number.isInteger(i)||i< -1||i>11||raw.length!==42124)throw Error('Hãy chọn lại tranh.')
 if(i===-1){
  const all=new Uint8Array(42124+red)
  all.set(src);all.set(raw.subarray(27956),27956+red)
  return all
 }
 const view=new DataView(src.buffer,src.byteOffset),offset=k=>view.getUint16((144*i+k)*2,true)
 const start=offset(0),end=offset(144)
 if(end-start>3042||end>27956||start>=end)throw Error('Tranh chưa đúng kích thước.')
 const dst=new Uint8Array(17500+red),table=new DataView(dst.buffer)
 for(let k=0;k<=144;k++)table.setUint16(k*2,290+offset(k)-start,true)
 dst.set(src.subarray(start,end),290)
 dst.set(raw.subarray(27956),3332+red)
 return dst
}
function extend(b){
 const model=B.decodeCalendar(b)
 if(model.year_max===2050)return b
 if(model.year_min!==2025||model.year_max!==2035)throw Error('Bộ lịch này chưa phù hợp. Hãy cài lại dữ liệu lịch từ trang này.')
 const e=root.LunarExtension75,src=new DataView(b.buffer,b.byteOffset,b.length),dst=new Uint8Array(b.length+165),v=new DataView(dst.buffer)
 let end=src.getUint32(24,true),n=end
 dst.set(b.subarray(0,n));v.setUint16(10,2050,true)
 for(let j=0;j<16;j++){
  const at=16+16*j,start=src.getUint32(at+8,true),len=src.getUint32(at+12,true)
  if(start!==end)throw Error('Bố cục lịch khác bản chuẩn. Chưa ghi dữ liệu.')
  end=start+len;dst.set(b.subarray(start,end),n);v.setUint32(at+8,n,true);n+=len
  const values=j===8?e.months:j===9?e.starts:j===10?e.terms:[]
  for(const k of values)if(j===10)dst[n++]=k;else{v.setUint32(n,k,true);n+=4}
  v.setUint16(at+4,src.getUint16(at+4,true)+values.length,true)
  v.setUint32(at+12,n-v.getUint32(at+8,true),true)
 }
 dst.set(b.subarray(end),n)
 if(dst.length+32>16384||B.decodeCalendar(dst).year_max!==2050)throw Error('Lịch quá lớn. Dữ liệu cũ được giữ nguyên.')
 return dst
}
function layout(parts,sz,info){
 A.layout(parts,sz)
 if(!A.compact(parts))throw Error('Hãy cài bộ tranh bốn mùa trước.')
 if(parts.some(p=>p.id===19))return parts
 if(!info||![0,4].includes(info.code))throw Error('Chưa kiểm tra được album. Chưa ghi dữ liệu.')
 if(!info.code&&info.length+32>49152)throw Error('Ảnh cũ chiếm hơn 48 KB. Hãy sao lưu rồi giảm bớt ảnh trong album Đồng hồ kèm ảnh. Chưa ghi dữ liệu.')
 const next=parts.map(p=>p.id===11?{...p,size:49152}:p).concat(part)
 A.layout(next,sz);A.table(next);return next
}
const $=id=>document.getElementById('z75'+id)
let updatingCalendar=false
const say=s=>{if(updatingCalendar)$('calmsg').textContent=s;$('status').textContent=s;root.addLog?.('12 con giáp · '+s)}
const progress=(n,t,d)=>{$('progress').value=(d??n)/t}
let busy=false
const ready=()=>typeof appVersion!=='undefined'&&[0x7c,0x7d,0x7e].includes(appVersion)&&typeof gattServer!=='undefined'&&gattServer?.connected
$('updateButton').onclick=()=>{
 const panel=document.getElementById('software75Panel')
 const title=panel.querySelector('h3')
 title.tabIndex=-1
 title.focus({preventScroll:true})
 panel.scrollIntoView({block:'center',behavior:'instant'})
}
let lastState=''
function controls(){
 const connected=typeof gattServer!=='undefined'&&gattServer?.connected&&typeof appVersion!=='undefined'&&Number.isInteger(appVersion)
 const preview=!!connected&&appVersion>=0x40&&appVersion<0x7c
 $('upgrade').hidden=!preview
 $('actions').hidden=preview
 const state=connected?String(appVersion):'offline'
 if(state!==lastState){
  lastState=state
  $('progress').value=0
  $('calmsg').textContent=''
  $('status').textContent=ready()?'Chọn mặt đồng hồ và tranh yêu thích.':'Kết nối đồng hồ để áp dụng mặt đã chọn.'
 }
 const legacy=ready()&&appVersion===0x7c
 $('hint').hidden=!legacy
 if(legacy&&$('text').value!=='black'){$('text').value='black';sample()}
 $('text').disabled=legacy||busy
 for(const id of ['face','ink','pick','sun'])$(id).disabled=busy
 for(const btn of $('gallery').children)btn.disabled=busy
 $('extra').hidden=!ready()
 const off=busy||!ready()||!!root.DeviceOperations?.current
 for(const id of ['apply','cal'])$(id).disabled=off
}
async function install(client,check,write,calendar,i,ink=$('ink').value,text=$('text').value,sun=$('sun').checked){
 if(!calendar&&text==='red'&&![0x7d,0x7e].includes(appVersion))throw Error('Hãy cập nhật đồng hồ để chọn chữ đỏ.')
 let parts=await client.partitions();check()
 if(!calendar&&!A.compact(parts)){
  if(!confirm('Cần chuẩn bị bộ tranh bốn mùa trước. Tiếp tục theo các bước sao lưu ảnh trên trang?'))return false
  if(!await H.prepareImages(client,check,write))return false
  check();parts=await client.partitions();check()
 }
 let entered=false
 async function put(bytes,table){
  const p=S.parsePackage(bytes);check();write()
  await client.upload(bytes,(n,t,d)=>{check();progress(n,t,d)},table);check()
  const st=await client.inspect(p.id);check()
  if(st.code||st.crc!==p.crc||st.length!==p.payload.length)throw Error('Chưa xác nhận được dữ liệu. Kết nối lại và thử cùng lựa chọn.')
 }
 try{
  await H.beginMaintenance(client,check);entered=true;check()
  if(JSON.stringify(await client.partitions())!==JSON.stringify(parts))throw Error('Dữ liệu đã thay đổi. Hãy thử lại.')
  if(calendar){
   say('Đang đọc lịch và các sự kiện hiện có…')
   const key='z75cal-v1-'+bleDevice.id,old=await client.inspect(5);check()
   let bytes
   if(!old.code){
    const p=S.parsePackage(await client.readPackage(parts.find(p=>p.id===5),progress));check()
    const data=extend(p.payload)
    if(data===p.payload){localStorage.removeItem(key);return true}
    bytes=B.wrap(5,data,p.revision+1)
    localStorage.setItem(key,btoa(String.fromCharCode(...bytes)))
   }else if(old.code===4&&localStorage.getItem(key)){
    bytes=Uint8Array.from(atob(localStorage.getItem(key)),c=>c.charCodeAt(0))
    const cache=S.parsePackage(bytes)
    if(cache.id!==5||B.decodeCalendar(cache.payload).year_max!==2050)throw Error('Bản lưu lịch không hợp lệ.')
   }else throw Error('Hãy cài tài nguyên đồng hồ trước.')
   say('Đang lưu lịch âm đến 2050…');await put(bytes,parts);localStorage.removeItem(key)
  }else{
   const font=await client.inspect(7);check()
   if(font.code)throw Error('Hãy cài tài nguyên trước.')
   const next=layout(parts,font.length,await client.inspect(11));check()
   if(next!==parts){
    const table=S.parsePackage(await client.readPackage(parts.find(p=>p.id===1)));check()
    say('Đang dành chỗ cho tranh và chữ thư pháp…')
    await put(B.wrap(1,A.table(next),table.revision+1),parts)
    parts=await client.partitions();check()
    if(JSON.stringify(parts)!==JSON.stringify(S.parseTable({id:1,payload:A.table(next)})))throw Error('Chưa xác nhận được chỗ lưu tranh.')
   }
   const data=picture(i,ink,text,sun),st=await client.inspect(19);check()
   if(![0,4].includes(st.code))throw Error('Chưa kiểm tra được tranh. Hãy thử lại.')
   if(st.code||st.length!==data.length||st.crc!==S.crc32(data)){
    say(i===-1?'Đang lưu 12 con giáp và thư pháp…':'Đang lưu tranh '+labels[i]+' và thư pháp…')
    await put(B.wrap(19,data,Math.floor(Date.now()/1000)),parts)
   }
  }
  return true
 }finally{if(entered&&!client.closed){check();await client.request(5);await client.leave();check()}}
}
async function run(cal){
 if(busy||!ready()||root.DeviceOperations?.current)return
 const i=Number($('pick').value),mode=Number($('face').value),device=bleDevice
 updatingCalendar=cal;busy=true;controls();$('progress').value=0;say('Đang kiểm tra dữ liệu…')
 try{
  const ok=await root.ExternalResourceInstaller.countdownOperation((c,k,w)=>install(c,k,w,cal,i))
  if(!ok){say('Đã hủy.');return}
  $('progress').value=1
  if(cal){say('Lịch âm đã có dữ liệu đến hết năm 2050.');return}
  if(device!==bleDevice||!ready()||!await root.sendTimeCommand(mode,mode===16?'Kim con giáp':'Số con giáp'))throw Error('Tranh đã lưu. Hãy kết nối lại rồi bấm Áp dụng để mở mặt.')
  say(i===-1?'Đã chọn tự động đổi tranh vào mùng 1 Tết.':'Đã chọn tranh '+labels[i]+'.')
 }catch(e){say(e.message||String(e))}finally{busy=false;updatingCalendar=false;controls()}
}
root.Zodiac75={controls,layout,extend,picture,install}
function sample(){
 const ctx=$('sample').getContext('2d')
 ctx.clearRect(0,0,264,56);ctx.fillStyle=$('text').value==='red'?'#b71621':'#101010'
 for(const [col,id] of [0,7,21].entries())for(let y=0;y<56;y++)for(let x=0;x<88;x++)
  if(!(raw[27956+616*id+y*11+(x>>3)]&(128>>(x&7))))ctx.fillRect(88*col+x,y,1,1)
}
$('text').onchange=sample;sample()
function gallery(){
 const src=artwork($('ink').value,$('sun').checked)
 $('gallery').replaceChildren()
for(let k=0;k<12;k++){
 const i=(k+4)%12,b=document.createElement('button'),c=document.createElement('canvas')
 if($('pick').options.length<13)$('pick').add(new Option(labels[i],i));b.type='button';b.className='secondary';b.style.cssText='display:grid;justify-items:center;padding:6px;height:auto;background:white;color:#222;border:1px solid #ddd'
 c.width=160;c.height=144;c.style.cssText='width:100%;max-width:116px;height:auto'
 const ctx=c.getContext('2d'),view=new DataView(src.buffer,src.byteOffset)
 for(let y=0;y<144;y++){
  let x=0,k=(i*144+y)*2
  const end=view.getUint16(k+2,true)
  for(let at=view.getUint16(k,true);at<end;at++){
   const v=src[at],n=(v&(v<128?127:63))+1
   if(v>=128){ctx.fillStyle=v<192?'#101010':'#b71621';ctx.fillRect(x,y,n,1)}
   x+=n
  }
 }

 b.append(c,labels[i]);b.onclick=()=>{$('pick').value=String(i);$('pick').onchange()};b.dataset.sign=i;$('gallery').append(b)
}
}
const prefs={color:{sun:false,text:'black'},bw:{sun:true,text:'red'}}
$('sun').onchange=()=>{
 prefs[$('ink').value].sun=$('sun').checked
 gallery();$('pick').onchange()
}
$('text').onchange=()=>{prefs[$('ink').value].text=$('text').value;sample()}
$('ink').onchange=()=>{
 const pref=prefs[$('ink').value]
 $('sun').checked=pref.sun
 $('text').value=ready()&&appVersion===0x7c?'black':pref.text
 sample();gallery();$('pick').onchange()
}
gallery()
$('pick').onchange=()=>{for(const b of $('gallery').children){const on=b.dataset.sign===$('pick').value;b.style.borderColor=on?'#bc1522':'#ddd';b.style.boxShadow=on?'inset 0 0 0 1px #bc1522':'';b.setAttribute('aria-pressed',String(on))}}
$('apply').onclick=()=>run(false);$('cal').onclick=()=>run(true);controls()
})(globalThis)
