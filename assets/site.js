/* Yılmaz Studio: dil, menü, sayfa geçişi, mini oyun. Veritabanı olmadan da çalışır. */
(function(){
"use strict";
var PAGES=["home","games","mendery","demo","roadmap","news","devlogs","press","business","support","feedback","comments","terms","about","privacy","unsubscribe","account","admin"];
var nv=document.getElementById("nv"),sc=document.getElementById("sc"),bg=document.getElementById("bg");
var YS=window.YS={page:"home"};

var TITLES={games:["Oyunlarımız","Games"],mendery:["Usta's Legacy","Usta's Legacy"],demo:["Demo","Demo"],roadmap:["Yol haritası","Roadmap"],news:["Duyurular","Announcements"],devlogs:["Geliştirme günlükleri","Devlogs"],press:["Basın kiti","Press kit"],business:["İş birliği","Business"],support:["SSS ve destek","FAQ & support"],feedback:["Sorun bildir","Report a bug"],comments:["Yorumlar","Comments"],terms:["Demo koşulları","Demo terms"],about:["Hakkımızda","About"],privacy:["Gizlilik politikası","Privacy policy"],account:["Hesabım","My account"]};
var GAME_TITLE=["Usta's Legacy | Antika Temizleme ve Tamir Oyunu – Yılmaz Studio","Usta's Legacy | Cozy Antique Restoration Game – Yılmaz Studio"];
var HOME_TITLE=["Yılmaz Studio Games | Usta's Legacy, Antika Temizleme ve Tamir Oyunu","Yılmaz Studio Games | Usta's Legacy, a Cozy Antique Restoration Game"];
var HOME_DESC=["Yılmaz Studio (Yılmaz Studio Games) sakin, özenli oyunlar geliştiren bağımsız bir oyun stüdyosu. İlk oyunumuz Usta's Legacy: dedenin dükkânında antikaları temizle ve onar. Ücretsiz Windows demosu 4 Ocak 2027'de.","Yılmaz Studio (Yılmaz Studio Games) is an indie game studio making calm, careful games. Our first game is Usta's Legacy: clean, restore and repair antiques in your grandfather’s shop. Free Windows demo planned for January 4, 2027."];
var DESC=["Dedenin antika tamir dükkânını devral. Eşyaları temizle ve onar; Usta's Legacy sakin bir birinci şahıs restorasyon oyunu.","Inherit your grandfather’s antique repair shop. Clean and repair treasured objects in Usta's Legacy, a cozy first-person restoration game."];
var DEMO_DESC=["Usta's Legacy Windows demosu: 7 seviye, 16 iş, Türkçe ve İngilizce. Hedef çıkış: 4 Ocak 2027.","Usta's Legacy Windows demo: 7 levels, 16 jobs, Turkish and English. Planned release: January 4, 2027."];
function title(){
 var en=document.documentElement.lang==="en",i=en?1:0,x=TITLES[YS.page],home=YS.page==="home",main=YS.page==="mendery",demo=YS.page==="demo";
 var name=home?HOME_TITLE[i]:main?GAME_TITLE[i]:demo?(en?"Usta's Legacy | Free Windows Demo – Yılmaz Studio":"Usta's Legacy | Ücretsiz Windows Demosu – Yılmaz Studio"):(x?x[i]:"Usta's Legacy")+" | Yılmaz Studio";
 var desc=home?HOME_DESC[i]:demo?DEMO_DESC[i]:DESC[i];
 document.title=name;
 [["meta[name=description]",desc],["meta[property='og:title']",name],["meta[property='og:description']",desc],["meta[name='twitter:title']",name],["meta[name='twitter:description']",desc],["meta[property='og:locale']",en?"en_US":"tr_TR"],["meta[property='og:locale:alternate']",en?"tr_TR":"en_US"],["meta[property='og:image:alt']",en?"Usta's Legacy antique repair shop on an evening street":"Usta's Legacy oyunundan akşam sokağında antika dükkânı"]].forEach(function(pair){var m=document.querySelector(pair[0]);if(m)m.content=pair[1]});
}
/* data-aria-*, data-ph-*, data-tr/en: içine etiket konamayan yazılar tek dilde */
function attrs(l,kok){(kok||document).querySelectorAll("[data-aria-tr]").forEach(function(e){e.setAttribute("aria-label",e.getAttribute("data-aria-"+l))});(kok||document).querySelectorAll("[data-ph-tr]").forEach(function(e){e.placeholder=e.getAttribute("data-ph-"+l)});(kok||document).querySelectorAll("option[data-tr]").forEach(function(e){e.textContent=e.getAttribute("data-"+l)})}
function lang(l,secti){document.documentElement.lang=l;attrs(l);title();document.querySelectorAll("img[data-alt-tr]").forEach(function(i){i.alt=l==="tr"?i.dataset.altTr:i.dataset.altEn});document.querySelectorAll(".lang [data-l]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.l===l))});var ln=document.getElementById("lang-name");if(ln)ln.textContent=l==="tr"?"Türkçe":"English";if(secti)try{localStorage.setItem("ys_lang",l)}catch(e){}document.dispatchEvent(new CustomEvent("ys:lang",{detail:l}))}
/* Oyundan kareler: oyun sayfası ve basın kiti aynı listeyi kullanır */
var SHOTS=[["dukkan-disaridan","Akşam sokağında dükkân","The shop on an evening street"],["dukkan-ici","Dükkânın içi","Inside the shop"],["tezgah","Tezgâhta bir müşteri","A customer at the counter"],["kalan-kir","Kalan kiri gösteren temizlik","Cleaning, with the remaining dirt marked"],["once-sonra","Önce ve sonra fotoğrafı","The before and after photo"],["yukseltmeler","Dükkân defterinde yükseltmeler","Upgrades in the shop ledger"]];
document.querySelectorAll("[data-shots]").forEach(function(box){SHOTS.forEach(function(s){var src="assets/mendery-"+s[0]+".webp?v=5",f=document.createElement("figure"),b=document.createElement("button"),i=new Image(),c=document.createElement("figcaption");
b.type="button";b.dataset.zoom="";i.src=src;i.width=1600;i.height=900;i.loading="lazy";i.dataset.altTr=s[1];i.dataset.altEn=s[2];b.appendChild(i);
[["tr",s[1]],["en",s[2]]].forEach(function(x){var e=document.createElement("span");e.lang=x[0];e.textContent=x[1];c.appendChild(e)});f.append(b,c);
if(box.dataset.shots==="dl"){var a=document.createElement("a");a.className="dl";a.href=src;a.download="";a.dataset.download="art-"+s[0];a.innerHTML='<span lang="tr">İndir (WebP)</span><span lang="en">Download (WebP)</span>';f.appendChild(a)}
box.appendChild(f)})});
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-zoom]");if(b){var i=b.querySelector("img");YS.lightbox(i.src,i.alt)}});
lang(document.documentElement.lang==="tr"?"tr":"en");
(function(){var btn=document.getElementById("lang-btn"),menu=document.getElementById("lang-menu");if(!btn||!menu)return;function show(o){menu.hidden=!o;btn.setAttribute("aria-expanded",String(o))}btn.onclick=function(e){e.stopPropagation();show(menu.hidden)};document.addEventListener("click",function(e){if(!menu.hidden&&!menu.contains(e.target))show(false)});document.addEventListener("keydown",function(e){if(e.key==="Escape")show(false)});menu.querySelectorAll("[data-l]").forEach(function(b){b.onclick=function(){lang(b.dataset.l,true);show(false);btn.focus()}})})();
YS.t=function(tr,en){return document.documentElement.lang==="en"?en:tr};

function menu(o){nv.classList.toggle("open",o);sc.classList.toggle("show",o);bg.setAttribute("aria-expanded",String(o))}
bg.onclick=function(){menu(!nv.classList.contains("open"))};sc.onclick=function(){menu(false)};

YS.params=function(){var raw=(location.hash||"").slice(1),o={};raw.split("&").slice(1).forEach(function(p){var i=p.indexOf("=");if(i>0)o[decodeURIComponent(p.slice(0,i))]=decodeURIComponent(p.slice(i+1))});return o};
function route(){var raw=(location.hash||"#home").slice(1);
var h=raw.indexOf("access_token=")>=0||raw.indexOf("type=signup")>=0||raw.indexOf("type=recovery")>=0?"account":raw.split("&")[0];
if(h==="play"){location.replace("#home");return}
/* oyunun eski sayfa adresleri */
if(/^game(-|$)/.test(h)){location.replace("#mendery");return}
if(h==="cookies")h="privacy";
if(PAGES.indexOf(h)<0)h="home";
var changed=h!==YS.page||!YS.routed;YS.page=h;YS.routed=true;
document.querySelectorAll(".page").forEach(function(p){p.classList.toggle("on",p.id==="p-"+h)});
document.querySelectorAll("nav a,.topnav a").forEach(function(a){a.classList.toggle("on",a.getAttribute("href")==="#"+h)});
menu(false);title();if(changed)window.scrollTo(0,0);
document.dispatchEvent(new CustomEvent("ys:route",{detail:h}));}
addEventListener("hashchange",route);

YS.gameName=function(){var e=document.querySelector("[data-game]");return e?e.textContent:"Yılmaz Studio"};
YS.setGameName=function(n){document.querySelectorAll("[data-game]").forEach(function(e){e.textContent=n})};
YS.toast=function(msg){var d=document.createElement("div");d.className="toast";d.setAttribute("role","status");d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},3500)};

/* Bülten formlarını şablondan kopyala */
var tpl=document.getElementById("nl-tpl");
document.querySelectorAll("[data-nl]").forEach(function(box){box.appendChild(tpl.content.cloneNode(true))});
attrs(document.documentElement.lang);
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-to-nl]");if(!a)return;e.preventDefault();var n=document.getElementById("demo-nl");n.scrollIntoView({block:"center"});var i=n.querySelector("input[type=email]");if(i)i.focus({preventScroll:true})});

