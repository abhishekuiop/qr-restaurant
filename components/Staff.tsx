'use client';
import {useEffect,useState} from 'react';
import {sb} from '../lib/sb';
export default function Staff({roles,title,children}:{roles:string[],title:string,children:(me:any)=>React.ReactNode}){
  const [me,setMe]=useState<any>(),[email,setEmail]=useState(''),[pw,setPw]=useState(''),[err,setErr]=useState('');
  async function load(){
    const {data:{session}}=await sb.auth.getSession(); if(!session) return setMe(null);
    const {data}=await sb.from('staff_users').select('role,restaurant_id,restaurants(*)').eq('auth_uid',session.user.id).single();
    if(data&&roles.includes(data.role)) setMe(data); else {await sb.auth.signOut(); setMe(null); setErr('This account has no access here.');}
  }
  useEffect(()=>{load()},[]);
  if(me===undefined) return <p className="p-6">Loading…</p>;
  if(!me) return <form className="mx-auto mt-24 grid max-w-xs gap-3 p-4" onSubmit={async e=>{e.preventDefault(); const {error}=await sb.auth.signInWithPassword({email,password:pw}); if(error) setErr(error.message); else load();}}>
    <h1 className="text-2xl font-bold">{title} sign in</h1>
    <input className="field" type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>
    <input className="field" type="password" placeholder="Passcode" value={pw} onChange={e=>setPw(e.target.value)}/>
    <button className="btn">Sign in</button><p role="alert">{err}</p></form>;
  return <main className="mx-auto max-w-6xl p-4">
    <header className="mb-4 flex justify-between print:hidden"><h1 className="text-2xl font-bold">{me.restaurants.name}: {title}</h1>
    <button onClick={async()=>{await sb.auth.signOut(); setMe(null)}}>Sign out</button></header>{children(me)}</main>;
}
