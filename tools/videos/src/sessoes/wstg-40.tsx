import { Fragment, type FC } from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import dur from '../../roteiros/wstg-40.dur.json';
import { C, FPS, Fecho, Nota, Pausa, criarSessao, on } from '../base';

const {ini,fim,pausas,Tela,montar}=criarSessao('wstg-40',dur,{s3:4},(k)=>/^s/.test(k)||k==='c5'?'Filtro do exemplo do guia · WSTG-ATHZ-01':'Traversal de diretório · WSTG-ATHZ-01');
const W=50;
/** Valor caractere a caractere: troca "/" por "\", marca cada "..\" e apaga; os que sobram deslizam e se juntam. */
const Valor:FC<{v:string;troca:number;marca:number;apaga:number;corFinal:string}>=({v,troca,marca,apaga,corFinal})=>{
 const f=useCurrentFrame();const t=v.replaceAll('/','\\');const fora=new Set<number>();
 for(let i=0;(i=t.indexOf('..\\',i))>=0;i+=3)[0,1,2].forEach(x=>fora.add(i+x));
 const nT=on(f,troca),nM=on(f,marca),nA=on(f,apaga),nJ=on(f,apaga+.5,24);let vivos=0;const sobra=v.length-fora.size;
 return <div style={{position:'relative',height:96,width:v.length*W,margin:'0 auto'}}>{[...v].map((c,i)=>{
  const ap=fora.has(i);const idx=ap?i:vivos++;const x=ap?i*W:interpolate(nJ,[0,1],[i*W,(idx+(v.length-sobra)/2)*W]);
  const barra=c==='/';return <div key={i} style={{position:'absolute',left:x,width:W-4,height:88,display:'flex',alignItems:'center',justifyContent:'center',fontSize:76,
   opacity:ap?1-nA:1,transform:ap?`translateY(${nA*50}px)`:undefined,
   background:ap&&nM>0?C.vermT:C.sup,border:`3px solid ${ap&&nM>.5?C.verm:!ap&&nJ>.9?corFinal:C.st}`,
   color:barra&&nT>.5&&nM<.1?C.ambar:ap&&nM>.5?C.verm:C.txt}}>{barra&&nT>.5?'\\':c}</div>})}</div>};
const Passos:FC<{t:[number,string][]}>=({t})=>{const f=useCurrentFrame();return <div style={{display:'flex',gap:20,justifyContent:'center',marginTop:50}}>{t.map(([s,x],i)=>{const ativo=f>=s*FPS&&(i===t.length-1||f<t[i+1][0]*FPS);return <div key={i} style={{fontSize:32,padding:'10px 22px',border:`3px solid ${ativo?C.verde:C.st}`,color:ativo?C.txt:C.sec,background:ativo?C.verdeT:C.sup,opacity:f>=s*FPS?1:.35}}>{i+1}. {x}</div>})}</div>};

const Barra:FC<{v:string;cor?:string;op?:number}>=({v,cor=C.verde,op=1})=><div style={{border:`3px solid ${C.st}`,background:C.sup,padding:'16px 26px',fontSize:44,margin:'0 auto',width:'fit-content',whiteSpace:'pre'}}><span style={{color:C.sec}}>vitrine.exemplo/index.php?file=</span><span style={{color:cor,opacity:op}}>{v}</span></div>;
/** As pastas do servidor. `n` = quantas pastas o pedido já voltou (0 = arquivos, 2 = C:\). */
const Pastas:FC<{n?:number;seta?:number;promo?:number;boot?:number;alvo?:boolean}>=({n=0,seta=1,promo=1,boot=1,alvo})=><div style={{position:'relative',width:860,margin:'0 auto'}}>
 {['C:\\','site','arquivos'].map((p,i)=><div key={p} style={{marginLeft:i*90,height:76,marginBottom:14,display:'flex',alignItems:'center',paddingLeft:24,fontSize:42,background:C.sup,border:`3px solid ${i===0?(alvo?C.verm:C.st):C.verde}`}}>{p}
  {i===0&&<span style={{color:C.verm,fontSize:34,marginLeft:24,opacity:boot}}>boot.ini · arquivo do Windows</span>}
  {i===1&&<span style={{color:C.verde,fontSize:30,marginLeft:24}}>pasta do site</span>}
  {i===2&&<span style={{color:C.txt,fontSize:34,marginLeft:24,opacity:promo}}>promo.html</span>}</div>)}
 <div style={{position:'absolute',left:(2-n)*90-64,top:(2-n)*90+12,fontSize:52,color:n>1?C.verm:C.ambar,opacity:seta}}>▶</div></div>;
const C1=()=>{const f=useCurrentFrame(),t=ini('c1');return <Tela k="c1" titulo="A loja Vitrine">
 <div style={{opacity:on(f,t[0])}}><Barra v="promo.html" cor={f>t[2]*FPS?C.verde:C.sec}/></div>
 <div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:40,marginTop:56,opacity:on(f,t[1])}}>
  <div style={{border:`3px solid ${C.st}`,background:C.sup,padding:'26px 34px',fontSize:40}}>servidor<div style={{color:C.verde,marginTop:10}}>promo.html</div></div>
  <div style={{fontSize:60,color:C.verde,opacity:on(f,t[2]+1)}}>→</div>
  <div style={{border:`3px solid ${C.verde}`,background:C.verdeT,padding:'26px 34px',fontSize:40,opacity:on(f,t[2]+1)}}>página de promoções</div></div></Tela>};
