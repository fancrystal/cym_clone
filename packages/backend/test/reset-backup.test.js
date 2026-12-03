import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {createResetBackup,verifyResetBackup,restoreResetUploads} from '../src/commerce/reset-backup.js'

test('backup captures database and uploads and detects tampering',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-reset-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));const uploads=path.join(dir,'uploads'),backups=path.join(dir,'backups');await mkdir(uploads);await mkdir(backups);await writeFile(path.join(uploads,'product.png'),'sample image');
 const backup=await createResetBackup({backupDir:backups,uploadDir:uploads,dump:async p=>writeFile(p,'CREATE TABLE sample (id INT);')});assert.equal(await verifyResetBackup(backup),true);await writeFile(path.join(backup,'uploads','product.png'),'modified');await assert.rejects(()=>verifyResetBackup(backup))
})
test('failed database dump rejects backup without modifying uploads',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-reset-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));const uploads=path.join(dir,'uploads'),backups=path.join(dir,'backups');await mkdir(uploads);await mkdir(backups);await writeFile(path.join(uploads,'product.png'),'original');await assert.rejects(()=>createResetBackup({backupDir:backups,uploadDir:uploads,dump:async()=>{throw Error('dump failed')}}));assert.equal(await readFile(path.join(uploads,'product.png'),'utf8'),'original')
})

test('restoring uploads returns the exact backed-up files',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'cym-restore-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));const uploads=path.join(dir,'uploads'),backups=path.join(dir,'backups');await mkdir(uploads);await mkdir(backups);await writeFile(path.join(uploads,'original.png'),'original');const backup=await createResetBackup({backupDir:backups,uploadDir:uploads,dump:async p=>writeFile(p,'SQL')});await rm(path.join(uploads,'original.png'));await writeFile(path.join(uploads,'later.png'),'later');await restoreResetUploads(backup,uploads);assert.equal(await readFile(path.join(uploads,'original.png'),'utf8'),'original');await assert.rejects(()=>readFile(path.join(uploads,'later.png')))
})
