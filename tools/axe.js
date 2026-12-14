const {chromium}=require('/opt/node-tools/node_modules/playwright');const {AxeBuilder}=require('/tmp/tools/node_modules/@axe-core/playwright');
const pages=['/','/accompagnement','/creation-applications','/pictoeduc','/contact','/mentions-legales','/confidentialite','/nexiste-pas','/contact?status=success&sujet=application'];
let u0='';(async()=>{const b=await chromium.launch();let total=0;
for(const w of [390,1280]) for(const st of [{},{s:'3'},{c:'high'},{s:'3',c:'high'},{s:'-1'}]){
 const ctx=await b.newContext({viewport:{width:w,height:900}});
 await ctx.addInitScript(st=>{if(st.s)localStorage.setItem('numeduc-text-size',st.s);if(st.c)localStorage.setItem('numeduc-contrast',st.c);},st);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!u0.includes('nexiste'))errs.push(m.text())});
 for(const u of pages){u0=u;await p.goto('http://localhost:8088'+u);await p.waitForTimeout(250);
  const r=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']).analyze();
  const ov=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  const small=await p.evaluate(()=>[...document.querySelectorAll('a.btn,button,.main-nav a,input,select')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5&&e.type!=='checkbox'&&!e.closest('.ne-form__hp')}).map(e=>e.outerHTML.slice(0,60)));
  if(r.violations.length||ov>0||small.length||errs.length){total++;console.log(w,JSON.stringify(st),u,'overflow',ov,r.violations.map(v=>v.id+':'+v.nodes.length+' '+v.nodes[0].target),small.slice(0,3),errs.splice(0))}}
 await ctx.close();}
if(!total)console.log('ALL CLEAN');
const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
for(const u of ['/','/accompagnement','/creation-applications','/contact']){await p.goto('http://localhost:8088'+u);await p.screenshot({path:'/tmp/shot'+u.replace(/\//g,'_')+'-390.png',fullPage:false});}
const p2=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();
for(const u of ['/','/accompagnement','/creation-applications','/contact']){await p2.goto('http://localhost:8088'+u);await p2.screenshot({path:'/tmp/shot'+u.replace(/\//g,'_')+'-1280.png',fullPage:true});}
await b.close();})();
