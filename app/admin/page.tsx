'use client';
import {useEffect,useState} from 'react';
import QRCode from 'qrcode';
import Staff from '../../components/Staff';
import {sb,money} from '../../lib/sb';
export default function Page(){return <Staff roles={['owner']} title="Owner">{me=><Dash rid={me.restaurant_id} r={me.restaurants}/>}</Staff>}
function Dash({rid,r}:{rid:string,r:any}){
  const [orders,setOrders]=useState<any[]>([]),[menu,setMenu]=useState<any[]>([]),[qrs,setQrs]=useState<any[]>([]),[n,setN]=useState({name:'',category:'',price:''});
  const day=(d:any)=>new Date(d).toLocaleDateString('en-CA',{timeZone:r.timezone});
  async function load(){const {data}=await sb.from('orders').select('*,tables(label),order_items(*)').eq('restaurant_id',rid).gte('created_at',new Date(Date.now()-864e5*1.5).toISOString()).order('created_at',{ascending:false}); if(data) setOrders(data.filter(o=>day(o.created_at)===day(Date.now())&&o.status!=='cancelled'));}
  async function loadMenu(){const {data}=await sb.from('menu_items').select('*').eq('restaurant_id',rid).order('category'); setMenu(data||[]);}
  async function edit(q:any){const {error}=await q; if(error) alert(error.message); loadMenu();}
  useEffect(()=>{load(); loadMenu();
    sb.from('tables').select('*').eq('restaurant_id',rid).order('table_code').then(async({data})=>setQrs(await Promise.all((data||[]).map(async t=>{const url=`${location.origin}/r/${r.slug}/t/${t.table_code}?token=${t.qr_token}`; return {...t,url,img:await QRCode.toDataURL(url,{width:300})}}))));
    const ch=sb.channel('adm').on('postgres_changes',{event:'*',schema:'public',table:'orders',filter:`restaurant_id=eq.${rid}`},load).on('postgres_changes',{event:'*',schema:'public',table:'order_items'},load).subscribe();
    return()=>{sb.removeChannel(ch)}},[]);
  const total=orders.reduce((s,o)=>s+Number(o.total),0), m=(x:number)=>money(x,r.currency);
  const served=orders.filter(o=>['served','paid'].includes(o.status));
  const items:any={}; served.forEach(o=>o.order_items.forEach((i:any)=>items[i.name_snapshot]=(items[i.name_snapshot]||0)+i.qty));
  return <div className="grid gap-6">
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4 print:hidden">{[['Orders today',orders.length],['Tables visited',new Set(orders.map(o=>o.table_id)).size],['Total billed',m(total)],['Average order',m(orders.length?total/orders.length:0)]].map(([k,v])=><div key={k} className="card"><p>{k}</p><b className="text-2xl">{v}</b></div>)}</section>
    <section className="print:hidden"><h2 className="h">Live orders</h2>{orders.map(o=><p key={o.id}>{new Date(o.created_at).toLocaleTimeString()} {o.tables.label}: {o.order_items.map((i:any)=>`${i.qty} × ${i.name_snapshot}`).join(', ')} ({o.status}, {m(o.total)})</p>)}</section>
    <section className="overflow-x-auto print:hidden"><h2 className="h">Served by table</h2><table className="w-full text-left"><thead><tr><th>Table</th><th>Items</th><th>Served at</th><th>Total</th><th>Settled</th></tr></thead><tbody>
      {served.map(o=><tr key={o.id} className="border-b"><td>{o.tables.label}</td><td>{o.order_items.map((i:any)=>`${i.qty} × ${i.name_snapshot}`).join(', ')}</td><td>{o.served_at&&new Date(o.served_at).toLocaleTimeString()}</td><td>{m(o.total)}</td>
      <td><input type="checkbox" aria-label="Settled" checked={o.status==='paid'} onChange={async e=>{await sb.from('orders').update({status:e.target.checked?'paid':'served'}).eq('id',o.id); load()}}/></td></tr>)}</tbody></table>
      <p className="mt-2">Items served: {Object.entries(items).map(([k,v])=>`${k} (${v})`).join(', ')||'none yet'}</p></section>
    <section className="print:hidden"><h2 className="h">Menu</h2>{menu.map(i=><div key={i.id} className="flex flex-wrap items-center gap-2 py-1">
      <input className="field" defaultValue={i.name} onBlur={e=>edit(sb.from('menu_items').update({name:e.target.value}).eq('id',i.id))}/>
      <input className="field w-24" type="number" defaultValue={i.price} onBlur={e=>edit(sb.from('menu_items').update({price:Number(e.target.value)}).eq('id',i.id))}/>
      <label><input type="checkbox" checked={i.is_available} onChange={e=>edit(sb.from('menu_items').update({is_available:e.target.checked}).eq('id',i.id))}/> Available</label>
      <button onClick={()=>confirm('Delete '+i.name+'?')&&edit(sb.from('menu_items').delete().eq('id',i.id))}>Delete</button></div>)}
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault(); edit(sb.from('menu_items').insert({...n,price:Number(n.price),restaurant_id:rid})); setN({name:'',category:'',price:''})}}>
        {(['name','category','price'] as const).map(k=><input key={k} required className="field" placeholder={k} type={k==='price'?'number':'text'} value={n[k]} onChange={e=>setN({...n,[k]:e.target.value})}/>)}<button className="btn">Add item</button></form></section>
    <section><h2 className="h print:hidden">Table QR codes</h2><button className="btn print:hidden" onClick={()=>print()}>Print QR codes</button><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{qrs.map(t=><a key={t.id} href={t.url} target="_blank" className="text-center"><img src={t.img} alt={'QR for '+t.label}/>{t.label}</a>)}</div></section>
  </div>;
}
