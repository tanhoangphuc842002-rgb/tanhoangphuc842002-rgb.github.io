/* Shows the whole screen around the photo being edited: an approximate clock is
   drawn on its own canvas. Never part of the image that is sent to the device. */
(function(root){
 'use strict';
 const $=id=>document.getElementById(id),RED='#ff0000',BLACK='#000000';
 const screen=$('clock-screen'),photo=$('clock-image-canvas'),face=$('clock-screen-face');
 let lastKey='';
 const two=n=>String(n).padStart(2,'0');
 const english=()=>root.EpdWebsiteI18n?.current()==='en';

 function layout(){
  const target=root.getClockImageTarget?.(),art=root.ArtClock,width=photo.width,height=photo.height;
  if(target?.artClock&&art.full()){
   const box=art.corner();return {width,height,box,kind:art.stacked()?'stacked':'corner'};
  }
  // Before a clock is connected the editor assumes the 7.5 inch screen.
  const full=target?.fullWidth||(target?.width===126?212:width*2);
  return {width:Math.max(full,width+1),height,box:{x:width,y:0,width:Math.max(full-width,1),height},kind:'side'};
 }
 function place(canvas,box,all){
  const share={left:box.x/all.width,top:box.y/all.height,width:box.width/all.width,height:box.height/all.height};
  for(const [name,value] of Object.entries(share))canvas.style.setProperty(name,value*100+'%','important');
 }
 function write(ctx,text,x,y,font,color,max){
  ctx.font=font;ctx.fillStyle=color;ctx.fillText(text,x,y,max);
 }
 function draw(all,now){
  const {box,kind}=all,w=box.width,h=box.height,ctx=face.getContext('2d',{willReadFrequently:true});
  const hour=two(now.getHours()),minute=two(now.getMinutes()),date=[two(now.getDate()),two(now.getMonth()+1),now.getFullYear()].join('-');
  const day=(english()?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']:['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'])[now.getDay()];
  face.width=w;face.height=h;
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.textAlign='center';ctx.textBaseline='alphabetic';
  if(kind==='stacked'){
   const font='bold 64px "Times New Roman", Times, serif';
   write(ctx,hour,w/2,55,font,RED,w-6);write(ctx,minute,w/2,117,font,BLACK,w-6);
  }else if(kind==='corner'){
   write(ctx,hour+':'+minute,w/2,h*.55,`bold ${Math.round(h*.5)}px Arial, sans-serif`,BLACK,w-6);
   write(ctx,date,w/2,h*.88,`bold ${Math.max(10,Math.round(h*.22))}px Arial, sans-serif`,RED,w-6);
  }else{
   const u=Math.min(w/102,h/128),y=(h-128*u)/2;
   ctx.fillStyle=BLACK;ctx.fillRect(0,0,Math.max(1,Math.round(u)),h);
   write(ctx,hour+':'+minute,w/2,y+66*u,`${Math.round(40*u)}px Arial, sans-serif`,BLACK,w-8*u);
   write(ctx,date,w/2,y+95*u,`bold ${Math.round(14*u)}px Arial, sans-serif`,RED,w-8*u);
   write(ctx,day,w/2,y+117*u,`bold ${Math.round(14*u)}px Arial, sans-serif`,BLACK,w-8*u);
  }
  // E-paper has no grey: keep the same three colours as the photo.
  const image=ctx.getImageData(0,0,w,h),p=image.data;
  for(let i=0;i<p.length;i+=4){
   const red=p[i]>200&&p[i+1]<140,ink=red||p[i]<140;
   p[i]=ink&&!red?0:255;p[i+1]=p[i+2]=ink?0:255;
  }
  ctx.putImageData(image,0,0);
 }
 function sync(){
  const all=layout(),now=new Date(),b=all.box;
  const key=[all.kind,all.width,all.height,photo.width,photo.height,b.x,b.y,b.width,b.height,Math.floor(now/60000),english()].join();
  if(key===lastKey)return;lastKey=key;
  screen.style.aspectRatio=all.width+' / '+all.height;
  screen.style.width=`min(100%, ${all.width*(all.width<=400?2:1)}px)`;
  place(photo,{x:0,y:0,width:photo.width,height:photo.height},all);place(face,b,all);
  draw(all,now);
 }
 root.ClockScreenPreview={sync};
 sync();setInterval(sync,2000);
})(globalThis);