/* İlk sayfa hazır olduğunda kaldır; veritabanı ve fontları bekletme. CSS de kısa bir geri dönüş sağlar. */
YS.ready=function(){var y=document.getElementById("yl");if(!y||y.dataset.git)return;y.dataset.git="1";y.classList.add("git");setTimeout(function(){y.remove()},500)};
setTimeout(YS.ready,1000);
/* app.js veya bağlantı gecikirse indirme bilgisinin doğrulanmadığını açıkça belirt. */
setTimeout(function(){var s=document.getElementById("demo-status");if(s&&!YS.settingsVerified)s.hidden=false},4000);

/* Çerez bilgisi: onay gerektiren çerez yok, yalnız bilgi verilir */
(function(){var c=document.getElementById("cerez"),ok=false;try{ok=localStorage.getItem("ys_cerez")==="1"}catch(e){}if(!c||ok)return;c.hidden=false;document.getElementById("cerez-ok").onclick=function(){c.hidden=true;try{localStorage.setItem("ys_cerez","1")}catch(e){}}})();

/* Giriş yapınca geri dönülecek sayfa (bir saat geçerli) */
YS.next=function(p){try{localStorage.setItem("ys_next",p+"|"+Date.now())}catch(e){}location.hash="#account"};
YS.takeNext=function(){try{var v=(localStorage.getItem("ys_next")||"").split("|");localStorage.removeItem("ys_next");if(PAGES.indexOf(v[0])>=0&&Date.now()-v[1]<36e5)return v[0]}catch(e){}return null};
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-return]");if(a){e.preventDefault();YS.next(a.dataset.return)}});

