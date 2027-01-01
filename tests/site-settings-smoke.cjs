const {readFileSync}=require('fs'), assert=require('assert'),vm=require('vm');
const code=readFileSync(__dirname+'/../assets/app.js','utf8');
const start=code.indexOf('let settings = {}'),end=code.indexOf('// ---------- Galeri ----------',start);
const nodes=new Map();
function node(id){return {id,hidden:false,children:[],dataset:{},textContent:'',href:null,firstChild:null,after(){nodes.set('demo-ready',node('demo-ready'));},remove(){nodes.delete(id);},removeAttribute(k){delete this[k]},append(child){this.children.push(child);this.firstChild=this.children[0]},setAttribute(k,v){this[k]=v}}}
for(const id of ['demo-status','demo-soon','demo-ready-tpl','trailer-box','game-cover'])nodes.set(id,node(id));
nodes.get('demo-ready-tpl').content={cloneNode(){return {}}};
const chip=node('chip'), btn=node('btn'),download=node('download');download.dataset.setting='demo_url';
let lang='en',response={data:[],error:null},calls=0,listener,failReject=false;
const ctx={
 YS:{}, $:id=>nodes.get(id), db:{from(){return {select(){calls++;return failReject?Promise.reject(new Error('disconnected')):Promise.resolve(response)}}}},
 t:(tr,en)=>lang==='tr'?tr:en, isHttps:u=>typeof u==='string'&&u.startsWith('https://'),el:(tag,cls,text)=>Object.assign(node(tag),{className:cls,textContent:text}),applyName(){},setupCountdown(){},mediaUrl:x=>x,
 document:{querySelectorAll(s){return s==='[data-demo-chip]'?[chip]:s==='[data-demo-btn]'?[btn]:s==='a[data-setting]'?[download]:[]},addEventListener(n,fn){if(n==='ys:lang')listener=fn},createElement:n=>node(n)}
};
vm.createContext(ctx);vm.runInContext(code.slice(start,end),ctx);
(async()=>{
 await ctx.loadSettings();assert.equal(ctx.YS.settingsVerified,true);assert.equal(nodes.get('demo-soon').hidden,false);assert.equal(nodes.has('demo-ready'),false);assert.equal(download.hidden,true);
 response={data:[{key:'demo_url',value:'https://example.invalid/test.zip'}],error:null};
 await ctx.loadSettings();assert.equal(nodes.has('demo-ready'),true);assert.equal(download.href,'https://example.invalid/test.zip');assert.equal(chip.textContent,'Demo out now');const c=calls;
 lang='tr';listener();assert.equal(calls,c);assert.equal(btn.textContent,'Demoyu indir');
 response={data:null,error:{message:'offline'}};await ctx.loadSettings();assert.equal(ctx.YS.settingsVerified,false);assert.equal(nodes.get('demo-status').hidden,false);assert.equal(download.href,'https://example.invalid/test.zip');
 response={data:[],error:null};await ctx.loadSettings();assert.equal(nodes.has('demo-ready'),false);assert.equal(download.hidden,true);assert.equal(nodes.get('demo-status').hidden,true);assert.equal(chip.textContent,'Demo: 4 Ocak 2027');
 failReject=true;await ctx.loadSettings();assert.equal(ctx.YS.settingsVerified,false);assert.equal(nodes.get('demo-status').hidden,false);
 console.log('Settings: prelaunch, approved link, language switch without new fetch, API error, withdrawal, rejection PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
