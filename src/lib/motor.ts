import {INPC} from "./series.ts";
export type Indice={nome:string;sgs:number;sidra:[tabela:number,variavel:number];ipea:[variacao:string,numeroIndice:string];ano:number;mes:number;fonte:string;v:number[]};
export type Colunas={D:string[][];nome:string[];V:number;I:number;F:number;T:number;H:number;pula:number;cab:boolean;qd:number[];qv:number[];outrasI:number[];outrasV:number[];certoV:boolean;qm:number[];qb:number[]};
export type Resultado={erro?:'dupla'|'ini'|'valor'|'fim'|'ordem'|'antes'|'depois';fator?:number;a?:number;b?:number;n?:number;orig?:number;corr?:number;piso?:boolean};
// Para incluir outro índice, acrescente um item: ano e mês da primeira variação e a lista mensal de series.ts. Inclua também em atualiza.mjs. O confere.mjs confere todos os que estiverem aqui.
export const INDICES: Record<string, Indice> = {
INPC:{nome:'INPC (IBGE)',sgs:188,sidra:[1736,44],ipea:['PRECOS12_INPCBR12','PRECOS12_INPC12'],ano:1994,mes:7,fonte:'IBGE, tabela 1736 do Sidra, conferida com a série 188 do Banco Central',v:INPC}
};
export const EM_BREVE=['IPCA','IPCA-E','IGP-M','Selic'];
export const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
export const k0=(x:Indice)=>x.ano*12+x.mes-1, kN=(x:Indice)=>k0(x)+x.v.length-1;      // mês vira um número contínuo
export const rot=(k:number)=>MES[k%12]+'/'+Math.floor(k/12);
/** Lê a data inteira: k é o mês contado desde o ano zero, d é o dia (1 quando só vem mês e ano). md: mês antes do dia. */
export function lerDia(s:any,md=false):{k:number,d:number}|null{
  if(s==null||s===''||s.length>40||!/\d/.test(s))return null; // texto longo ou sem número nunca é data
  s=String(s??'').trim().toLowerCase().replace(/\s+\d{1,2}:\d{2}.*$/,'').replace(/t\d{2}:.*$/,'');let m:any,a:number,me:number,d=1;
  if(m=s.match(/^(\d{4})[-\/.](\d{1,2})(?:[-\/.](\d{1,2}))?$/)){a=+m[1];me=+m[2];d=+(m[3]||1)}
  else if(m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})$/)){d=+m[md?2:1];me=+m[md?1:2];a=+m[3]}
  else if(m=s.match(/^(\d{1,2})[-\/](\d{4})$/)){me=+m[1];a=+m[2]}
  else if(m=s.match(/^(?:(\d{1,2})[-\/ ](?:de )?)?([a-zç]{3,9})\.?(?:[-\/ ]| de )(\d{4}|\d{2})$/)){d=+(m[1]||1);me=MES.indexOf(m[2].slice(0,3))+1;a=+m[3]}
  else return null;
  if(a<100)a+=a<70?2000:1900;
  if(a<1900||a>2200||me<1||me>12||d<1||d>new Date(a,me,0).getDate())return null;
  return {k:a*12+me-1,d};
}
export const lerData=(s:any,md=false):number|null=>lerDia(s,md)?.k??null;
const EXTENSO=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
export const diaBR=({k,d}:{k:number,d:number})=>`${String(d).padStart(2,'0')}/${String(k%12+1).padStart(2,'0')}/${Math.floor(k/12)}`;
/** Por que esse texto não é uma data. */
export function porque(v:string){if(/^#{3,}$/.test(v))return 'O Excel copiou #### porque a coluna está estreita.';const m=v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
  if(m&&lerDia(v,true)&&+m[2]>12)return `“${v}” está com o mês antes do dia.`;
  if(m&&(+m[2]<1||+m[2]>12))return `Não existe mês ${m[2]}. A ordem é dia, mês e ano.`;
  if(m)return `${EXTENSO[+m[2]-1]} de ${m[3]} não tem dia ${+m[1]}.`;
  return `“${v}” não é uma data.`}
/** us: a coluna usa vírgula de milhar (1,234.50), então 1,234 também é mil duzentos e trinta e quatro. */
export function lerValor(s:any,us=false):number|null{
  if(s==null||s===''||s.length>40)return null;
  if(/^\s*R\$\s*-\s*$/i.test(s))return 0; // zero no formato contábil do Excel
  s=String(s??'').trim();let neg=/^\(.*\)$/.test(s)||/^(R\$\s*)?[-−]|-$/.test(s);
  s=s.replace(/r\$|[\s\u00a0()]/gi,'').replace(/^[-−]|-$/g,'');if(!/^\d[\d.,]*$/.test(s))return null;
  const p=s.lastIndexOf('.'),c=s.lastIndexOf(',');
  if(p>=0&&c>=0){const mil=p>c?',':'.',int=s.slice(0,Math.max(p,c)).split(mil);if(int[0].length>3||int.slice(1).some(g=>!/^\d{3}$/.test(g)))return null;s=s.split(mil).join('').replace(',','.')}
  else if(c>=0&&us&&/^\d{1,3}(,\d{3})+$/.test(s))s=s.replace(/,/g,'');
  else if(c>=0){if(s.split(',').length>2){if(!/^\d{1,3}(,\d{3})+$/.test(s))return null;s=s.replace(/,/g,'')}else s=s.replace(',','.')}
  else if(p>=0&&s.split('.').length>2&&!/^\d{1,3}(\.\d{3})+$/.test(s))return null;
  else if(p>=0&&(s.split('.').length>2||/^[1-9]\d{0,2}\.\d{3}$/.test(s)))s=s.replace(/\./g,'');
  const n=+s;return isFinite(n)?(neg?-n:n):null;
}
/** Copiar a coluna inteira no Excel traz mais de um milhão de linhas vazias: corta depois da última com conteúdo. */
export function semSobra(t:string):string{let i=t.length;while(i&&' \t\r\n;,'.includes(t[i-1]))i--;
  if(!i)return'';const f=t.indexOf('\n',i);return f<0?t:t.slice(0,t[f-1]==='\r'?f-1:f)}
/** “R$ -” e “ -   ” são o zero do formato contábil do Excel; um traço digitado sozinho não tem os espaços. */
const celula=(c:string)=>{const x=c.trim();return x.endsWith('-')&&(/^R\$\s*-$/i.test(x)||(x==='-'&&/ {2,}$/.test(c)))?'0,00':x};
function csv(t:string,sep:string):string[][]{const o:string[][]=[];let l:string[]=[],c='',q=false;
  for(let i=0;i<t.length;i++){const h=t[i];
    if(q){if(h==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=h}
    else if(h==='"'&&c.trim()===''){q=true;c=''}else if(h===sep){l.push(celula(c));c=''}
    else if(h==='\n'){l.push(celula(c));o.push(l);l=[];c=''}else if(h!=='\r')c+=h}
  l.push(celula(c));o.push(l);while(o.length&&!cheia(o.at(-1)!))o.pop();return o}
const cheia=(r:string[])=>r.some(x=>x!=='');
const RD=/\d{4}-\d{1,2}(?:-\d{1,2})?|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}\/\d{4}|[a-zç]{3,9}\/\d{2,4}/gi;
/** 11/25/2022: mês antes do dia, como nos Estados Unidos. */
export const mesAntes=(s:string)=>/^\s*(0?[1-9]|1[0-2])[\/.-](1[3-9]|2\d|3[01])[\/.-](\d{4}|\d{2})\b/.test(s)&&lerDia(s,true)!=null;
const ehData=(s:any)=>lerData(s)!=null||mesAntes(String(s??''));
/** Linha de total da planilha: não é um valor a corrigir. */
export const ehTotal=(r:string[])=>r.some(c=>c.length<45&&/^((valor|vlr\.?|soma)\s+)?(sub-?\s?)?tota(l|is)(?!\p{L})|^soma(?!\p{L})/iu.test(c));
/** O separador é o que aparece em mais linhas do começo: um tab perdido dentro de uma célula não conta. */
export function separador(t:string):'\t'|';'|','{const l=t.slice(0,50_000).split('\n').filter(x=>x.trim()).slice(0,30),n=(s:string)=>l.filter(x=>x.includes(s)).length,tb=n('\t'),pv=n(';');
  return tb&&tb>=pv?'\t':pv?';':','}
/** 1,234 e 25,000 sem centavos, e nenhum valor à brasileira na coluna: a vírgula é de milhar. */
export const milharUS=(v:string[])=>v.some(s=>/\d,\d{3}\.\d/.test(s))||(v.some(s=>/^\D*[1-9]\d{0,2}(,\d{3})+\D*$/.test(s))&&!v.some(s=>/,\d{1,2}\D*$|\d\.\d{3}\D*$/.test(s)));
export function tabela(t:string):string[][]{ // texto -> linhas de células
  t=semSobra(t).replace(/^\ufeff/,'').replace(/^sep=.\r?\n/i,'');
  const sep=separador(t);if(sep!==',')return csv(t,sep);
  const v=csv(t,','),bom=v.filter(r=>r.length>1&&r.some(c=>ehData(c))&&r.some(c=>!ehData(c)&&lerValor(c)!=null));
  const uteis=v.filter(cheia),n=uteis[0]?.length,iguais=uteis.every(r=>r.length===n);
  if(bom.length&&(bom.length>=uteis.length-1||iguais)){
    // "15/03/2018,1500,00": decimal com vírgula sem aspas
    const temCab=!uteis[0].some(c=>ehData(c));
    if((temCab?uteis[0].length<bom[0].length:bom[0].length===3)&&bom.every(r=>r.some((c,i)=>/^[\d.]+$/.test(c)&&!ehData(c)&&/^\d{2}$/.test(r[i+1]||''))))
      return v.map(r=>{const i=r.findIndex((c,i)=>/^[\d.]+$/.test(c)&&!ehData(c)&&/^\d{2}$/.test(r[i+1]||''));return i<0?r:[...r.slice(0,i),r[i]+','+r[i+1],...r.slice(i+2)]});
    return v}
  return t.trimEnd().split(/\r?\n/).map(l=>{if(!l.trim())return[]; // colado sem separador
    const d=((l.match(RD)||[]) as string[]).filter(x=>ehData(x));if(!d.length){const w=l.trim().split(/\s{2,}|\s(?=data)/i);return w}
    let r=l;d.forEach(x=>r=r.replace(x,' '));const n=(r.match(/[-(]?(?:R\$\s*)?-?\d[\d.,]*\)?/gi)||[] as string[]).map(x=>x.replace(/[.,]+$/,''));
    return [d[0],n.at(-1)??r.trim(),...d.slice(1)]});
}
const memo=new WeakMap<string[][],Colunas>();
export function colunas(L:string[][]):Colunas{let c=memo.get(L);if(!c)memo.set(L,c=detecta(L));return c}
function detecta(L:string[][]):Colunas{ // descobre cabeçalho e o papel de cada coluna
  let n=0;for(const r of L)if(r.length>n)n=r.length;
  // Pula títulos acima da tabela: o cabeçalho é a linha logo antes dos dados
  const dt=(r:string[])=>r.some(c=>ehData(c)),vl=(r:string[])=>r.some(c=>c!==''&&!ehData(c)&&lerValor(c)!=null);
  let p=L.findIndex(r=>dt(r)&&vl(r)),hd=-1;
  const cabe=(r:string[])=>r.filter(c=>/^(data|dt\b|valor|vencimento|principal|in[ií]cio)|\b(data|valor)\b|r\$/i.test(c)).length;
  if(p<0){p=L.length&&!dt(L[0])&&!vl(L[0])?1:0;hd=p-1}
  // Sobe a partir da primeira linha completa: linha com data ou valor também é dado, mesmo faltando o outro
  else for(let q=p-1;q>=0;q--){if(!cheia(L[q]))continue;if(dt(L[q])||vl(L[q])){p=q;continue}
    let u=q-1;while(u>=0&&!cheia(L[u]))u--;
    if(u>=0&&cabe(L[u])>cabe(L[q])&&!dt(L[u])&&!vl(L[u])){p=q;continue}
    hd=q;break}
  const cab=hd>=0&&cheia(L[hd])?L[hd]:null;if(cab)p=hd+1;const D=L.slice(p),cheias=D.filter(cheia);
  const nome=[...Array(n)].map((_,i)=>cab?.[i]||'Coluna '+(i+1));
  const curto=cab?.map(c=>c.slice(0,200)),tem=(i:number,re:RegExp)=>!!curto&&re.test(curto[i]||'');
  // Uma passada só: datas, valores, mês antes do dia, dia maior que 12 e células cheias de cada coluna
  const zeros=()=>Array<number>(n).fill(0),qd=zeros(),qv=zeros(),qm=zeros(),qb=zeros(),ch=zeros();
  for(const r of cheias)for(let i=0;i<r.length;i++){const c=r[i];if(!c)continue;ch[i]++;if(c.length>40||!/\d/.test(c))continue;
    if(lerData(c)!=null){qd[i]++;if(/^(1[3-9]|2\d|3[01])[\/.-]\d{1,2}[\/.-]/.test(c))qb[i]++}else if(mesAntes(c)){qd[i]++;qm[i]++}else if(lerValor(c)!=null)qv[i]++}
  const ds=nome.map((_,i)=>i).filter(i=>qd[i]>0&&(qd[i]>=ch[i]/2||tem(i,/^(data|dt)\b|vencimento/i))),vs=nome.map((_,i)=>i).filter(i=>qv[i]>0&&qv[i]>=ch[i]/2&&!ds.includes(i));
  const ja=/atualizad|corrigid|reajustad/i,cand=vs.filter(i=>!tem(i,ja)),VAL='(valor|vlr|vl|vr)\\b\\.?',nao=/\b(vara|ano|qtd|quantidade|parcelas?|c[oó]digo|n[uú]mero|processo|id|item|linha|dias|meses)\b|n[º°o]\b/i,
    porNome=cand.find(i=>tem(i,new RegExp(VAL+'.*(envolvid|original|nominal|principal|hist[oó]ric|devid|causa)','i')))??cand.find(i=>tem(i,new RegExp('^'+VAL+'( \\(?r\\$\\)?)?$','i')))??cand.find(i=>tem(i,new RegExp(VAL+'|quantia|principal|montante|r\\$','i'))),
    V=porNome??cand.find(i=>!tem(i,nao)&&D.some(r=>/[.,]\d{2}\b|r\$/i.test(r[i]||'')))??cand.filter(i=>!tem(i,nao)).at(-1)??cand.at(-1)??-1;
  const F=ds.find(i=>tem(i,/\b(fim|final|t[ée]rmino)\b|\bat[ée](?!\p{L})/iu)&&!tem(i,/decis|senten|ac[óo]rd|tr[âa]nsit|laudo|parecer/i))??(ds.length===2&&!cab?ds[1]:-1);
  const I=ds.find(i=>i!==F&&tem(i,/in[ií]cio|inicial|come[çc]o/i))??ds.find(i=>i!==F&&tem(i,/^(data|dt\.?)( base)?$|(distribui|ajuiza|venciment|evento|fato|desembolso|pagamento|cita[çc])/i))??ds.find(i=>i!==F&&tem(i,/^(data|dt)\b/i)&&!tem(i,/nasc|admiss|demiss|cadastr|atualiza/i))??ds.find(i=>i!==F&&!tem(i,/nasc|admiss/i))??ds.find(i=>i!==F)??-1;
  const pessoal=(i:number)=>+tem(i,/nasc|admiss|demiss/i),outrasI=cab?ds.filter(i=>i!==I&&i!==F&&!tem(i,/atualiza|cadastr/i)).sort((a,b)=>pessoal(a)-pessoal(b)):[],outrasV=cab?cand.filter(i=>i!==V&&(porNome!==undefined?tem(i,/\b(valor|vlr|vl|vr)\b|principal|quantia|montante|saldo|multa|custas|r\$/i):!tem(i,nao))):[];
  // A descrição identifica a linha: número do processo, nome da parte ou o primeiro texto. Contagem 1, 2, 3 só em último caso
  const livres=nome.map((_,i)=>i).filter(i=>i!==V&&ch[i]>0&&!ds.includes(i)&&!tem(i,ja)),amostra=cheias.slice(0,20);
  const conta=(i:number)=>tem(i,/^(n[º°o.]*|n[uú]m\.?|item|id|seq\S*|ordem|linha|#)$/i)||(amostra.length>1&&amostra.every((r,j)=>!j||(+r[i]>0&&+r[i]===+amostra[j-1][i]+1)));
  const cheio=(i:number)=>ch[i]>=cheias.length/2,ehNum=(i:number)=>amostra.filter(r=>/\d{7}-?\d{2}\.?\d{4}\.?\d/.test((r[i]||'').slice(0,60))).length>=amostra.length/2;
  const T=livres.find(ehNum)??livres.find(i=>cheio(i)&&tem(i,/processo|autos/i))??livres.find(i=>cheio(i)&&tem(i,/autor|parte|réu|reclamante|requerente|exequente|credor|cliente|nome|descri|hist[óo]rico|\bcaso\b/i))??livres.find(i=>!conta(i)&&qv[i]<ch[i]/2)??livres.find(i=>!conta(i))??livres[0]??-1;
  if(!cab){if(I>=0)nome[I]='Data de início';if(V>=0)nome[V]='Valor';if(F>=0)nome[F]='Data final';if(T>=0)nome[T]='Descrição'}
  return {D,nome,V,I,F,T,H:cab?cab.findIndex((c,i)=>ja.test(c)&&!ds.includes(i)&&(/\b(valor|vlr|vl|vr|total|saldo)\b|r\$/i.test(c)||!/\b(data|dt|em|por)\b|\bat[ée](?!\p{L})/iu.test(c))):-1,pula:p,cab:!!cab,qd,qv,qm,qb,outrasI,outrasV,certoV:porNome!==undefined||cand.length<2||!cab};
}
const cache=new Map<string,number>();
export function limparCache(){cache.clear()}
/** Fator acumulado de a até b (inclusive), sem arredondar, como no DrCalc. Guardado por período: milhares de linhas repetem as mesmas datas. */
function fatorDe(x:Indice,a:number,b:number){const c=x.sgs+':'+a+':'+b;let f=cache.get(c);
  if(f===undefined){let p=1;for(let k=a;k<=b;k++)p*=1+x.v[k-k0(x)]/10000;f=p;cache.set(c,f)}return f}
/** Em cima do meio centavo, a última casa do número decide para que lado arredondar: aí a conta é refeita só com inteiros. */
function exato(x:Indice,c:number,a:number,b:number){let n=1n,d=1n;for(let k=a;k<=b;k++){n*=BigInt(10000+x.v[k-k0(x)]);d*=10000n}return Number((2n*BigInt(c)*n+d)/(2n*d))}
export function corrigir(x:Indice,valor:number|null,i:number|null,f:number|null,comIni:boolean,comFim:boolean,piso=true):Resultado{
  if(i==null)return{erro:'ini'};if(valor==null)return{erro:'valor'};if(f==null)return{erro:'fim'};
  if(f<i)return{erro:'ordem'};
  if(i<k0(x))return{erro:'antes'};
  const a=comIni?i:i+1,b=comFim?f:f-1;
  if(b>kN(x))return{erro:'depois'};
  const fator=fatorDe(x,a,b),c=Math.round(Math.abs(valor)*100+1e-6)*Math.sign(valor);
  const bruto=Math.abs(c)*fator;let corr=(Math.abs(bruto%1-.5)<bruto*1e-12+1e-9?exato(x,Math.abs(c),a,b):Math.round(bruto))*Math.sign(c);const segura=piso&&Math.abs(corr)<Math.abs(c);if(segura)corr=c; // deflação não deixa abaixo do original
  return{fator,a,b,n:Math.max(0,b-a+1),orig:c,corr,piso:segura||undefined};
}
// Formatação própria: bem mais rápida que toLocaleString em tabelas longas
export function num(n:number,d:number,mil=true){const s=Math.abs(n).toFixed(d),[i,f]=s.split('.');return(n<0&&+s!==0?'-':'')+(mil?i.replace(/\B(?=(\d{3})+$)/g,'.'):i)+(f?','+f:'')}
export const reais=(c:number)=>(c<0?'-':'')+'R$\u00a0'+num(Math.abs(c)/100,2);
