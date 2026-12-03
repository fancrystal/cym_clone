import {test} from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import {createPool} from '../src/db.js'
import {createApp} from '../src/app.js'
test('deleting final child reduces the depth baseline and cancels obsolete notice',{skip:process.env.CYM_125_TEST!=='1'},async t=>{
 const db=createPool(),x=crypto.randomUUID().replaceAll('-',''),secret='depth-delete-secret';const [a]=await db.query('INSERT INTO admins(username,password_hash) VALUES (?,?)',[x,'x']);const [p]=await db.query('INSERT INTO users(phone,username,password_hash,invite_code) VALUES (?,?,?,?)',[x.slice(0,20),x,'x',x]);const y=crypto.randomUUID().replaceAll('-','');const [c]=await db.query('INSERT INTO users(phone,username,password_hash,invite_code,parent_id) VALUES (?,?,?,?,?)',[y.slice(0,20),y,'x',y,p.insertId]);await db.query('INSERT INTO team_notice_state(user_id,highest_depth,pending_from,pending_to) VALUES (?,1,0,1)',[p.insertId]);const server=createApp({db,secret}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(async()=>{server.close();await db.query('DELETE FROM users WHERE id IN (?,?)',[c.insertId,p.insertId]);await db.query('DELETE FROM admins WHERE id=?',[a.insertId]);await db.end()});const token=jwt.sign({id:a.insertId,role:'admin'},secret);const r=await fetch(`http://127.0.0.1:${server.address().port}/api/admin/users/${c.insertId}`,{method:'DELETE',headers:{authorization:`Bearer ${token}`}});assert.equal(r.status,200);const [[s]]=await db.query('SELECT highest_depth,pending_from,pending_to FROM team_notice_state WHERE user_id=?',[p.insertId]);assert.deepEqual(s,{highest_depth:0,pending_from:null,pending_to:null})
})
