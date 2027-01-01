// Boussole : le calcul de secours du bot, fait par GitHub quand le serveur ne repond pas. Il lit des prix publics et ecrit un avis.
// Aucune cle, aucun compte, aucun ordre ici : c'est votre serveur qui decide, selon ce que vous avez active dans l'appli.
import fs from 'fs';
const OKX = process.env.OKX || 'https://www.okx.com', BIN = process.env.BIN || 'https://data-api.binance.vision', SORTIE = process.env.SORTIE || 'sortie', PAS = +(process.env.PAS || 110), maintenant = +(process.env.HEURE_ESSAI || Date.now());
const store = () => null, candles = async () => [], get = async () => ({});
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
function ema(a,n){let k=2/(n+1),e=a[0];return a.map(x=>e=x*k+e*(1-k))}
function prep(k){const c=k.map(x=>+x[4]),h=k.map(x=>+x[2]),l=k.map(x=>+x[3]),v=k.map(x=>+x[5]);
const e12=ema(c,12),e26=ema(c,26),m=c.map((_,i)=>e12[i]-e26[i]);return{c,h,l,v,m,s:ema(m,9),e20:ema(c,20)}}
function reg(a){const n=a.length,mx=(n-1)/2,my=a.reduce((u,y)=>u+y,0)/n;let num=0,den=0;a.forEach((y,x)=>{num+=(x-mx)*(y-my);den+=(x-mx)**2});
const k=num/den,line=a.map((_,x)=>my+k*(x-mx));return{line,sd:Math.sqrt(a.reduce((u,y,x)=>u+(y-line[x])**2,0)/n),k}}
function votes(d,i){const{c,h,l,v}=d,p=c[i],w=(a,n)=>a.slice(i-n+1,i+1);
let g=0,q=0;for(let j=i-13;j<=i;j++){const x=c[j]-c[j-1];x>0?g+=x:q-=x}const rsi=100*g/(g+q||1);
const s50=avg(w(c,50)),s200=avg(w(c,200)),m=avg(w(c,20)),sd=Math.sqrt(avg(w(c,20).map(x=>(x-m)**2)));
const lo=Math.min(...w(l,14)),hi=Math.max(...w(h,14)),st=100*(p-lo)/(hi-lo||1);
const sg=x=>x>0?1:-1;
return[['RSI (14)',rsi.toFixed(0),rsi<30?1:rsi>70?-1:0],
['MACD',d.m[i]>d.s[i]?'haussier':'baissier',sg(d.m[i]-d.s[i])],
['Tendance EMA 20',p>d.e20[i]?'au-dessus':'en dessous',sg(p-d.e20[i])],
['Moyenne 50',p>s50?'au-dessus':'en dessous',sg(p-s50)],
['Croisement 50 / 200',s50>s200?'haussier':'baissier',sg(s50-s200)],
['Bandes de Bollinger',p<m-2*sd?'survendu':p>m+2*sd?'suracheté':'dans les bandes',p<m-2*sd?1:p>m+2*sd?-1:0],
['Stochastique',st.toFixed(0),st<20?1:st>80?-1:0],
['Volume',avg(w(v,5))>avg(w(v,20))?'en hausse':'en baisse',avg(w(v,5))>avg(w(v,20))?sg(p-c[i-5]):0],(g=>{const up=p>g.line.at(-1);return['Canal de régression',up?'partie haute':'partie basse',up?-1:1]})(reg(c.slice(i-49,i+1)))]}
const score=v=>50+50*avg(v.map(x=>x[2]));

