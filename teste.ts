import * as M from './src/lib/motor.ts';import A from 'node:assert';
const x=M.INDICES.INPC,d=M.lerData;
A(x.v.length>=389);A.equal(x.v.slice(0,389).reduce((s,v,i)=>s+v*(i+1),0),3574478);
const c=(v:number,i:string,f:string,a=true,b=false)=>M.corrigir(x,v,d(i),d(f),a,b);
A.equal(((c(1,'11/2025','11/2026',false,true).fator!-1)*100).toFixed(2),'4.89');A.equal(((c(1,'12/2025','12/2026').fator!-1)*100).toFixed(2),'4.89');
A.equal(((c(1,'12/2025','11/2026',false,true).fator!-1)*100).toFixed(2),'4.67');
A.equal(c(1,'1/2024','1/2025').n,12);A.equal(c(1,'1/2024','1/2025',true,true).n,13);A.equal(c(5,'1/2024','1/2024').fator,1);A.equal(c(5,'1/2024','1/2024',false,false).fator,1);A(c(5,'1/2024','1/2060').erro);
A.equal(M.reais(123456789),'R$\u00a01.234.567,89');A.equal(M.num(-0.25,2),'-0,25');A.equal(M.reais(-5),'-R$\u00a00,05');
const p=(t:string)=>{const k=M.colunas(M.tabela(t));return k.D.map(r=>[M.lerValor(r[k.V]),M.rot(d(r[k.I])!),k.F<0?'':M.rot(d(r[k.F])!)].join('|')).join(' ')};
for(const t of['15/03/2018\t1.500,00\n01/2020\t20,00','1.500,00\t15/03/2018\n20,00\t01/2020','data;valor\n15/03/2018;1500,00\n01/01/2020;20','2018-03-15,1500.00\n2020-01-01,20.00','15/03/2018,1500,00\n01/01/2020,20,00','15/03/2018 1.500,00\n01/01/2020 R$ 20,00','15/03/2018,"1.500,00"\n01/01/2020,"20,00"'])A.equal(p(t),'1500|mar/2018| 20|jan/2020|',t);
A.equal(p('id;desc;valor;inicio;fim\n1;Aluguel;1500,00;15/03/2018;01/2020\n2;Luz;20,00;01/01/2020;01/2021'),'1500|mar/2018|jan/2020 20|jan/2020|jan/2021');
console.log('ok · DrCalc 3199,90 nov/2022 a dez/2026:',c(3199.9,'11/2022','12/2026'));
const big=Array.from({length:1e5},(_,i)=>`${String(i%28+1).padStart(2,'0')}/${String(i%12+1).padStart(2,'0')}/${2000+i%26}\t${M.num(i*1.37+10,2)}`).join('\n');
let t=performance.now();const L=M.tabela(big),t1=performance.now(),k=M.colunas(L),t2=performance.now();const g=d('12/2026');k.D.forEach(r=>M.corrigir(x,M.lerValor(r[k.V]),d(r[k.I]),g,true,false));console.log('100 mil linhas ms: ler',(t1-t).toFixed(0),'colunas',(t2-t1).toFixed(0),'corrigir',(performance.now()-t2).toFixed(0));
const k2=M.colunas(M.tabela('Relatório de casos\n\nCaso;Data;Réu;Valor envolvido;Valor envolvido atualizado\n1;03/11/2022;X;3199,90;\n\n2;01/2024;Y;10,00;'));
A.deepEqual([k2.I,k2.V,k2.H,k2.pula,k2.D.length],[1,3,4,3,3]);console.log('planilha com título ok');
A.equal(M.lerValor('0001234-56.2022.8.05.0001'),null);A.equal(M.lerValor('10,00-'),-10);
const k3=M.colunas(M.tabela('0001234-56.2022.8.05.0001;03/11/2022;3199,90'));A.deepEqual([k3.I,k3.V,k3.T],[1,2,0]);
// valores ambíguos nunca viram outro número
for(const [a,b] of [['3199.90,5',null],['1.500.00',null],['1,500,00',null],['12.34,56',null],['1.234.567,89',1234567.89],['1,234,567.89',1234567.89],['1234,56',1234.56],['3199.9',3199.9]] as const)A.equal(M.lerValor(a),b,a);
const cs=(t:string)=>{const k=M.colunas(M.tabela(t));return k.D.filter(r=>r.some(Boolean)).map(r=>[r[k.I],M.lerValor(r[k.V])].join('|')).join(' ')};
A.equal(cs('id,data,valor,Valor atualizado\n1,2022-11-03,3199.90,5\n2,,10.00,6'),'2022-11-03|3199.9 |10');
A.equal(cs('data,valor,parcelas\n2022-11-03,1500,10\n2020-01-05,2000,12'),'2022-11-03|1500 2020-01-05|2000');
A.equal(cs('data,valor\n03/11/2022,1500,00\n05/01/2020,20,50'),'03/11/2022|1500 05/01/2020|20.5');
A.equal(cs('Data,Valor\n03/11/2022,"1.500,00"\n,"20,50"'),'03/11/2022|1500 |20.5');
console.log('valores ambíguos ok');
// cabeçalho: linha incompleta nunca vira título
const cb=(t:string)=>{const k=M.colunas(M.tabela(t));return [k.cab?k.nome[k.V]:'-',k.pula,k.D.filter(r=>r.some(Boolean)).length,k.H].join('|')};
A.equal(cb('Processo;Data;Valor;Valor atualizado\n1;;1000,00;\n2;03/11/2022;5,00;'),'Valor|1|2|3');
A.equal(cb('Processo;Data;Valor\nA;a definir;1000,00\nB;;20,00\nC;03/11/2022;5,00'),'Valor|1|3|-1');
A.equal(cb('Relatório;;\n;;\nCaso;Data;Valor\nX;a definir;a apurar\nC;03/11/2022;5,00'),'Valor|3|2|-1');
A.equal(cb('03/11/2022;10,00\n;20,00'),'-|0|2|-1');
const am=M.colunas(M.tabela('Nome;Data nascimento;Data ajuizamento;Principal;Multa;Valor\nA;01/02/1960;03/11/2022;10,00;1,00;11,00'));
A.deepEqual([am.I,am.V,am.outrasI,am.outrasV],[2,5,[1],[3,4]]);
console.log('cabeçalho e ambiguidade ok');
const mk=(v:string,a:string)=>{if(/^\d{8}$/.test(v))return `${v.slice(0,2)}/${v.slice(2,4)}/${v.slice(4)}`;v=v.replace(/\/{2,}/g,'/');return v.length>a.length&&(/^\d{2}$/.test(v)||(/^\d{2}\/\d{2}$/.test(v)&&+v.slice(3)<=12))?v+'/':v};
const tecla=(s:string)=>[...s].reduce((t,c)=>mk(t+c,t),'');
for(const [a,b] of [['05032020','05/03/2020'],['05/03/2020','05/03/2020'],['03/2020','03/2020'],['5/3/2020','5/3/2020']])A.equal(tecla(a),b);A.equal(mk('05032020',''),'05/03/2020');console.log('máscara ok');
// mês antes do dia, data final e descrição
const co=(t:string)=>M.colunas(M.tabela(t));
const us=co('Data\tValor\n11/25/2022\t10,00\n02/04/2018\t20,00');A.deepEqual([us.I,us.qm[0],us.qb[0]],[0,1,0]);
A.equal(co('Data\tValor\n11/25/2022\t10,00\n25/04/2018\t20,00').qb[0],1);
A.equal(M.rot(M.lerData('02/04/2018',true)!),'fev/2018');A.equal(M.lerData('25/11/2022',true),null);
A.equal(co('date,amount\n11/25/2022,"1,234.50"\n12/30/2021,"2,000.00"').I,0);
const vd=co('Processo;Data da distribuição;Data da decisão final;Valor\nA;03/11/2020;05/05/2021;10,00');A.deepEqual([vd.I,vd.F,vd.outrasI],[1,-1,[2]]);
for(const h of['Data final','Data fim','Término','Até'])A.equal(co(`Data;${h};Valor\n03/11/2020;05/05/2021;10,00`).F,1,h);
A.equal(co('Nº;Processo;Autor;Data;Valor\n1;0000010-11.2020.8.05.0001;Ana;03/11/2020;10,00\n2;0000011-11.2020.8.05.0001;Rui;03/11/2020;10,00').T,1);
A.equal(co('Item;Autor;Data;Valor\n1;Ana;03/11/2020;10,00\n2;Rui;03/11/2020;10,00').T,1);A.equal(co('Nº;Data;Valor\n1;03/11/2020;10,00').T,0);
A.equal(M.porque('31/02/2020'),'Fevereiro de 2020 não tem dia 31.');console.log('ordem das datas ok');
A.equal(co('Data;Valor;Data da última atualização;Atualizado em\n03/11/2020;10,00;;').H,-1);A.equal(co('Data;Valor;Valor atualizado em 12/2026\n03/11/2020;10,00;').H,2);A.equal(co('Data;Valor;Atualizado\n03/11/2020;10,00;').H,2);
A.deepEqual(co('Dt Admissão;Data da despesa;Data do pagamento;Valor\n01/02/2010;03/11/2020;04/11/2020;10,00').outrasI.at(-1),0);
(await import('node:module')).registerHooks({resolve:(e,c,n)=>n(e.startsWith('@/')?new URL('./src/'+e.slice(2)+'.ts',import.meta.url).href:e,c)});
{const {calcular,selecao}=await import('./src/lib/calculo.ts');const kk=co('Data;Valor;Obs\n03/11/2020;10,00;\nLote B;;\n05/11/2020;;\nTOTAL;10,00;\nAssinatura: Fulano;;\nSalvador, 10/12/2026;;');
const r=calcular(kk,selecao(kk),{x,ind:'INPC',fim:d('12/2026')!,comIni:true,comFim:false},true,null,{});A.deepEqual([r.textos,r.ruins.map(l=>l.n0),r.totais.map(t=>t.n0),r.n],[[3,6,7],[4],[5],1]);}
console.log('rodapé e coluna de resultado ok');
for(const t of['Total','Valor total','TOTAL DEVIDO','Soma','Total R$','Subtotal','Sub-total:','Total da condenação'])A(M.ehTotal(['',t]),t);for(const t of['Totalmente pago','Somália','Aluguel total de maio'])A(!M.ehTotal([t]),t);console.log('rótulos de total ok');
{ // conferido no DrCalc em 23/12/2026: INPC-IBGE, atualização em dezembro/2026 e, no fim, outubro/2022 com deflação
const dr=[['28/12/2015',50000,86233.12],['10/03/2016',20000,33360.13],['14/04/2020',20000,28922.53],['02/06/2025',10000,10573.95],['01/12/2026',30000,30000]] as const;
for(const [q,v,e] of dr)A.equal(c(v,q,'12/2026').corr,Math.round(e*100),q);
for(const [q,v,e] of[['01/05/2022',1000,1000],['10/08/2022',30000,30000],['03/11/2021',1000,1059.62]] as const)A.equal(c(v,q,'10/2022').corr,Math.round(e*100),q);
A.equal(M.corrigir(x,1000,d('07/2022'),d('10/2022'),true,false,false).corr,98775);console.log('igual ao DrCalc ok');}

