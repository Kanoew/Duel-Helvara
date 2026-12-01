/* Synchronisation de la sauvegarde entre deux appareils (1er décembre 2026) : node outils/tests-synchro.js
   Faux Supabase (requêtes PostgREST réelles de vendor/supabase.js, interceptées et servies par Node : rien ne part vers la vraie base),
   deux navigateurs isolés (« tel » et « pc ») sur le même compte. Coupures réseau, réponse perdue, conflit pendant une partie,
   course au démarrage, déconnexion. Captures (fenêtre de choix, journal) dans le dossier temporaire du système.
   À relancer après toute modification de la sauvegarde (save, flush, initStore, cloud.js). Environ 1 minute. */
let chromium; try{ ({chromium}=require('playwright')); }catch(e){ ({chromium}=require('/opt/node-tools/node_modules/playwright')); }
const http=require('http'), fs=require('fs'), path=require('path'), os=require('os');
const ROOT=path.join(__dirname,'..'), SB='https://ehjtyfmbbhzgesxthkdg.supabase.co', UID='11111111-2222-3333-4444-555555555555';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.json':'application/json','.png':'image/png','.mp3':'audio/mpeg','.woff2':'font/woff2','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{ let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0])); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'}); r.end(d); }); });
let db=null; const log=[]; let fails=0, passes=0;
function ok(name,cond,extra){ if(cond){passes++;console.log('  ✓',name);} else {fails++;console.log('  ✗',name,extra!==undefined?JSON.stringify(extra):'');} }
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:UID,role:'authenticated',exp:4102444800,aud:'authenticated'})+'.sig';
const SESSION={access_token:JWT,token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'r',user:{id:UID,aud:'authenticated',role:'authenticated',identities:[],is_anonymous:true,app_metadata:{},user_metadata:{}}};
/* filtres PostgREST */
function rows(u){ const p=new URL(u).searchParams; let ok=db!==null; for(const [k,v] of p){ if(k==='select') continue; if(k==='user_id') ok=ok&&v==='eq.'+UID; else if(k==='data->>at') ok=ok&&db&&v==='eq.'+String(db.data.at); } return ok; }
async function handle(route, dev){
  const req=route.request(), u=req.url(), m=req.method(), sel=new URL(u).searchParams.get('select');
  const J=(s,b,h)=>route.fulfill({status:s,contentType:'application/json',headers:h||{},body:b===undefined?'':JSON.stringify(b)});
  if(dev.offline) return route.abort('internetdisconnected');
  if(u.includes('/auth/v1/')) return J(200,SESSION.user);
  if(u.includes('/rest/v1/rpc/')){ const fn=u.split('/rpc/')[1].split('?')[0]; return J(200, fn==='board_top'?[]:fn==='board_submit'?{ok:true}:null); }
  if(u.includes('/rest/v1/board')) return J(201);
  if(!u.includes('/rest/v1/saves')) return J(200,null);
  log.push(dev.name+' '+m+' '+decodeURIComponent(u.split('/rest/v1/')[1]));
  const single=(req.headers()['accept']||'').includes('vnd.pgrst.object');
  if(m==='GET'){ const hit=rows(u); const one=hit?(sel==='data'?{data:db.data}:sel==='at:data->at'?{at:db.data.at}:null):null;
    if(single) return hit?J(200,one):J(406,{code:'PGRST116',message:'0 rows'}); return J(200,hit?[one]:[]); }
  const body=req.postDataJSON();
  if(m==='PATCH'){ const hit=rows(u); if(hit){ db={data:body.data}; dev.patched=(dev.patched||0)+1; if(dev.loseNext){ dev.loseNext=false; return route.abort('connectionreset'); } } return J(200,hit?[{user_id:UID}]:[]); }
  if(m==='POST'){ const prefer=req.headers()['prefer']||''; if(prefer.includes('merge-duplicates')){ db={data:body.data}; return J(201); }
    if(db) return J(409,{code:'23505',message:'duplicate key'}); db={data:body.data}; return J(201); }
  return J(405,{});
}
async function device(browser,name){
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',bypassCSP:true});
  const dev={name,ctx,offline:false};
  await ctx.addInitScript(s=>{ try{ localStorage.setItem('sb-ehjtyfmbbhzgesxthkdg-auth-token',s); localStorage.setItem('duel-helvara-lang','fr'); window.__k0=['duel-helvara-sync-log','duel-helvara-save-backup','duel-helvara-save-base','duel-helvara-save-v1'].map(k=>localStorage.getItem(k)); }catch(e){} }, JSON.stringify(SESSION));
  await ctx.route(SB+'/**', r=>handle(r,dev));
  await ctx.routeWebSocket(/supabase\.co/, ws=>{});
  dev.page=await ctx.newPage(); dev.errors=[];
  dev.page.on('pageerror',e=>dev.errors.push(String(e))); dev.page.on('console',m=>{ if(m.type()==='error') dev.errors.push(m.text()); });
  return dev;
}
const ev=(d,x)=>d.page.evaluate(x);
async function open(d){ await d.page.goto('http://localhost:'+srv.address().port+'/index.html'); await d.page.waitForFunction('typeof dbDoc!=="undefined"&&dbDoc&&store==="cloud"',null,{timeout:15000}); await d.page.waitForTimeout(400); }
async function change(d,expr){ await ev(d,`(()=>{ ${expr}; save(); })()`); await d.page.waitForTimeout(900); }
async function hideShow(d){ await ev(d,`(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'}); document.dispatchEvent(new Event('visibilitychange')); })()`); await d.page.waitForTimeout(300);
  await ev(d,`(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); document.dispatchEvent(new Event('visibilitychange')); })()`); await d.page.waitForTimeout(900); }