const C2=()=>{const f=useCurrentFrame(),t=ini('c2');return <Tela k="c2" titulo="Onde os arquivos ficam"><div style={{marginBottom:44}}><Barra v="promo.html"/></div><Pastas seta={on(f,t[0]+.8)} promo={on(f,t[0]+.8)} boot={on(f,t[1]+1)}/></Tela>};
const C3=()=>{const f=useCurrentFrame(),t=ini('c3');const v=f<(t[0]+1)*FPS?'promo.html':f<t[2]*FPS?'../':'../../boot.ini';const n=on(f,t[1]+2,14)+on(f,t[2]+.8,14);return <Tela k="c3" titulo="O endereço pode ser mudado"><div style={{marginBottom:44}}><Barra v={v} cor={v==='promo.html'?C.verde:C.verm}/></div><Pastas n={n} alvo={n>1.9}/><Nota op={on(f,t[1])}><span style={{color:C.verm}}>../</span> = volte uma pasta</Nota></Tela>};
const C4=()=>{const f=useCurrentFrame(),t=ini('c4');return <Tela k="c4" titulo="O nome do ataque"><div style={{textAlign:'center'}}><div style={{fontSize:84,color:C.verde,opacity:on(f,t[0])}}>traversal de diretório</div><div style={{fontSize:42,color:C.sec,marginTop:14,opacity:on(f,t[0]+.6)}}>usar ../ para alcançar arquivos fora da pasta prevista</div><div style={{fontSize:46,marginTop:64,opacity:on(f,t[1])}}>Bruno: testa a loja, com autorização</div><div style={{fontSize:46,marginTop:16,color:C.ambar,opacity:on(f,t[2])}}>Esse ataque funciona na Vitrine?</div></div></Tela>};
const C5=()=>{const f=useCurrentFrame(),t=ini('c5');return <Tela k="c5" titulo="A defesa da Vitrine"><div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:26}}>
 {['valor do endereço','filtro: apaga ..\\','abre o arquivo'].map((x,i)=><Fragment key={x}>{i>0&&<div style={{fontSize:60,color:C.verde}}>→</div>}<div style={{opacity:i===1?on(f,t[0]+.8):1,fontSize:40,padding:'34px 26px',background:C.sup,border:`4px solid ${i===1?C.ambar:C.st}`}}>{x}</div></Fragment>)}</div>
 <Nota op={on(f,t[2])}><span style={{color:C.sec}}>Davi:</span> “Isso basta.”</Nota></Tela>};
const passos=(t:number[]):[number,string][]=>[[t[0],'troca / por \\'],[t[1],'acha ..\\'],[t[2],'apaga']];
const S2=()=>{const f=useCurrentFrame(),t=ini('s2');return <Tela k="s2" titulo="Teste 1: o ataque simples"><Valor v="../../boot.ini" troca={t[1]+.4} marca={t[2]+.2} apaga={t[3]} corFinal={C.verde}/><Passos t={passos(t.slice(1))}/><Nota cor={C.verde} op={on(f,t[4])}>Sobrou só o nome: não sai da pasta.</Nota></Tela>};
const S3=()=>{const t=ini('s3');return <Tela k="s3" titulo="Teste 2: tudo dobrado"><Valor v="....//....//boot.ini" troca={999} marca={999} apaga={999} corFinal={C.st}/><Pausa pergunta="O que vai sobrar depois do filtro?" entra={t[1]} de={fim('s3')} dura={pausas.s3}/></Tela>};
const S4=()=>{const f=useCurrentFrame(),t=ini('s4');return <Tela k="s4" titulo="Teste 2: tudo dobrado"><Valor v="....//....//boot.ini" troca={t[0]+.4} marca={t[1]+.2} apaga={t[2]} corFinal={C.verm}/><Passos t={passos(t)}/><Nota cor={C.verm} op={on(f,t[3]+1.2)}>As pontas se juntaram: ..\..\boot.ini</Nota></Tela>};
const S5=()=>{const f=useCurrentFrame(),t=ini('s5');const n=on(f,t[0]+.6,14)+on(f,t[1]+.3,14);return <Tela k="s5" titulo="Onde o valor chega"><div style={{textAlign:'center',fontSize:54,color:C.verm,marginBottom:44}}>..\..\boot.ini</div><Pastas n={n} alvo={f>t[2]*FPS}/><Nota cor={C.verm} op={on(f,t[2])}>Saiu da pasta do site.</Nota></Tela>};
const S6=()=><Tela k="s6" titulo="O que levar"><Fecho t={ini('s6')} linhas={['O filtro apagou um ataque e montou outro.','Uma recusa não encerra o teste: confira o que sai do filtro.','Agora, a leitura.']}/></Tela>;
export default montar([['c1',C1],['c2',C2],['c3',C3],['c4',C4],['c5',C5],['s2',S2],['s3',S3],['s4',S4],['s5',S5],['s6',S6]]);
