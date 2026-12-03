import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,stat,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {runReset} from '../src/commerce/reset-service.js'
test('marker persistence failure is cleaned up before any backup or data change',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-marker-fail-'));t.after(()=>rm(dir,{recursive:true,force:true}));let touched=false
 await assert.rejects(()=>runReset({backupDir:dir,uploadDir:dir,rootHash:'x',adminHash:'x',invalidateSessions:async()=>{},dump:async()=>{touched=true},durability:{syncFile:async()=>{throw Error('disk error')},syncDirectory:async()=>{}}}),/disk error/);assert.equal(touched,false);await assert.rejects(()=>stat(path.join(dir,'.reset-maintenance')))
})