/* Önce/sonra kaydırıcısı: görsel adresleri gelince kurulur */
YS.beforeAfter=function(beforeUrl,afterUrl){
document.querySelectorAll("[data-ba]").forEach(function(box){box.textContent="";
var w=document.createElement("div");w.className="ba";
var a=new Image();a.src=beforeUrl;a.alt=YS.t("Temizlemeden önce","Before cleaning");a.loading="lazy";
var b=new Image();b.src=afterUrl;b.alt=YS.t("Temizledikten sonra","After cleaning");b.className="after";b.loading="lazy";
var line=document.createElement("div");line.className="line";
var t1=document.createElement("span");t1.className="tag l";t1.textContent=YS.t("Önce","Before");
var t2=document.createElement("span");t2.className="tag r";t2.textContent=YS.t("Sonra","After");
var r=document.createElement("input");r.type="range";r.min="0";r.max="100";r.value="50";r.setAttribute("aria-label",YS.t("Önce ve sonra karşılaştırması","Before and after comparison"));
r.oninput=function(){w.style.setProperty("--cut",r.value+"%")};
w.append(a,b,line,t1,t2,r);box.appendChild(w)});
document.querySelectorAll("#ba-home,#ba-game").forEach(function(s){s.hidden=false})};
document.querySelectorAll("[data-wipe]").forEach(function(box){box.className="ba tall";
function tag(cls,tr,en){var t=document.createElement("span");t.className="tag "+cls;[["tr",tr],["en",en]].forEach(function(x){var e=document.createElement("span");e.lang=x[0];e.textContent=x[1];t.appendChild(e)});return t}
var line=document.createElement("div");line.className="line";
var r=document.createElement("input");r.type="range";r.min="0";r.max="100";r.value="50";r.dataset.ariaTr="Önce ve sonra karşılaştırması";r.dataset.ariaEn="Before and after comparison";r.setAttribute("aria-label",YS.t(r.dataset.ariaTr,r.dataset.ariaEn));
r.oninput=function(){box.style.setProperty("--cut",r.value+"%")};
box.append(line,tag("l","Önce","Before"),tag("r","Sonra","After"),r)});

