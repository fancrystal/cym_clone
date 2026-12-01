import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPool } from '../src/db.js'
import { recordTeamGrowth, getTeamNotice, acknowledgeTeamNotice } from '../src/commerce/team-notice.js'

test('growth is recorded for affected ancestors and acknowledgement preserves new growth', {skip: process.env.CYM_NOTICE_TEST !== '1'}, async t => {
 const db=createPool(); const c=await db.getConnection(); await c.beginTransaction(); t.after(async()=>{await c.rollback();c.release();await db.end()})
 const insert=async(parent)=>{const [r]=await c.query('INSERT INTO users (phone,username,password_hash,invite_code,parent_id) VALUES (?,?,?,?,?)',[`9${crypto.randomUUID().replaceAll("-","").slice(0,18)}`,crypto.randomUUID(),'hash',crypto.randomUUID().replaceAll('-', ''),parent]);await c.query('INSERT INTO team_notice_state (user_id,highest_depth) VALUES (?,0)',[r.insertId]);return r.insertId}
 const a=await insert(null), b=await insert(a); await recordTeamGrowth(c,b)
 assert.deepEqual(await getTeamNotice(c,a),{from:0,to:1})
 const d=await insert(b); await recordTeamGrowth(c,d)
 assert.deepEqual(await getTeamNotice(c,a),{from:0,to:2})
 await acknowledgeTeamNotice(c,a,1); assert.deepEqual(await getTeamNotice(c,a),{from:1,to:2})
 await acknowledgeTeamNotice(c,a,2); assert.equal(await getTeamNotice(c,a),null)
})