(async()=>{
  await new Promise(r=>srv.listen(0,r));
  const browser=await chromium.launch();
  const A=await device(browser,'tel'), B=await device(browser,'pc');

  console.log('1. Premier chargement : le téléphone crée la sauvegarde du compte');
  await open(A); ok('sauvegarde créée', !!db, log); const at0=db&&db.data.at;
  ok('base gardée sur l\'appareil', await ev(A,'cloudAt')===at0);

  console.log('2. Le PC ouvre : il reprend la sauvegarde du compte');
  await open(B); ok('même progression', await ev(B,'P.at')===db.data.at, [await ev(B,'P.at'),db.data.at,at0]);

  console.log('3. Le PC joue, le téléphone revient au premier plan : il reprend le PC sans conflit');
  await change(B,'P.w+=5'); const wB=db.data.w; await hideShow(A);
  ok('téléphone à jour', await ev(A,'P.w')===wB, [await ev(A,'P.w'),wB]); ok('aucun conflit', await ev(A,'!syncConflict'));

  console.log('4. Scénario de Jordan : le téléphone joue sans réseau, puis le PC joue sur de vieux chiffres');
  A.offline=true; await change(A,'P.w+=3; P.sw+=3'); const wA=await ev(A,'P.w');
  ok('envoi du téléphone en attente', await ev(A,'dirty'));
  await change(B,'P.chf+=50'); ok('le PC a écrit sa version', db.data.chf===await ev(B,'P.chf'));
  A.offline=false; await hideShow(A); await A.page.waitForTimeout(800);
  ok('le téléphone n\'a PAS écrasé le PC', db.data.chf===await ev(B,'P.chf') && db.data.w!==wA, {cloudW:db.data.w,wA});
  ok('fenêtre de choix affichée', await A.page.locator('.syncdlg').isVisible());
  await A.page.screenshot({path:path.join(os.tmpdir(),'synchro-conflit.png')});
  await A.page.click('.syncdlg button[data-k="local"]'); await A.page.waitForTimeout(1200);
  ok('« Garder cet appareil » : le compte reçoit le téléphone', db.data.w===wA, {cloudW:db.data.w,wA});
  ok('la version du PC reste en copie', await ev(A,'JSON.parse(localStorage.getItem("duel-helvara-save-backup")).data.chf')===await ev(B,'P.chf'));
  await hideShow(B); ok('le PC reprend ensuite le téléphone', await ev(B,'P.w')===wA);

  console.log('5. Même conflit au rechargement, choix « Garder le compte »');
  A.offline=true; await change(A,'P.w+=1'); A.offline=false; await change(B,'P.l+=2'); const lB=db.data.l;
  await open(A); await A.page.waitForTimeout(500);
  ok('fenêtre de choix au chargement', await A.page.locator('.syncdlg').isVisible());
  await A.page.click('.syncdlg button[data-k="cloud"]'); await A.page.waitForTimeout(800);
  ok('le téléphone prend le compte', await ev(A,'P.l')===lB && db.data.l===lB);
  ok('plus rien en attente', await ev(A,'!dirty&&!syncConflict'));

  console.log('6. Rechargement après un envoi raté, sans jeu sur l\'autre appareil : envoi direct, pas de fenêtre');
  await hideShow(B); A.offline=true; await change(A,'P.w+=2'); const w6=await ev(A,'P.w'); A.offline=false;
  await open(A); ok('envoyé au chargement', db.data.w===w6); ok('pas de fenêtre', !(await A.page.locator('.syncdlg').count()));

  console.log('7. Réponse perdue : l\'envoi arrive au serveur mais le téléphone ne le sait pas');
  await hideShow(B); A.loseNext=true; await change(A,'P.w+=1'); await A.page.waitForTimeout(4500); const w7=await ev(A,'P.w');
  ok('pas de faux conflit', await ev(A,'!syncConflict&&!dirty'), await ev(A,'({c:!!syncConflict,d:dirty})')); ok('compte à jour', db.data.w===w7);

  console.log('8. Pendant une partie : pas de fenêtre, elle attend la fin');
  await hideShow(B);
  await ev(A,'S={over:false}'); A.offline=true; await change(A,'P.w+=1'); A.offline=false; await change(B,'P.d+=1'); await hideShow(A); await A.page.waitForTimeout(800);
  ok('pas de fenêtre en partie', !(await A.page.locator('.syncdlg').count()));
  await ev(A,'S.over=true'); await A.page.waitForTimeout(2500); ok('fenêtre après la partie', await A.page.locator('.syncdlg').isVisible());
  await A.page.click('.syncdlg button[data-k="cloud"]'); await A.page.waitForTimeout(500); await ev(A,'S=null');

  console.log('9. Journal de synchronisation dans les réglages');
  const n=await ev(A,'JSON.parse(localStorage.getItem("duel-helvara-sync-log")).length'); ok('journal rempli (≤ 30 lignes)', n>3&&n<=30, n);
  await ev(A,'P.tuto=true; P.starter=true; P.maj=MAJ[MAJ.length-1].id; tutoStep=-1; sheet="settings"; render()'); await A.page.waitForTimeout(300);
  const det=A.page.locator('details.slog'); if(await det.count()){ await ev(A,'document.querySelectorAll(".veil").forEach(v=>{ if(!v.querySelector(".setacc")) v.remove(); }); document.querySelector("details.slog").open=true'); await det.scrollIntoViewIfNeeded(); await A.page.screenshot({path:path.join(os.tmpdir(),'synchro-journal.png')}); }
  ok('journal visible dans les réglages', await det.count()>0);

  console.log('10. Envoi de secours : requête keepalive quand la page est cachée');
  const ka=await ev(A,`(async()=>{ let seen=null; const f=window.fetch; window.fetch=(u,i)=>{ if(String(u).includes('/rest/v1/saves')) seen=!!(i&&i.keepalive); return f(u,i); };
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'}); Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    P.w+=1; save(); document.dispatchEvent(new Event('visibilitychange')); await new Promise(r=>setTimeout(r,800)); window.fetch=f; return seen; })()`);
  ok('keepalive ajouté', ka===true, ka);

  console.log('11. Sauvegardes pendant le chargement (course au démarrage) : pas de fausse fenêtre');
  await hideShow(B); await B.page.waitForTimeout(500);
  for(const mode of ['même version','téléphone en avance']){
    if(mode==='téléphone en avance'){ A.offline=true; await change(A,'P.w+=1'); A.offline=false; }
    await A.page.goto('http://localhost:'+srv.address().port+'/index.html');
    for(let i=0;i<30;i++){ await A.page.evaluate('typeof save==="function"&&typeof P!=="undefined"&&(P.chf+=1,save())').catch(()=>{}); await A.page.waitForTimeout(40); }
    await A.page.waitForFunction('dbDoc&&store==="cloud"&&!writing&&!dirty',null,{timeout:15000}).catch(()=>{}); await A.page.waitForTimeout(1500);
    ok(mode+' : pas de fenêtre', !(await A.page.locator('.syncdlg').count()));
    ok(mode+' : le compte a la dernière version', db.data.at===await ev(A,'P.at') && db.data.chf===await ev(A,'P.chf'), [db.data.at,await ev(A,'P.at')]);
  }

  console.log('12. Déconnexion : journal et copie effacés, rien de réécrit ensuite');
  await ev(A,'P.w+=1; save(); window.helvara.signOut()'); await A.page.waitForTimeout(1500);
  const k0=await A.page.evaluate('window.__k0'); ok('journal, copie, base et sauvegarde effacés avant le rechargement', Array.isArray(k0)&&k0.every(v=>v===null), k0);

  for(const d of [A,B]) ok('aucune erreur dans la console ('+d.name+')', !d.errors.filter(e=>!/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|net::/.test(e)).length, d.errors);
  console.log(`\n${passes} réussis, ${fails} ratés`);
  await browser.close(); srv.close(); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(2); });