let cache={};
async function news(coin){if(cache[coin]&&Date.now()-cache[coin].t<6e5)return cache[coin].a;
const q=encodeURIComponent(`(bitcoin OR cryptocurrency OR "${coin} crypto" OR "federal reserve") sourcelang:english`);
const j=await get(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=artlist&maxrecords=50&timespan=2d&sort=datedesc&format=json`);
const a=j.articles||[];cache[coin]={t:Date.now(),a};return a}
const POS=/surge|rall|gain|soar|approv|adopt|record|bull|rate cut|jump|rise/i,NEG=/crash|fall|drop|plunge|ban|hack|lawsuit|fraud|war|sanction|bear|rate hike|fear|slump/i;

const past={};let queue=Promise.resolve();
function cycles(s,tf,now){const key=s+tf,x=past[key]||(past[key]={t:0,c:store('h'+key)});
if(Date.now()-x.t>6e5){x.t=Date.now();queue=queue.then(()=>candles(s,tf,3000)).then(a=>{x.c=a.slice(0,-1).map(y=>+y[4]);store('h'+key,x.c)}).catch(()=>x.t=0)}
const c=x.c;if(!c)return null;
const shape=(a,i)=>{const v=[];for(let j=i-29;j<=i;j++)v.push(Math.log(a[j]/a[j-1]));const m=avg(v),d=v.map(y=>y-m),n=Math.hypot(...d)||1;return d.map(y=>y/n)};
const t=shape(now,now.length-1),f=[];
for(let i=30;i<c.length-37;i++){const q=shape(c,i);f.push([t.reduce((u,y,j)=>u+y*q[j],0),i])}
f.sort((a,b)=>b[0]-a[0]);const best=[];
for(const[,i]of f){if(best.every(j=>Math.abs(i-j)>=30))best.push(i);if(best.length==30)break}
return{n:best.length,up:best.filter(i=>c[i+7]>c[i]).length,size:c.length}}

function combine(coin,s,tf,d,tech){const x=/[HD]/.test(tf)&&extra[coin]||{},parts=[[tech,.7,'Technique']];
if(x.fg!=null)parts.push([100-x.fg,.1,`Peur et avidité (indice ${x.fg}, lu à contre-courant)`]);
let pos=0,neg=0;(x.arts||[]).forEach(a=>{if(POS.test(a.title))pos++;if(NEG.test(a.title))neg++});
if(pos+neg>=5)parts.push([100*pos/(pos+neg),.2,'Actualités (mots-clés)']);
const cy=cycles(s,tf,d.c);if(cy&&cy.n>=15)parts.push([100*cy.up/cy.n,.25,'Schémas passés']);
return{parts,cy,total:Math.round(parts.reduce((u,p)=>u+p[0]*p[1],0)/parts.reduce((u,p)=>u+p[1],0))}}

// ---------- tendances de 7 a 30 jours, une des trois parties du bot ----------
// Bougies [t,o,h,l,c] fermees et croissantes. Aucune decision n'utilise une bougie suivante.
const ET=['BTC','ETH','SOL'],EH=36e5,EF=.0005,EN=['Canal 7 jours','Canal 14 jours','Élan 14 jours','Élan 30 jours'];
function eExt(a,k,mx){const o=new Array(a.length),q=[];let h=0;for(let i=0;i<a.length;i++){o[i]=q.length>h?a[q[h]]:NaN;while(q.length>h&&(mx?a[q[q.length-1]]<=a[i]:a[q[q.length-1]]>=a[i]))q.pop();q.push(i);while(q[h]<=i-k)h++}return o}
function eAll(R){const n=R.length,C=R.map(r=>r[4]),H=R.map(r=>r[2]),L=R.map(r=>r[3]),V=[],vol=new Array(n).fill(0);let v=0;for(let i=1;i<n;i++){const l=Math.log(C[i]/C[i-1]);v+=(l*l-v)/Math.min(i,240);vol[i]=Math.sqrt(v*24)}
for(const [N,M] of[[168,42],[336,84]]){const h=eExt(H,N,1),l=eExt(L,N,0),x=eExt(H,M,1),y=eExt(L,M,0),o=new Array(n).fill(0);let p=0;for(let i=N;i<n;i++){if(p>0&&C[i]<y[i]||p<0&&C[i]>x[i])p=0;if(C[i]>h[i])p=1;else if(C[i]<l[i])p=-1;o[i]=p}V.push(o)}
for(const N of[336,720]){const o=new Array(n).fill(0);let p=0;for(let i=N;i<n;i++){if(!p||R[i][0]%864e5===828e5){let j=i;while(j>N&&R[j][0]%864e5!==828e5)j--;p=C[j]>C[j-N]?1:-1}o[i]=p}V.push(o)}
return{C,V,vol,z:i=>(V[0][i]+V[1][i]+V[2][i]+V[3][i])/4*Math.min(1/3,.012/(vol[i]||1))}}

// ---------- le bot : trois robots de tendance, deux paniers de cryptos, un seul compte ----------
// Calcule seulement sur des bougies 1 h fermees [t,o,h,l,c,v], sans trou. Rejouable : aucune decision n'utilise une bougie suivante.
// Achats du compte : au comptant (frais T2A, rien a payer pour les garder). Ventes : en futures (frais T2F, financement recu ou paye).
// panier 1 : 2/3 du risque. panier 2 : 1/3 du risque, Bitcoin y sert seulement de guide. f : part du niveau, m : risque habituel par jour
const T2G=[{K:['BTC','ETH','SOL'],f:.7413,m:.0057},{K:['BTC','XRP','BNB','DOGE','ADA','TRX','BCH','ZEC'],f:.2282,m:.0084,g:1}],T2K=[...T2G[0].K,...T2G[1].K.slice(1)],T2W=Object.fromEntries(T2G.flatMap(g=>g.K.slice(g.g||0).map(c=>[c,g.f]))),T2H=36e5,T2J=864e5,T2F=.001,T2A=.0015,t2Co=d=>d>0?T2A:T2F,t2hr=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'});
// agitation par jour, memoire de n heures
function t2Vol(R,n){const o=new Float64Array(R.length);let v=0;for(let i=1;i<R.length;i++){const l=Math.log(R[i][4]/R[i-1][4]);v+=(l*l-v)/Math.min(i,n);o[i]=Math.sqrt(v*24)}return o}
function t2Prep(S,K=T2G[0].K,g0=0){const t0=S.BTC[0][0],N=S.BTC.length,P={};for(const c of K){const R=S[c]||[],n=R.length,off=n?Math.round((R[0][0]-t0)/T2H):N,A=n?eAll(R):null,v7=new Float64Array(n);let u=0;const l=new Float64Array(n);for(let i=1;i<n;i++){l[i]=Math.log(R[i][4]/R[i-1][4])**2;u+=l[i]-(i>168?l[i-168]:0);v7[i]=Math.sqrt(Math.max(u,0)/7)}P[c]={R,n,off,A,v7,v10:A?A.vol:[],v60:t2Vol(R,1440)}}
const hp=new Int8Array(N);for(let i=0;i<N;i++)hp[i]=+t2hr.format(t0+i*T2H);return{P,N,t0,hp,K,g0}}
// --- 1. « 1 par jour » : 108 reglages (8 h, 9 h ou 10 h ; 4 signaux ; 3 tendances de Bitcoin ; 3 stops)
// hs, W : pour calculer en plusieurs fois sans bloquer l'ecran
function t2Un(X,q0,hs=[8,9,10],W=new Float64Array(X.N*X.K.length)){const{P,N,t0,hp,K}=X,nk=K.length,B=P.BTC.R,sg=Math.sign,cs=new Float64Array(N+1);for(let i=0;i<N;i++)cs[i+1]=cs[i]+B[i][4];
const TR=[i=>sg(B[i][4]/B[i-336][4]-1),i=>sg(B[i][4]*200/(cs[i+1]-cs[i-199])-1),i=>i<1200?0:sg(B[i][4]*1200/(cs[i+1]-cs[i-1199])-1)],SI=[(z,q)=>sg(z),(z,q)=>q>=55?1:q<=45?-1:0,(z,q)=>q>=60?1:q<=40?-1:0,(z,q)=>z>0&&q>=55?1:z<0&&q<=45?-1:0];
// avis de chaque matin, calcules une seule fois
const M=X.m||[];if(!X.m){X.m=M;for(let q=Math.max(1200,q0);q<N;q++){if(hp[q]<8||hp[q]>10)continue;const zb=P.BTC.A.z(q-1),L=[];K.forEach((c,m)=>{const p=P[c],i=q-p.off-1;if(i<1000||i+1>=p.n)return;let z=p.A.z(i);if(m&&sg(zb)*z<0)z=0;const w=p.R.slice(i-300,i+1),s=score(votes(prep(w),300));L.push({m,i,z,s,f:Math.abs(s-50)+20*Math.abs(z),px:p.R[i][4],ep:p.R[i+1][1],v:p.v7[i]})});M[q]={L,g:TR.map(f=>f(q-1))}}}
const stop=(R,i,d,ep,n)=>{let k=i;for(let j=i;j>i-n;j--)if(d>0?R[j][2]>R[k][2]:R[j][3]<R[k][3])k=j;let e=null;for(let j=k;j<=i;j++){const r=R[j];if(d>0?r[4]<r[1]:r[4]>r[1])e=e===null?(d>0?r[3]:r[2]):d>0?Math.min(e,r[3]):Math.max(e,r[2])}e??=d>0?R[i][3]:R[i][2];e*=1-d*.01;return d*(ep-e)<=0?ep*(1-d*.003):e};
for(const h of hs)for(const sig of SI)for(let tr=0;tr<3;tr++)for(const n of[24,48,72]){const F={};let real=1000,op=[],eq=1000;for(let q=q0;q<N;q++){const t=t0+q*T2H,a=M[q];
if(a&&hp[q]===h&&op.length<3){const g=a.g[tr];let b=null;for(const x of a.L){const d=sig(x.z,x.s),lf=F[x.m+'_'+d];if(!d||d!==g||op.some(y=>y.c===x.m)||lf&&t-lf.t<10*T2J&&d*(x.px-lf.ep)<=0)continue;if(!b||x.f>b.x.f)b={x,d}}if(b){const{x,d}=b,al=eq*Math.min(1/3,.012/x.v);op.push({c:x.m,d,ep:x.ep,q:al/x.ep,q0:al/x.ep,re:-al*T2F,st:stop(P[K[x.m]].R,x.i,d,x.ep,n),et:t,sp:0,mx:0,pv:x.ep})}}
if(!op.length)continue;let ouv=0;for(const x of op){const p=P[K[x.c]],r=p.R[q-p.off],d=x.d,fin=v=>{real+=x.re+d*x.q*(v-x.ep)-x.q*v*T2F;if(!x.be)F[x.c+'_'+d]={t,ep:x.ep};x.f=1};if(!r){real+=x.re;x.f=1;continue}
if(x.sp<2&&t>=x.et+30*T2J*(x.sp+1)){const y=x.q0/3;x.re+=d*y*(r[1]-x.ep)-y*r[1]*T2F;x.q-=y;x.sp++}if(d>0)x.re-=x.q*x.ep*1e-4/8;if(d>0?r[3]<=x.st:r[2]>=x.st){fin(d>0?Math.min(x.st,r[1]):Math.max(x.st,r[1]));continue}
x.mx=Math.max(x.mx,d>0?r[2]/x.ep-1:1-r[3]/x.ep);if(!x.be&&x.mx>=.08){x.be=1;x.st=x.ep*(1+d*.002);if(d*(r[4]-x.st)<=0){fin(r[4]);continue}}if(t+T2H>=x.et+90*T2J){fin(r[4]);continue}x.pv=r[4];ouv+=x.re+d*x.q*(r[4]-x.ep)-x.q*r[4]*T2F}
if(op.some(x=>x.f))op=op.filter(x=>!x.f);eq=real+ouv;for(const x of op)W[q*nk+x.c]+=x.d*x.q*x.pv/eq/108}}return W}
// --- 2. « Futur 1 h » : tendances de 7 a 30 jours
function t2Fu(X,q0){const{P,N,K,g0}=X,nk=K.length,W=new Float64Array(N*nk),pos=K.map(()=>0);let eq=1000;for(let q=q0;q<N;q++){let g=0;K.forEach((c,m)=>{const p=P[c],j=q-p.off;if(j<1||j>=p.n||!pos[m])return;g+=pos[m]*(p.R[j][4]-p.R[j-1][4]);if(pos[m]>0)eq-=pos[m]*p.R[j][4]*1e-4/8});eq+=g;const zb=P.BTC.A.z(q);K.forEach((c,m)=>{const p=P[c],j=q-p.off;if(m<g0||j<720||j>=p.n)return;let z=p.A.z(j);if(m&&Math.sign(zb)*z<0)z=0;const px=p.R[j][4],cur=pos[m]*px/eq;if(Math.sign(z)===Math.sign(cur)&&Math.abs(z-cur)<=.3*Math.abs(cur)+.01)return;const n=z*eq/px;eq-=Math.abs(n-pos[m])*px*T2F;pos[m]=n});K.forEach((c,m)=>{const p=P[c],j=q-p.off;if(pos[m]&&j<p.n)W[q*nk+m]=pos[m]*p.R[j][4]/eq})}return W}
// --- 3. « Videos » : prise de l'ancien point bas, puis cassure du dernier point haut (16 reglages). Une vente = la meme regle sur 1/prix
function t2Cote(p,s){const R=p.R,n=p.n,f=s>0?x=>x:x=>1/x,o=new Float64Array(n),h=new Float64Array(n),l=new Float64Array(n),c=new Float64Array(n);for(let i=0;i<n;i++){const r=R[i];o[i]=f(r[1]);h[i]=f(s>0?r[2]:r[3]);l[i]=f(s>0?r[3]:r[2]);c[i]=f(r[4])}const W={n,o,h,l,c,t0:R[0][0]};W.a=t2Atr(W,24);W.p=t2Piv(W,2);W.a1=new Int32Array(n).fill(-1);let k=0;for(let i=0;i<n;i++){while(k<W.p.hi.length&&W.p.hi[k][2]<=i)k++;W.a1[i]=k-1}return W}
function t2Atr(D,N){const a=new Float64Array(D.n);let s=0;for(let i=0;i<D.n;i++){const r=i?Math.max(D.h[i],D.c[i-1])-Math.min(D.l[i],D.c[i-1]):D.h[i]-D.l[i];s+=i<N?(r-s)/(i+1):(r-s)/N;a[i]=s}return a}
function t2Piv(T,K){const hi=[],lo=[];for(let m=K;m<T.n-K;m++){let a=1,b=1;for(let q=m-K;q<=m+K;q++){if(q===m)continue;if(T.h[q]>T.h[m]||T.h[q]===T.h[m]&&q<m)a=0;if(T.l[q]<T.l[m]||T.l[q]===T.l[m]&&q<m)b=0}if(a)hi.push([m,T.h[m],m+K]);if(b)lo.push([m,T.l[m],m+K])}return{hi,lo}}
// grandes bougies de k heures, structure et point bas protege
function t2Tf(W,k,K){const o=[],h=[],l=[],c=[],fin=[],lk=new Int32Array(W.n).fill(-1);let cur=-1;for(let i=0;i<W.n;i++){const b=Math.floor((W.t0/T2H+i)/k);if(b!==cur){cur=b;o.push(W.o[i]);h.push(W.h[i]);l.push(W.l[i]);c.push(W.c[i]);fin.push(i)}else{const m=o.length-1;h[m]=Math.max(h[m],W.h[i]);l[m]=Math.min(l[m],W.l[i]);c[m]=W.c[i];fin[m]=i}}for(let m=0;m<o.length;m++)for(let q=fin[m];q<(m+1<o.length?fin[m+1]:W.n);q++)lk[q]=m;
const T={n:o.length,o,h,l,c,fin},A=t2Atr(T,14),P=t2Piv(T,K),st=new Int8Array(T.n),prot=new Float64Array(T.n),hs=[];let ph=0,der=null,s=0,pr=0;for(let i=0;i<T.n;i++){while(ph<P.hi.length&&P.hi[ph][2]<=i)hs.push(P.hi[ph++]);const u=hs.at(-1);if(u&&u!==der&&T.c[i]>u[1]){der=u;let m=u[0];for(let q=u[0];q<=i;q++)if(T.l[q]<T.l[m])m=q;s=1;pr=T.l[m]}if(s>0&&T.c[i]<pr)s=-1;st[i]=s;prot[i]=pr}
// anciens points bas : combien de touches au meme niveau, et premier retour du prix
const Z=P.lo.map(([m,p,c],q)=>{let nt=1;const a=A[c];for(let r=q-1;r>=0&&m-P.lo[r][0]<60;r--){if(P.lo[r][1]<p-.4*a)break;if(Math.abs(P.lo[r][1]-p)<=.4*a)nt++}const z={i:c,top:p,bot:p-3*a,nt,k:fin[c],j:0};let j=z.k+1;const mx=Math.min(W.n-1,z.k+k*90);while(j<=mx&&W.l[j]>p)j++;z.j=j<=mx?j:0;return z});return{T,A,st,prot,lk,Z,k}}
function t2Ent(W,x,ent){const{T,A,lk,Z,k}=x,ph=W.p.hi,pl=W.p.lo,out=[];for(const z of Z){if(!z.j)continue;let m=z.j;for(let i=z.j;i<Math.min(W.n-1,z.j+k*30);i++){if(W.l[i]<W.l[m])m=i;const c=lk[i];if(c!==lk[z.j-1]&&T.fin[c]===i&&T.c[c]<z.bot)break;if(i===m)continue;let q=W.a1[i];while(q>=0&&ph[q][0]>=m)q--;if(q<0)continue;
if(ent==='C'){const t=[];for(let r=pl.length-1;r>=0;r--){if(pl[r][2]>i)continue;if(pl[r][0]<z.j-k)break;if(pl[r][0]<m)t.push(pl[r][1])}let ok=0;for(let u=0;u<t.length&&!ok;u++)for(let v=u+1;v<t.length;v++)if(Math.abs(t[u]-t[v])<W.a[i]*.6&&W.l[m]<Math.min(t[u],t[v])){ok=1;break}if(!ok)continue}
if(W.c[i]>ph[q][1]&&W.c[i-1]<=ph[q][1]){out.push({i:i+1,e:W.o[i+1],lo:W.l[m],A:A[z.i],nt:z.nt});break}}}return out}
// le stop suit le point bas protege ; la fin est inconnue tant que le trade est ouvert
function t2Sor(W,x,s,t){const{T,A,st,prot,lk,k}=x,e=t.e;let r=e-t.lo+.1*t.A;if(r/e<.003)r=e*.003;if(r/e>.25)return null;let sl=e-r,j=t.i,xp=0;const mx=t.i+k*90;for(;j<W.n;j++){if(W.l[j]<=sl){xp=Math.min(sl,W.o[j]);break}const c=lk[j];if(T.fin[c]===j&&(j<W.n-1||(W.t0/T2H+j+1)%k===0)){const p=st[c]>0?prot[c]-.1*A[c]:0;if(p>sl&&p<W.c[j])sl=p}if(j>=mx){xp=W.c[j];break}}const fin=xp>0;return{i:t.i,j:fin?j:1e9,xp:fin?s>0?xp:1/xp:0,ep:s>0?e:1/e,r:r/e,sg:s,nt:t.nt}}
function t2Vi(X,q0,ks=[4,6,8,12],W=new Float64Array(X.N*X.K.length)){const{P,N}=X,C_=X.K,nk=C_.length,CO=X.co||=C_.map((c,m)=>m>=X.g0&&P[c].n>1200?[t2Cote(P[c],1),t2Cote(P[c],-1)]:null);for(const k of ks)for(const K of[2,3]){const TF=CO.map(x=>x&&x.map(w=>t2Tf(w,k,K)));for(const en of['B','C']){const Q=[];CO.forEach((x,m)=>{if(!x)return;const p=P[C_[m]];for(const s of[0,1]){const vu=new Map;for(const e of t2Ent(x[s],TF[m][s],en)){if(e.i<1001)continue;const o=vu.get(e.i);if(o){o.nt=Math.max(o.nt,e.nt);continue}const r=t2Sor(x[s],TF[m][s],s?-1:1,e);if(!r)continue;const y={...r,m,q:r.i+p.off,f:r.j+p.off,z:p.A.z(r.i-1)*(s?-1:1)};vu.set(e.i,y);Q.push(y)}}});Q.sort((a,b)=>a.q-b.q||b.z-a.z);
const L=Q.filter(x=>x.nt>=2&&x.q>=q0);let real=1000,eq=1000,op=[],i=0;for(let q=q0;q<N;q++){while(i<L.length&&L[i].q<=q){const x=L[i++];if(x.q<q||op.length>=3||op.some(y=>y.x.m===x.m))continue;const a=eq*Math.min(1/3,.01/x.r,1-op.reduce((s,y)=>s+y.a/eq,0));if(a<eq*.02)continue;op.push({x,a,u:a/x.ep,pv:x.ep})}if(!op.length)continue;let ouv=0;for(const y of op){const x=y.x,p=P[C_[x.m]];if(q>=x.f){real+=y.a*(x.sg*(x.xp/x.ep-1)-2*T2F-(x.sg>0?1e-4/8*(x.f-x.q):0));y.f=1;continue}y.pv=p.R[q-p.off][4];ouv+=y.a*(x.sg*(y.pv/x.ep-1)-2*T2F)}if(op.some(y=>y.f))op=op.filter(y=>!y.f);eq=real+ouv;for(const y of op)W[q*nk+y.x.m]+=y.x.sg*y.u*y.pv/eq/16}}}return W}
// --- parts visees d'un panier, heure par heure (niveau 1) ; F[c] = [[heure, taux]...] : financement des futures, du plus ancien au plus recent
function t2Vise(X,w,F,G=T2G[0]){const{P,N,t0,K}=X,nk=K.length,g0=G.g||0,Z=new Float64Array(N*nk),info=[];const fin=K.map(c=>{const L=F?.[c]||[],o=new Float64Array(N).fill(NaN);if(!L.length)return o;let a=0,b=0,s=0;for(let q=0;q<N;q++){const t=t0+q*T2H;while(b<L.length&&L[b][0]<=t)s+=L[b++][1];while(a<b&&L[a][0]<=t-72*T2H)s-=L[a++][1];if(b-a>=8)o[q]=s/(b-a)}return o});
const S=new Float64Array(nk*nk),r=new Float64Array(nk),u=new Float64Array(nk),al=2/721;let n=0;for(let q=1;q<N;q++){let g=0;K.forEach((c,m)=>{const p=P[c],j=q-p.off;u[m]=0;r[m]=j>0&&j<p.n?Math.log(p.R[j][4]/p.R[j-1][4]):0;if(j<1||j>=p.n||m<g0)return;const b=(w[0][q*nk+m]+w[1][q*nk+m]+w[2][q*nk+m])/3,ca=Math.min(1,Math.max(0,(1.3-p.v10[j]/Math.max(p.v60[j],1e-4))/.4)),f=fin[m][q];u[m]=b>=0?b:f<0?0:.75*b*ca;if(q===N-1)info[m]={b,ca,f:f===f?f:null,w:w.map(x=>x[q*nk+m])}});
n++;const k=Math.max(al,1/n);let v=0;for(let x=g0;x<nk;x++)for(let y=g0;y<nk;y++){const i=x*nk+y;S[i]+=k*(r[x]*r[y]-S[i]);v+=u[x]*u[y]*S[i]}g=Math.sqrt(Math.max(v,0)*24);const mx=g>0?Math.min(1,2*G.m/g):0;for(let m=g0;m<nk;m++)Z[q*nk+m]=u[m]*mx;if(q===N-1)info.mx=mx}return{Z,info}}
// --- les deux paniers ensemble. C.z(c,q) : part visee au niveau 1, C.P[c] : bougies et agitation
function t2Joint(L){const X0=L[0].X,P={},z={},I={};L.forEach(({X,Z,info},i)=>{const g=T2G[i],nk=X.K.length;X.K.forEach((c,m)=>{if(m<(g.g||0))return;P[c]=X.P[c];z[c]=q=>g.f*Z[q*nk+m];I[c]=info[m]})});return{N:X0.N,t0:X0.t0,P,z,I,K:T2K.filter(c=>P[c])}}
const t2Tout=(S,F,q0,n=2)=>t2Joint(T2G.slice(0,n).map(G=>{const X=t2Prep(S,G.K,G.g||0),W=[t2Un(X,q0||1200),t2Fu(X,q0||1200),t2Vi(X,q0||1200)];return{X,...t2Vise(X,W,F,G)}}));
// --- le compte : une position par crypto, ordre seulement si la part visee a vraiment change, stop de securite a 2,5 fois l'agitation du jour
const T2N={c:1.1,n:2.24,f:3.4},t2New=(cap,now,niv='n')=>({v:1,cap,eq:cap,niv,t0:now,last:Math.floor(now/T2H)*T2H-2*T2H,pos:{},blo:{},tr:[],log:[],h:[[now,cap]]});
const t2Eq=(b,px)=>{let e=b.eq;for(const c in b.pos){const x=b.pos[c],p=px(c);if(p)e+=x.d*x.q*(p-x.px)}return e};
const t2Gain=(x,p)=>x.re+x.d*x.q*(p-x.px)-x.q*p*t2Co(x.d);
function t2Avance(b,C,F){const{P,N,t0,K}=C,pas=C.pas||T2H,L=T2N[b.niv]||T2N.n,ev=[];const note=(k,c,x,p,t,w)=>{const e={k,c,d:x.d,p,t,w};b.log.unshift(e);b.log.length=Math.min(b.log.length,60);ev.push(e)};const ferme=(c,p,t,w)=>{const x=b.pos[c],y=x.q*p*t2Co(x.d);b.eq-=y;x.re-=y;x.xt=t;x.xp=p;x.xw=w;x.pnl=x.re;x.r=100*x.pnl/x.mx;delete x.px;b.tr.unshift(x);b.tr.length=Math.min(b.tr.length,400);delete b.pos[c];note(w==='stop'?'stop':'ferme',c,x,p,t,0)};
for(let q=Math.max(0,Math.ceil(((b.fin??b.last+T2H)-t0)/pas-1e-9));q<N;q++){const t=t0+q*pas;let lo=0;for(const c in b.pos){const x=b.pos[c];if(x.d>0)lo+=x.q*x.px}const pf=lo>b.eq?1-b.eq/lo:0; // part des achats au-dela de l'argent du compte : en futures
for(const c of K){const x=b.pos[c],p=P[c],r=p.R[q-p.off];if(!x||!r)continue;const fu=F?.[c]?.find(f=>Math.abs(f[0]-t)<Math.min(6e5,pas/2)),co=(fu?fu[1]*x.d:x.d>0&&(t/T2H)%8===0?1e-4:0)*(x.d>0?pf:1);if(co){const y=co*x.q*x.px;b.eq-=y;x.re-=y}
if(x.d>0?r[3]<=x.st:r[2]>=x.st){const s=x.d>0?Math.min(x.st,r[1]):Math.max(x.st,r[1]),g=x.d*x.q*(s-x.px);b.eq+=g;x.re+=g;ferme(c,s,t,'stop');b.blo[c]=[x.d,t];continue}const g=x.d*x.q*(r[4]-x.px);b.eq+=g;x.re+=g;x.px=r[4];x.hi=Math.max(x.hi,r[2]);x.lo=Math.min(x.lo,r[3])}
const e0=b.eq;K.forEach(c=>{const p=P[c],j=q-p.off,r=p.R[j];if(!r)return;let z=C.z[c](q)*L,x=b.pos[c],d=Math.sign(z);const B=b.blo[c];if(B){if(d!==B[0]||t-B[1]>=48*T2H)delete b.blo[c];else{z=0;d=0}}const w=x?x.d*x.q*r[4]/e0:0;if(d===Math.sign(w)&&Math.abs(z-w)<=.5*Math.abs(w)+.05*T2W[c]*L/2.24)return;if(x&&d!==x.d){ferme(c,r[4],t+pas,'avis');x=null}if(!d||Math.abs(z)<.005*T2W[c])return;const n=Math.abs(z)*e0/r[4];if(!x){const y=n*r[4]*t2Co(d);b.eq-=y;b.pos[c]={id:'t'+c+t,c,d,et:t+pas,ep:r[4],q:n,px:r[4],st:r[4]*(1-d*2.5*p.v10[j]),mx:n*r[4],re:-y,hi:r[4],lo:r[4],n:1};note('ouvre',c,b.pos[c],r[4],t+pas,z)}else{const y=Math.abs(n-x.q)*r[4]*t2Co(d);b.eq-=y;x.re-=y;const plus=n>x.q;if(plus)x.ep=(x.ep*x.q+r[4]*(n-x.q))/n;x.q=n;x.mx=Math.max(x.mx,n*r[4]);x.n++;note(plus?'plus':'moins',c,x,r[4],t+pas,z)}});
b.last=t+pas-T2H;b.fin=t+pas;if((t+pas)%T2H===0)b.h.push([t+pas,+b.eq.toFixed(2)])}if(b.h.length>900){const k=b.h.at(-1)[0]-240*T2H;b.h=b.h.filter((y,i)=>!i||y[0]>k||Math.floor(y[0]/T2J)!==Math.floor(b.h[i-1][0]/T2J))}return ev}

// --- les n dernieres heures en petit : tout ce qu'il faut pour suivre le compte sans refaire le calcul
const t2Ar=(x,n)=>+(+x).toPrecision(n);
function t2Serie(C,F,n){const a=Math.max(0,C.N-n),o={v:3,t0:C.t0+a*T2H,n:C.N-a,c:{},i:{},f:{}};for(const c of C.K){const p=C.P[c],R=[],z=[],v=[];for(let q=a;q<C.N;q++){const r=p.R[q-p.off];if(!r)return null;R.push(t2Ar(r[1],7),t2Ar(r[2],7),t2Ar(r[3],7),t2Ar(r[4],7));z.push(+C.z[c](q).toFixed(5));v.push(t2Ar(p.v10[q-p.off],4))}o.c[c]=[R,z,v];const i=C.I[c]||{};o.i[c]=[t2Ar(i.b||0,3),t2Ar(i.ca??1,3),i.f??null,(i.w||[0,0,0]).map(x=>t2Ar(x,3))];o.f[c]=(F?.[c]||[]).filter(x=>x[0]>=o.t0)}return o}
function t2De(s){const P={},z={},I={},pas=s.pas||T2H;for(const c in s.c){const[R,Z,v]=s.c[c],L=[];for(let j=0;j<s.n;j++)L.push([s.t0+j*pas,R[j*4],R[j*4+1],R[j*4+2],R[j*4+3],0]);P[c]={R:L,n:s.n,off:0,v10:v};z[c]=q=>Z[q];const[b,ca,f,w]=s.i[c];I[c]={b,ca,f,w}}return{N:s.n,t0:s.t0,pas,P,z,I,K:T2K.filter(c=>P[c]),F:s.f}}
// l'avis de la derniere heure, pour le serveur : parts visees au niveau 1, agitation, prix
function t2Avis(C){const q=C.N-1,ob=f=>Object.fromEntries(C.K.map(c=>[c,f(c)]));return{v:3,t:C.t0+C.N*(C.pas||T2H),z:ob(c=>+C.z[c](q).toFixed(5)),vol:ob(c=>t2Ar(C.P[c].v10[q-C.P[c].off],5)),px:ob(c=>C.P[c].R[q-C.P[c].off][4]),w:ob(c=>(C.I[c]?.w||[0,0,0]).map(x=>t2Ar(x,3))),ca:ob(c=>t2Ar(C.I[c]?.ca??1,3)),f:ob(c=>C.I[c]?.f??null)}}

const attend = ms => new Promise(f => setTimeout(f, ms)); let der = 0;
async function lis(u, fin = x => x) {
  const a = der = Math.max(der + PAS, Date.now()); await attend(a - Date.now());
  const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error(r.status + ' ' + u.slice(0, 60)); return fin(await r.json());
}
const okx = u => lis(OKX + '/api/v5/' + u, j => { if (j.code !== '0') throw Error(j.code + ' ' + j.msg); return j.data; });
const ligne = y => [+y[0], +y[1], +y[2], +y[3], +y[4], +y[5]];
async function parOkx(c, o0, t) {
  const i = c + '-USDT'; let a = await okx(`market/candles?instId=${i}&bar=1H&limit=300`), pas = 300;
  while (a.length && +a.at(-1)[0] > o0) {
    let m = null; for (let z = 0; z < 5 && !m; z++) try { m = await okx(`market/history-candles?instId=${i}&bar=1H&after=${a.at(-1)[0]}&limit=${pas}`); } catch (e) { if (z) pas = 100; await attend(500 * (z + 1)); }
    if (!m) throw Error('OKX ' + c); if (!m.length) break; a = a.concat(m);
  }
  return a.map(ligne);
}
async function parBinance(c, o0, t) { let a = []; for (let d = o0; d <= t;) { const m = await lis(`${BIN}/api/v3/klines?symbol=${c}USDT&interval=1h&limit=1000&startTime=${d}`); if (!m.length) break; a = a.concat(m.map(ligne)); d = +m.at(-1)[0] + T2H; } return a; }
// une ligne par heure, sans trou, jusqu'a la derniere bougie terminee
function propre(L, o0, t) { const m = new Map(L.map(r => [r[0], r])), R = []; let p = null; for (let x = o0; x <= t; x += T2H) { const r = m.get(x); if (r) p = r; else if (!p) continue; R.push(r || [x, p[4], p[4], p[4], p[4], 0]); } return R; }
const t = Math.floor(maintenant / T2H) * T2H - T2H, o0 = Math.floor(t / (30 * T2J)) * 30 * T2J - 7200 * T2H, S = {}, F = {}, src = {};
// deja fait pour cette heure ?
try { const a = JSON.parse(fs.readFileSync(process.env.ANCIEN || 'ancien.json', 'utf8')); if (a.t >= t + T2H) { console.log('deja a jour', new Date(a.t).toISOString()); process.exit(0); } } catch (e) {}
try {
  for (const c of T2K) {
    let R = null;
    for (const [n, f] of [['okx', parOkx], ['binance', parBinance]]) { try { R = propre(await f(c, o0, t), o0, t); if (R.length > 1300 && R.at(-1)[0] === t && R.at(-1)[5] > 0) { src[c] = n; break; } R = null; } catch (e) { console.log(c, n, e.message); R = null; } }
    if (!R) throw Error('pas de prix pour ' + c); S[c] = R;
    try { F[c] = (await okx(`public/funding-rate-history?instId=${c}-USDT-SWAP&limit=100`)).filter(x => +x.fundingTime > 0).map(x => [Math.round(x.fundingTime / T2H) * T2H, +(x.realizedRate || x.fundingRate)]).sort((a, b) => a[0] - b[0]); } catch (e) { F[c] = []; console.log(c, 'financement', e.message); }
  }
  if (T2K.some(c => S[c][0][0] !== S.BTC[0][0]) && S.BTC[0][0] !== o0) throw Error('debut des prix');
  const C = t2Tout(S, F), a = t2Avis(C), s = t2Serie(C, F, 360); if (!s || a.t !== t + T2H || T2K.some(c => !(Math.abs(a.z[c]) <= T2W[c] * 1.001) || !(a.vol[c] > .001))) throw Error('resultat illisible');
  fs.mkdirSync(SORTIE, { recursive: true }); fs.writeFileSync(SORTIE + '/avis.json', JSON.stringify(a)); fs.writeFileSync(SORTIE + '/serie.json', JSON.stringify(s));
  console.log('avis de', new Date(a.t).toISOString(), JSON.stringify(a.z), 'sources', [...new Set(Object.values(src))].join(), fs.statSync(SORTIE + '/serie.json').size, 'octets');
} catch (e) { console.log('::warning::Pas d’avis cette fois : ' + e.message); }
