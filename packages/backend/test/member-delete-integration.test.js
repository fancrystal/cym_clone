import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { createPool } from '../src/db.js'
import { createApp } from '../src/app.js'
test('member deletion is restricted to users without descendants or financial records', {skip:process.env.CYM_125_TEST!=='1'}, async t=>{
 const db=createPool(),secret='local-delete-secret',id=crypto.randomUUID(),ids=[];const [a]=await db.query('INSERT INTO admins(username,password_hash) VALUES (?,?)',[id,'hash']);
 async function user(parent,balance='0'){const x=crypto.randomUUID().replaceAll('-','');const [r]=await db.query('INSERT INTO users(phone,username,password_hash,invite_code,parent_id,balance) VALUES (?,?,?,?,?,?)',[x.slice(0,20),x,'hash',x,parent,balance]);ids.push(r.insertId);await db.query('INSERT INTO team_notice_state(user_id) VALUES (?)',[r.insertId]);return r.insertId}
 const parent=await user(null),child=await user(parent),funded=await user(null,'1.00'),withHistory=await user(null);await db.query("INSERT INTO coupon_transactions (user_id,type,amount,description) VALUES (?,'topup',0,'test')",[withHistory]);const server=createApp({db,secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(async()=>{server.close();await db.query('DELETE FROM coupon_transactions WHERE user_id=?',[withHistory]);for(const id of ids.reverse())await db.query('DELETE FROM users WHERE id=?',[id]);await db.query('DELETE FROM admins WHERE id=?',[a.insertId]);await db.end()});const token=jwt.sign({id:a.insertId,role:'admin'},secret);const del=async id=>fetch(`http://127.0.0.1:${server.address().port}/api/admin/users/${id}`,{method:'DELETE',headers:{authorization:`Bearer ${token}`}});
 assert.equal((await del(parent)).status,409);assert.equal((await del(funded)).status,409);assert.equal((await del(withHistory)).status,409);assert.equal((await del(child)).status,200);const [[found]]=await db.query('SELECT id FROM users WHERE id=?',[child]);assert.equal(found,undefined)
})
