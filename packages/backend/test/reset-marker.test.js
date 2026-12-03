import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {createApp} from '../src/app.js'
test('an interrupted reset keeps the application in maintenance after restart',async t=>{
 const backupDir=await mkdtemp(path.join(os.tmpdir(),'cym-marker-'));await writeFile(path.join(backupDir,'.reset-maintenance'),'active');const server=createApp({resetOptions:{backupDir}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(async()=>{server.close();await rm(backupDir,{recursive:true,force:true})});let r=await fetch(`http://127.0.0.1:${server.address().port}/api/health`);assert.equal(r.status,503)
})