{ // colunas inteiras copiadas do Excel, com zero contábil
const v=M.semSobra('Data\t Valor \r\n24/10/2024\t R$ 43.041,17 \r\n15/12/2026\t R$ -   \r\n10/12/2026\t -   \r\n'+'\t\r\n'.repeat(1048572));A(v.length<120);
const k=M.colunas(M.tabela(v));A.deepEqual(k.D.map(r=>M.lerValor(r[k.V])),[43041.17,0,0]);
A.equal(M.semSobra('a;b;;\r\n;;;\r\n;;;'),'a;b;;');A.equal(M.semSobra('\t\r\n'),'');A.equal(M.lerValor('-'),null);console.log('coluna inteira ok');}
{ // rotina mensal: só entra o que o Banco Central e o Ipea publicam igual
const {novos,grava,SERIES}=await import('./atualiza.mjs'),{readFileSync}=await import('node:fs'),s=SERIES[0],v=x.v.slice(0,389),texto=readFileSync(new URL('./src/lib/series.ts',import.meta.url),'utf8');
const dia=(k:number)=>`01/${String(k%12+1).padStart(2,'0')}/${Math.floor(k/12)}`,per=(k:number)=>`${Math.floor(k/12)}${String(k%12+1).padStart(2,'0')}`;
const fontes=(bc:number[],ib=bc)=>({espera:0,hoje:new Date(2027,0,12),busca:async(u:string)=>({ok:true,json:async()=>u.includes('bcb')?bc.map((n,i)=>({data:dia(s.inicio+i),valor:(n/100).toFixed(2)})):({value:ib.map((n,i)=>({VALDATA:per(s.inicio+i).replace(/(....)(..)/,'$1-$2-01T00:00:00-03:00'),VALVALOR:n/100}))})})}) as any;
A.deepEqual((await novos(s,v,fontes(v))).chegou,[]);A.deepEqual((await novos(s,v,fontes([...v,37,-5]))).chegou,[37,-5]);
A.deepEqual((await novos(s,v,fontes([...v,37],v))).chegou,[]); // falta no Ipea: espera
await A.rejects(novos(s,v,fontes([...v,37],[...v,38])),/diverge/);await A.rejects(novos(s,v,fontes([...v.slice(0,100),999,...v.slice(101)])),/mudou/);await A.rejects(novos(s,v,fontes([...v,812])),/alto demais/);
await A.rejects(novos(s,v,{...fontes(v),hoje:new Date(2027,0,20)}),/não saiu/);await A.rejects(novos(s,v,{...fontes(v),busca:async()=>({ok:false,status:503})}),/não respondeu/);
const t2=grava(texto,s,[...v,37,-5]);A(/\/\* 2026 \*\/ [^\n]*, 41, 37,\n  \/\* 2027 \*\/ -5,\n\]/.test(t2),t2.slice(-200));console.log('rotina dos índices ok');}

