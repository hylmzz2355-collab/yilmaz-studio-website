/* Arama ve paylaşım etiketlerini denetler. Çalıştır: node tests/seo-smoke.cjs (ağa bağlanmaz) */
const {readFileSync,existsSync}=require('fs'),assert=require('assert'),path=require('path');
const kok=path.join(__dirname,'..'),oku=f=>readFileSync(path.join(kok,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const meta=(h,k)=>{const m=h.match(new RegExp('<meta (?:name|property)="'+k+'" content="([^"]*)"'));return m&&m[1]};
const ana=oku('index.html'),tr=oku('tr/index.html'),js=oku('assets/site.js');
for(const [ad,h] of [['index',ana],['tr',tr]]){
 const t=h.match(/<title>([^<]*)<\/title>/)[1];
 assert(t.startsWith('Yılmaz Studio Games')&&t.includes("Usta's Legacy"),ad+' başlık');
 assert.equal(meta(h,'og:title'),t);assert.equal(meta(h,'twitter:title'),t);
 for(const k of ['description','og:description','og:url','og:image','og:image:width','twitter:card','twitter:image'])assert(meta(h,k),ad+' '+k);
 assert(existsSync(path.join(kok,meta(h,'og:image').replace('https://yilmazstudio.com/','').split('?')[0])),ad+' paylaşım görseli');
}
const ld=JSON.parse(ana.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.deepEqual(ld['@graph'].map(x=>x['@type']),['WebSite','Organization','VideoGame']);
for(const x of ld['@graph'].slice(0,2))assert(x.name==='Yılmaz Studio'&&x.alternateName.includes('Yılmaz Studio Games'),x['@type']);
assert(js.includes('"'+ana.match(/<title>([^<]*)<\/title>/)[1]+'"'),'site.js ana sayfa başlığı HTML ile aynı');
assert(oku('robots.txt').includes('Sitemap: https://yilmazstudio.com/sitemap.xml'));
assert.equal((oku('sitemap.xml').match(/<loc>/g)||[]).length,3);
assert(meta(oku('404.html'),'robots')==='noindex');
for(const f of ['favicon.ico','assets/favicon-192.png','assets/logo-main-brass.png'])assert(existsSync(path.join(kok,f)),f);
console.log('SEO: basliklar, paylasim etiketleri, yapilandirilmis veri, 404, simge, site haritasi PASS');