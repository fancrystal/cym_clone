import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { createPool } from '../src/db.js'
import { createApp } from '../src/app.js'

test('administrator can order and pin products in both lists', {skip:process.env.CYM_125_TEST!=='1'}, async t=>{
 const db=createPool(),secret='local-test-secret',name=crypto.randomUUID(); const [a]=await db.query('INSERT INTO admins (username,password_hash) VALUES (?,?)',[name,'x']); const ids=[]; const server=createApp({db,secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(async()=>{server.close();for(const id of ids)await db.query('DELETE FROM products WHERE id=?',[id]);await db.query('DELETE FROM admins WHERE id=?',[a.insertId]);await db.end()});
 for(let i=0;i<3;i++){const [p]=await db.query("INSERT INTO products (name,description,cost,reward,stock,active) VALUES (?,?,1,0,1,1)",[name+i,'test']);ids.push(p.insertId)}
 const base=`http://127.0.0.1:${server.address().port}/api`, token=jwt.sign({id:a.insertId,role:'admin'},secret);const call=async(p,opt={})=>{const r=await fetch(base+p,{...opt,headers:{'content-type':'application/json',authorization:`Bearer ${token}`}});assert.equal(r.status,200);return r.json()}
 let data=(await call('/products')).data.filter(x=>ids.includes(x.id));assert.deepEqual(data.map(x=>x.id),[ids[2],ids[1],ids[0]])
 await call(`/admin/products/${ids[0]}/order`,{method:'PUT',body:JSON.stringify({sort_order:-10})});data=(await call('/products')).data.filter(x=>ids.includes(x.id));assert.equal(data[0].id,ids[0]);
 await call(`/admin/products/${ids[1]}/pin`,{method:'PUT'});for(const path of ['/products','/admin/products']){data=(await call(path)).data.filter(x=>ids.includes(x.id));assert.equal(data[0].id,ids[1])}
})
