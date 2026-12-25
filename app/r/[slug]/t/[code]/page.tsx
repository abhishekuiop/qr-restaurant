'use client';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import {sb,money} from '../../../../../lib/sb';
export default function Table(){
  const {slug,code}=useParams();
  const [d,setD]=useState<any>(),[cart,setCart]=useState<any>({}),[q,setQ]=useState(''),[cat,setCat]=useState('All'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
  const args=()=>({p_slug:slug,p_code:code,p_token:new URLSearchParams(location.search).get('token')||''});
  async function load(){const {data,error}=await sb.rpc('table_view',args()); if(!error) setD(data);}
  useEffect(()=>{load(); const ch=sb.channel('t:'+args().p_token).on('broadcast',{event:'c'},load).subscribe(); const i=setInterval(load,15000); return()=>{clearInterval(i); sb.removeChannel(ch)}},[]);
  if(d===undefined) return <p className="p-6">Loading menu…</p>;
  if(!d) return <p className="p-6">This QR code isn’t valid. Please ask our staff for help.</p>;
  const set=(id:string,v:any)=>setCart((c:any)=>{const n={...c,[id]:{qty:0,notes:'',...c[id],...v}}; if(n[id].qty<1) delete n[id]; return n;});
  const sub=Object.entries<any>(cart).reduce((s,[id,c])=>s+c.qty*(d.menu.find((m:any)=>m.id===id)?.price||0),0);
  async function order(){
    setBusy(true);
    let s=localStorage.getItem('sid'); if(!s){s=crypto.randomUUID(); localStorage.setItem('sid',s);}
    const {error}=await sb.rpc('place_order',{...args(),p_session:s,p_items:Object.entries<any>(cart).map(([id,c])=>({id,...c}))});
    setBusy(false); setMsg(error?error.message:'Order sent to the kitchen.'); if(!error){setCart({}); load();}
  }
  return <main className="mx-auto max-w-md p-4 pb-28">
    <h1 className="text-3xl font-bold">{d.name}</h1><p>{d.table}</p>
    {d.orders.length>0&&<section className="card my-3"><h2 className="font-bold">Your table’s orders</h2>
      {d.orders.map((o:any)=><p key={o.id} className="py-1">{o.items.map((i:any)=>`${i.qty} × ${i.name}`).join(', ')}: <b className="capitalize">{o.status}</b></p>)}
      <p className="font-bold">Bill with tax: {money(d.orders.reduce((s:number,o:any)=>s+o.total,0),d.currency)}</p></section>}
    <input className="field my-2 w-full" placeholder="Search dishes" value={q} onChange={e=>setQ(e.target.value)}/>
    <div className="flex gap-2 overflow-x-auto">{['All',...new Set<string>(d.menu.map((m:any)=>m.category))].map(c=><button key={c} className={c===cat?'btn':'card'} onClick={()=>setCat(c)}>{c}</button>)}</div>
    {d.menu.filter((m:any)=>(cat==='All'||m.category===cat)&&m.name.toLowerCase().includes(q.toLowerCase())).map((m:any)=>{const n=cart[m.id]?.qty||0; return <div key={m.id} className="border-b py-3">
      <div className="flex items-center justify-between gap-2"><div><p>{m.veg_flag?'🟢':'🔴'} {m.name}</p><p>{money(m.price,d.currency)}</p></div>
      <div className="flex items-center gap-2">{n>0&&<><button className="card" aria-label="Remove one" onClick={()=>set(m.id,{qty:n-1})}>−</button>{n}</>}<button className="btn" aria-label={'Add '+m.name} onClick={()=>set(m.id,{qty:Math.min(n+1,20)})}>+</button></div></div>
      {n>0&&<input className="field mt-2 w-full" placeholder="Spice level or cooking notes" value={cart[m.id].notes} onChange={e=>set(m.id,{notes:e.target.value})}/>}</div>})}
    <p role="status" className="py-2">{msg}</p>
    {sub>0&&<button disabled={busy} onClick={order} className="btn fixed inset-x-4 bottom-4 mx-auto max-w-md">Place order: {money(sub*(1+Number(d.tax_rate)),d.currency)} with tax</button>}
  </main>;
}