{ // segurança e arquivos fora do padrão
const {lerFolha,compartilhados}=await import('./src/lib/folha.ts'),{csvPreenchido}=await import('./src/lib/baixar.ts'),{calcular,selecao}=await import('./src/lib/calculo.ts');
const cx={comp:['Data','Valor','1.500,00'],datas:[false,true],d1904:false},ws=(d:string,a='')=>`<worksheet>${a}<sheetData>${d}</sheetData></worksheet>`,le=(s:string)=>lerFolha(s,cx).L,rapido=(f:()=>void)=>{const t=performance.now();try{f()}catch{}const ms=performance.now()-t;A(ms<1500,`lento: ${ms}`)};
const linha='<row r="1"><c r="A1" s="1"><v>44868</v></c><c r="B1"><v>1000</v></c></row>';
A.deepEqual(le(ws(linha)),[['03/11/2022','1000']]);
A.deepEqual(le(ws("<row r='1'><c r='A1' s='1'><v>44868</v></c><c r='B1' t='s'><v>2</v></c></row>")),[['03/11/2022','1.500,00']]); // aspas simples
A.deepEqual(le(ws('<row r="1"><c\n r = "A1"\n s="1"><v>44868</v></c></row>')),[['03/11/2022']]);
for(const ruim of[ws(linha+'<!--<row r="1"><c r="B1"><v>9000</v></c></row>-->'),ws('<![CDATA['+linha+']]>'),ws(linha)+'<sheetData><c r="B1"><v>9</v></c></sheetData>',ws(linha+'</c>'),ws('<row r="999999999"><c r="A999999999"><v>1</v></c></row>'),ws('<row r="1"><c r="ZZZZZ1"><v>1</v></c></row>')])A.throws(()=>le(ruim),/formato/,ruim.slice(0,60));
A.deepEqual(lerFolha(ws(linha)+'<extLst><c r="B1"><v>9000</v></c></extLst>',cx).L,[['03/11/2022','1000']]); // fora da tabela não conta
A.deepEqual([...lerFolha(ws(linha,'<cols><col min="2" max="3" hidden="1" width="9"/></cols>'),cx).colOcultas],[1,2]);
A.throws(()=>compartilhados('<sst><!--x--><si><t>a</t></si></sst>'));
for(const s of['</c>'.repeat(6e5),'<c>'.repeat(6e5),'<row>'.repeat(4e5),'<c r="A1" t="inlineStr"><is><tx</c>','<c r="A1" t="inlineStr"><is>'+'<rPh>'.repeat(2e5)+'</is></c>'])rapido(()=>le(ws(s)));
rapido(()=>compartilhados('<sst><si><t>a</t></si><si'));rapido(()=>M.colunas(M.tabela('Data;'+'valor'.repeat(72000)+'\n03/11/2022;10,00')));
const k9=M.colunas(M.tabela('Data;Valor\n03/11/2022;10,00\nTotal;10,00')),t9=performance.now();calcular(k9,selecao(k9),{x,ind:'INPC',fim:d('12/2026')!,comIni:true,comFim:false,piso:true},true,new Map([[3,'SUM(B2:B99999999999999)']]),{});A(performance.now()-t9<500);
const us=M.colunas(M.tabela('Date,Amount\n2022-11-03,"1,234"\n2022-11-04,"25,000"')),cu=calcular(us,selecao(us),{x,ind:'INPC',fim:d('12/2026')!,comIni:true,comFim:false,piso:true},true,null,{});A.deepEqual(cu.linhas.map(l=>l.orig),[123400,2500000]);
A(!M.milharUS(['1.234','2.500'])&&!M.milharUS(['1,234','3.199,90'])&&M.milharUS(['1,234.50']));
A.equal(M.separador('Data;Valor;Obs\n03/11/2022;10,00;a\tb'),';');A.equal(M.separador('a\tb;c\n1\t2'),'\t');
const arq=(t:string)=>{const L=M.tabela(t),k=M.colunas(L),s=selecao(k);return csvPreenchido({nome:'a.csv',aba:0,linhas:L,sep:';'} as any,calcular(k,s,{x,ind:'INPC',fim:d('12/2026')!,comIni:true,comFim:false,piso:true},true,null,{}),k,s,k.nome.length,{})};
const sai=arq('Data;Valor;Obs;Tel\n03/11/2022;-10,00; =HYPERLINK("http://x");+55 71 99999-0000\n04/11/2022;5,00;@SUM(1);-');A(sai.includes(`"'=HYPERLINK(""http://x"")"`)&&sai.includes("'@SUM(1)")&&sai.includes(';+55 71 99999-0000;')&&sai.includes(';-10,00;')&&/;-;/.test(sai),sai);
console.log('segurança ok');}
{ // meses novos na página: só encerrados, no formato certo, até 5% e iguais nas duas fontes
const {mesesNovos}=await import('./src/lib/indices.ts'),u=M.kN(x),hoje=new Date(Math.floor((u+3)/12),(u+3)%12,15),dia=(k:number)=>`01/${String(k%12+1).padStart(2,'0')}/${Math.floor(k/12)}`,per=(k:number)=>`${Math.floor(k/12)}${String(k%12+1).padStart(2,'0')}`,real=globalThis.fetch;
const com=async(bc:string[],ib=bc,q=hoje)=>{globalThis.fetch=(async(url:string)=>({ok:true,json:async()=>url.includes('bcb')?[{data:dia(u),valor:'0.41'},...bc.map((v,i)=>({data:dia(u+1+i),valor:v}))]:[{resultados:[{series:[{serie:Object.fromEntries(ib.map((v,i)=>[per(u+1+i),v]))}]}]}]})) as any;try{return await mesesNovos(x,q)}finally{globalThis.fetch=real}};
A.deepEqual(await com(['0.37','-0.05']),[37,-5]);A.deepEqual(await com(['0.1','0.2','0.3','0.4']),[10,20]); // o mês corrente e os futuros não entram
A.deepEqual(await com(['0.37','0.10'],['0.37']),[37]);for(const [b,i] of[[['50.00']],[['0,41']],[['41']],[['0.37'],['0.38']],[['0.37abc']],[['1e1']]] as any)await A.rejects(com(b,i),undefined,String(b));console.log('meses novos ok');}
{ // conferência mensal: tudo igual fica verde, e qualquer troca aparece no relatório
const {confere,relatorio}=await import('./confere.mjs'),{situacao}=await import('./src/lib/conferencia.ts');
const y={...x,v:x.v.slice(300,340)},K=M.k0(x)+300;y.ano=Math.floor(K/12);y.mes=K%12+1;const per=(k:number)=>`${Math.floor(k/12)}${String(k%12+1).padStart(2,'0')}`;
const fontes=(bc=y.v,ib=y.v,calc='ok')=>async(u:string,o:any)=>{
  if(u.includes('CALCIDADAO')){if(calc==='fora')throw Error('sem rede');const p=o.body as URLSearchParams,k=(t:string)=>{const[m,a]=p.get(t)!.split('/').map(Number);return a*12+m-1};
    let f=1;for(let q=k('dataInicial');q<=k('dataFinal');q++)f*=1+y.v[q-K]/1e4;f=Math.round(f*1e7)/1e7+(calc==='errada'?1e-6:0);const c=+p.get('valorCorrecao')!.replace(',','.');
    return{ok:true,arrayBuffer:async()=>new TextEncoder().encode(`<td>Indice de correcao no periodo</td><td>${f.toFixed(8).replace('.',',')}</td><td>Valor corrigido na data final</td><td>R$&nbsp;${(c*f).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+,)/g,'.')} (REAL)</td>`.replace('Indice','\u00cdndice')).buffer}}
  const linhas=(v:number[],i0=0)=>({value:v.map((n,i)=>({VALDATA:per(K+i+i0).replace(/(....)(..)/,'$1-$2-01T00:00:00-03:00'),VALVALOR:n}))});let N=100;
  return{ok:true,json:async()=>u.includes('bcb')?bc.map((n,i)=>({data:`01/${per(K+i).slice(4)}/${per(K+i).slice(0,4)}`,valor:(n/100).toFixed(2)})):u.includes('INPCBR12')?linhas(ib.map(n=>n/100)):linhas([100,...y.v.map(n=>N*=1+n/1e4)],-1)}};
const roda=(b:any)=>confere('INPC',y,{semente:7,busca:b,espera:0,pausa:0,dia:'2026-12-23'}),itens=(r:any)=>Object.fromEntries(r.rodada.itens.map((i:any)=>[i.id,i.ok]));
const bom=await roda(fontes());A.equal(bom.rodada.ok,true,JSON.stringify(bom));A.equal(bom.rodada.itens[2].casos,40*41/2*10);A(bom.rodada.itens.every((i:any)=>i.casos===i.iguais&&i.casos>0));
const outra=[...y.v];outra[5]+=1;let r=await roda(fontes(outra));A.deepEqual(itens(r),{bc:false,ipea:true,conta:false,numero:true,calculadora:true});A.match(relatorio(r.rodada,r.fora),/há diferença ❌[\s\S]*## Diferenças/);
A.equal(itens(await roda(fontes(y.v,outra))).ipea,false);A.equal(itens(await roda(fontes(y.v,y.v,'errada'))).calculadora,false);
r=await roda(fontes(y.v,y.v,'fora'));A.equal(r.rodada.ok,true);A.equal(r.rodada.itens[4].semResposta,true);await A.rejects(roda(async()=>({ok:false,status:503})),/não respondeu/);
const q=bom.rodada;A.equal(situacao(q,new Date(2027,0,20)),'certo');A.equal(situacao(q,new Date(2027,1,20)),'atrasado');A.equal(situacao({...q,ok:false},new Date(2026,11,24)),'diferente');A.equal(situacao(undefined),'atrasado');console.log('conferência ok');}
