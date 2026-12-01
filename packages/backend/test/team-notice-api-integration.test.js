import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { createPool } from '../src/db.js'
import { createApp } from '../src/app.js'

test('admin creation records notice and authenticated user acknowledges it', {skip:process.env.CYM_NOTICE_TEST !== '1'}, async t=>{
 const db=createPool(), secret='notice-test-secret', suffix=String(Date.now()).slice(-8), phone=`19${suffix}1`, child=`19${suffix}2`
 const [a]=await db.query('INSERT INTO admins (username,password_hash) VALUES (?,?)',[crypto.randomUUID(),'hash'])
 const server=createApp({db,secret}).listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r))
 t.after(async()=>{server.close();await db.query('DELETE FROM users WHERE phone=?',[child]);await db.query('DELETE FROM users WHERE phone=?',[phone]);await db.query('DELETE FROM admins WHERE id=?',[a.insertId]);await db.end()})
 const base=`http://127.0.0.1:${server.address().port}/api`, admin=jwt.sign({id:a.insertId,role:'admin'},secret)
 const call=async(path,token,method='GET',body)=>{const r=await fetch(base+path,{method,headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j.data ?? j}
 await call('/admin/users',admin,'POST',{phone,password:'123456',balance:'0'})
 const [[u]]=await db.query('SELECT id FROM users WHERE phone=?',[phone]);const token=jwt.sign({id:u.id,role:'user'},secret)
 assert.equal((await call('/team/notice',token)).notice,null)
 await call('/admin/users',admin,'POST',{phone:child,password:'123456',parent_phone:phone,balance:'0'})
 assert.deepEqual((await call('/team/notice',token)).notice,{from:0,to:1})
 await call('/team/notice',token,'PUT',{to:1});assert.equal((await call('/team/notice',token)).notice,null)
})
