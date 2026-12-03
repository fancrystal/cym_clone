import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {createSessionEpoch} from '../src/commerce/session-epoch.js'
test('session invalidation persists across restart and subsequent recovery',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-epoch-'));t.after(()=>rm(dir,{recursive:true,force:true}));const first=createSessionEpoch(dir);assert.equal(first.accepts({}),true);await first.rotate();assert.equal(first.accepts({}),false);const token=first.claims();const restarted=createSessionEpoch(dir);assert.equal(restarted.accepts(token),true);await restarted.rotate();assert.equal(restarted.accepts(token),false)
})
