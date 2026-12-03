import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {createSessionEpoch} from '../src/commerce/session-epoch.js'
import {createApp} from '../src/app.js'
test('invalid or inaccessible backup directory must not silently accept legacy sessions',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-dir-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=path.join(dir,'not-a-directory');await writeFile(file,'x');assert.throws(()=>createSessionEpoch(file));assert.throws(()=>createApp({resetOptions:{backupDir:file}}));assert.throws(()=>createSessionEpoch(path.join(dir,'missing')))
})
