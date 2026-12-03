import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'

test('registering without Alipay succeeds with a valid inviter', async t=>{
 const c={beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},query:async(sql)=>{if(sql.startsWith('SELECT id FROM users WHERE invite_code'))return [[{id:1}]];if(sql.startsWith('INSERT INTO users'))return [{insertId:2}];if(sql.includes('WITH RECURSIVE ancestors'))return [[]];return [{}]}}
 const db={getConnection:async()=>c};const server=createApp({db,secret:'test-secret'}).listen(0,'127.0.0.1');t.after(()=>server.close());await new Promise(r=>server.once('listening',r));
 const response=await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:'13800000001',username:'test_user',password:'123456',invite_code:'ABC'})});assert.equal(response.status,200);assert.ok((await response.json()).token)
})
