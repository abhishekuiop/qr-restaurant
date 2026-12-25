'use client';
import {useEffect,useRef,useState} from 'react';
import Staff from '../../components/Staff';
import {sb} from '../../lib/sb';
const NEXT:any={placed:'preparing',preparing:'ready',ready:'served'}, LABEL:any={placed:'New',preparing:'Preparing',ready:'Ready'};
export default function Page(){return <Staff roles={['kitchen','owner']} title="Kitchen">{me=><Board rid={me.restaurant_id}/>}</Staff>}
function Board({rid}:{rid:string}){
  const [orders,setOrders]=useState<any[]>([]),[status,setStatus]=useState('all'),[cat,setCat]=useState('all'),[sound,setSound]=useState(false),[now,setNow]=useState(Date.now());
  const audio=useRef<AudioContext|null>(null);
  async function load(){const {data}=await sb.from('orders').select('*,tables(label),order_items(*,menu_items(category))').eq('restaurant_id',rid).in('status',['placed','preparing','ready']).order('created_at'); if(data) setOrders(data);}
  function chime(){const a=audio.current; if(!a) return; const o=a.createOscillator(); o.frequency.value=880; o.connect(a.destination); o.start(); o.stop(a.currentTime+.35);}
  useEffect(()=>{load(); const ch=sb.channel('kds')
    .on('postgres_changes',{event:'*',schema:'public',table:'orders',filter:`restaurant_id=eq.${rid}`},p=>{if(p.eventType==='INSERT') chime(); load()})
    .on('postgres_changes',{event:'*',schema:'public',table:'order_items'},load).subscribe();
    const i=setInterval(()=>setNow(Date.now()),1000); return()=>{clearInterval(i); sb.removeChannel(ch)}},[]);
  const cats=[...new Set<string>(orders.flatMap(o=>o.order_items.map((i:any)=>i.menu_items?.category)).filter(Boolean))];
  return <>
    <div className="mb-4 flex flex-wrap gap-2">
      <select className="field" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{Object.keys(LABEL).map(k=><option key={k} value={k}>{LABEL[k]}</option>)}</select>
      <select className="field" value={cat} onChange={e=>setCat(e.target.value)}><option value="all">All categories</option>{cats.map(c=><option key={c}>{c}</option>)}</select>
      <button className="card" onClick={()=>{audio.current=sound?null:new AudioContext(); setSound(!sound); chime()}}>Chime: {sound?'on':'off'}</button>
    </div>
    <div className="grid gap-3 md:grid-cols-3">{orders.filter(o=>(status==='all'||o.status===status)&&(cat==='all'||o.order_items.some((i:any)=>i.menu_items?.category===cat))).map(o=>{const s=Math.max(0,Math.floor((now-Date.parse(o.created_at))/1000)); return <article key={o.id} className="card">
      <div className="flex justify-between text-xl font-bold"><span>{o.tables.label}</span><span>{Math.floor(s/60)}:{String(s%60).padStart(2,'0')}</span></div><p>{LABEL[o.status]}</p>
      {o.order_items.filter((i:any)=>cat==='all'||i.menu_items?.category===cat).map((i:any)=><button key={i.id} className={'block w-full py-2 text-left '+(i.item_status==='ready'?'line-through':'')} onClick={async()=>{await sb.from('order_items').update({item_status:i.item_status==='ready'?'placed':'ready'}).eq('id',i.id); load()}}>{i.qty} × {i.name_snapshot}{i.notes&&<em className="block">{i.notes}</em>}</button>)}
      <button className="btn w-full" onClick={async()=>{await sb.from('orders').update({status:NEXT[o.status]}).eq('id',o.id); load()}}>Mark {NEXT[o.status]}</button></article>})}</div>
    {!orders.length&&<p>No open tickets. New orders appear here.</p>}
  </>;
}