/* Görsel büyütme */
YS.lightbox=function(src,alt){var d=document.createElement("div");d.className="lb";d.tabIndex=-1;var i=new Image();i.src=src;i.alt=alt||"";d.appendChild(i);d.onclick=function(){d.remove()};d.onkeydown=function(e){if(e.key==="Escape")d.remove()};document.body.appendChild(d);d.focus()};

/* ---------- Mini temizlik oyunu ---------- */
var MG={ready:false,init:function(){if(this.ready)return;this.ready=true;setup()}};
YS.mg=MG;
function setup(){
var cv=document.getElementById("mg");if(!cv||!cv.getContext)return;
var W=cv.width,H=cv.height,ctx=cv.getContext("2d");
var base=document.createElement("canvas"),mud=document.createElement("canvas"),rust=document.createElement("canvas");
[base,mud,rust].forEach(function(c){c.width=W;c.height=H});
var bx=base.getContext("2d"),mx=mud.getContext("2d"),rx=rust.getContext("2d");
var CX=W/2,CY=H/2+28,R=165;
var tool="brush",down=false,last=null,started=false,done=false,mask=[],t0=0,dirty=true;

function rnd(seed){return function(){seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
function drawBase(){
var g=bx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#7a5434");g.addColorStop(1,"#4e3420");bx.fillStyle=g;bx.fillRect(0,0,W,H);
var r=rnd(7);bx.strokeStyle="rgba(40,24,12,.25)";bx.lineWidth=1.5;
for(var i=0;i<26;i++){var y=r()*H;bx.beginPath();bx.moveTo(0,y);for(var x=0;x<=W;x+=40)bx.lineTo(x,y+Math.sin(x/90+i)*6);bx.stroke()}
// zincir
bx.strokeStyle="#b48a3a";bx.lineWidth=5;for(var k=0;k<9;k++){bx.beginPath();bx.ellipse(CX+70+k*26,CY-R-62+k*4,11,7,0.3,0,Math.PI*2);bx.stroke()}
// kurma tacı
var cg=bx.createLinearGradient(CX-22,0,CX+22,0);cg.addColorStop(0,"#8a6a26");cg.addColorStop(.5,"#f4d58d");cg.addColorStop(1,"#8a6a26");
bx.fillStyle=cg;bx.fillRect(CX-20,CY-R-36,40,30);bx.fillRect(CX-10,CY-R-52,20,18);
bx.beginPath();bx.arc(CX,CY-R-58,14,0,Math.PI*2);bx.lineWidth=6;bx.strokeStyle="#c9a14a";bx.stroke();
// kasa
var rg=bx.createRadialGradient(CX-50,CY-60,20,CX,CY,R);rg.addColorStop(0,"#fbe6a8");rg.addColorStop(.55,"#d6ad55");rg.addColorStop(1,"#8a6a26");
bx.fillStyle=rg;bx.beginPath();bx.arc(CX,CY,R,0,Math.PI*2);bx.fill();
bx.lineWidth=4;bx.strokeStyle="#6e521c";bx.stroke();
// kadran
bx.fillStyle="#f8f1de";bx.beginPath();bx.arc(CX,CY,R-26,0,Math.PI*2);bx.fill();bx.lineWidth=2;bx.strokeStyle="#9c7a34";bx.stroke();
bx.fillStyle="#2a2118";bx.textAlign="center";bx.textBaseline="middle";
var nums=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
for(var n=0;n<12;n++){var a=n/12*Math.PI*2-Math.PI/2;
bx.font=(n%3===0?"700 26px":"600 18px")+" Fraunces, Georgia, serif";bx.fillText(nums[n],CX+Math.cos(a)*(R-56),CY+Math.sin(a)*(R-56));
for(var m=0;m<5;m++){var b=a+m/60*Math.PI*2;bx.beginPath();bx.moveTo(CX+Math.cos(b)*(R-30),CY+Math.sin(b)*(R-30));bx.lineTo(CX+Math.cos(b)*(R-(m?36:42)),CY+Math.sin(b)*(R-(m?36:42)));bx.lineWidth=m?1:2.5;bx.strokeStyle="#2a2118";bx.stroke()}}
bx.font="italic 600 15px Fraunces, Georgia, serif";bx.fillStyle="#6e521c";bx.fillText("Salih Usta",CX,CY+52);bx.font="600 11px Manrope, sans-serif";bx.fillText("1958",CX,CY+70);
// akrep, yelkovan
function hand(ang,len,w){bx.save();bx.translate(CX,CY);bx.rotate(ang);bx.beginPath();bx.moveTo(-w,10);bx.lineTo(0,-len);bx.lineTo(w,10);bx.closePath();bx.fillStyle="#1d1712";bx.fill();bx.restore()}
hand(-0.55,R-90,5);hand(1.7,R-58,3.5);bx.beginPath();bx.arc(CX,CY,7,0,Math.PI*2);bx.fillStyle="#b48a3a";bx.fill();
// cam parlaması
bx.save();bx.beginPath();bx.arc(CX,CY,R-26,0,Math.PI*2);bx.clip();var hg=bx.createLinearGradient(CX-R,CY-R,CX,CY);hg.addColorStop(0,"rgba(255,255,255,.55)");hg.addColorStop(1,"rgba(255,255,255,0)");bx.fillStyle=hg;bx.beginPath();bx.ellipse(CX-40,CY-60,120,60,-0.6,0,Math.PI*2);bx.fill();bx.restore()}

function itemPath(c){c.beginPath();c.arc(CX,CY,R+4,0,Math.PI*2);c.rect(CX-24,CY-R-40,48,40);c.moveTo(CX+16,CY-R-58);c.arc(CX,CY-R-58,18,0,Math.PI*2)}
function drawDirt(){
mx.clearRect(0,0,W,H);rx.clearRect(0,0,W,H);var r=rnd(42);
mx.save();itemPath(mx);mx.clip();
mx.fillStyle="#5a4029";mx.fillRect(0,0,W,H);var mg2=mx.createRadialGradient(CX-40,CY-50,10,CX,CY,R+40);mg2.addColorStop(0,"rgba(140,108,72,.55)");mg2.addColorStop(1,"rgba(40,26,14,.6)");mx.fillStyle=mg2;mx.fillRect(0,0,W,H);
for(var i=0;i<260;i++){mx.fillStyle="rgba("+(70+r()*50|0)+","+(48+r()*34|0)+","+(26+r()*20|0)+","+(.35+r()*.5)+")";mx.beginPath();mx.arc(r()*W,r()*H,4+r()*26,0,Math.PI*2);mx.fill()}
for(var j=0;j<900;j++){mx.fillStyle="rgba(200,180,150,"+(r()*.35)+")";mx.fillRect(r()*W,r()*H,2,2)}
mx.restore();
rx.save();itemPath(rx);rx.clip();
for(var k=0;k<11;k++){var a=r()*Math.PI*2,d=r()*(R-10),x=CX+Math.cos(a)*d,y=CY+Math.sin(a)*d,s=16+r()*30;
var g=rx.createRadialGradient(x,y,2,x,y,s);g.addColorStop(0,"rgba(122,56,20,.97)");g.addColorStop(.7,"rgba(150,76,28,.85)");g.addColorStop(1,"rgba(150,76,28,0)");rx.fillStyle=g;rx.beginPath();rx.arc(x,y,s,0,Math.PI*2);rx.fill()}
rx.restore();
var md=mx.getImageData(0,0,W,H).data,rd=rx.getImageData(0,0,W,H).data;mask=[];
for(var yy=0;yy<H;yy+=5)for(var xx=0;xx<W;xx+=5){var idx=(yy*W+xx)*4+3;if(md[idx]>40||rd[idx]>40)mask.push(idx)}}

function render(){ctx.drawImage(base,0,0);ctx.drawImage(rust,0,0);ctx.drawImage(mud,0,0)}
function scrub(c,x,y,rad,str){c.save();c.globalCompositeOperation="destination-out";var g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,"rgba(0,0,0,"+str+")");g.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=g;c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill();c.restore()}
function stroke(x,y){var rad=tool==="brush"?46:22;
var pts=[[x,y]];if(last){var dx=x-last[0],dy=y-last[1],dist=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(dist/(rad/3)));pts=[];for(var i=1;i<=steps;i++)pts.push([last[0]+dx*i/steps,last[1]+dy*i/steps])}
pts.forEach(function(p){if(tool==="brush"){scrub(mx,p[0],p[1],rad,.55)}else{scrub(rx,p[0],p[1],rad,.6);scrub(mx,p[0],p[1],rad,.6)}});
last=[x,y];dirty=true}
var pctEl=document.getElementById("mg-pct"),bar=document.getElementById("mg-bar"),msg=document.getElementById("mg-msg");
function measure(){if(!mask.length)return 0;var md=mx.getImageData(0,0,W,H).data,rd=rx.getImageData(0,0,W,H).data,c=0,mudLeft=0;
for(var i=0;i<mask.length;i++){var k=mask[i];if(md[k]<30&&rd[k]<30)c++;if(md[k]>=30)mudLeft++}
return {p:c/mask.length,mud:mudLeft/mask.length}}
var lastMeasure=0;
function update(force){var now=Date.now();if(!force&&now-lastMeasure<220)return;lastMeasure=now;var m=measure(),pc=Math.min(100,Math.floor(m.p*100));
pctEl.textContent=pc+"%";bar.style.width=pc+"%";
if(!done&&tool==="brush"&&m.mud<0.12&&m.p<0.9)msg.textContent=YS.t("Çamur gitti. Kalan pas lekeleri için detay bezine geç.","The mud is gone. Switch to the detail cloth for the rust spots.");
if(!done&&m.p>=0.96)finish()}
function finish(){done=true;mx.clearRect(0,0,W,H);rx.clearRect(0,0,W,H);dirty=true;pctEl.textContent="100%";bar.style.width="100%";
var secs=Math.round((Date.now()-t0)/1000);msg.textContent=YS.t("Saat "+secs+" saniyede parladı.","The watch shone in "+secs+" seconds.");
document.getElementById("mg-done").hidden=false;document.dispatchEvent(new CustomEvent("ys:track",{detail:["event","minigame_done"]}))}
function pos(e){var r=cv.getBoundingClientRect();return[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
cv.addEventListener("pointerdown",function(e){if(done)return;down=true;last=null;cv.setPointerCapture(e.pointerId);if(!started){started=true;t0=Date.now();document.dispatchEvent(new CustomEvent("ys:track",{detail:["event","minigame_start"]}))}var p=pos(e);stroke(p[0],p[1])});
cv.addEventListener("pointermove",function(e){if(!down||done)return;var p=pos(e);stroke(p[0],p[1]);update(false)});
function up(){if(!down)return;down=false;last=null;update(true)}
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
document.querySelectorAll(".tool").forEach(function(b){b.onclick=function(){tool=b.dataset.tool;document.querySelectorAll(".tool").forEach(function(o){o.setAttribute("aria-pressed",String(o===b))})}});
document.getElementById("mg-reset").onclick=function(){done=false;started=false;drawDirt();dirty=true;document.getElementById("mg-done").hidden=true;msg.textContent="";update(true)};
(function loop(){if(dirty){render();dirty=false}requestAnimationFrame(loop)})();
var go=function(){drawBase();drawDirt();dirty=true;update(true)};
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(go);else go();
}

route();
YS.ready();
})();
