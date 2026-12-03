import { syncFile, syncDirectory } from './durable.js'
﻿import { mkdir, mkdtemp, readdir, lstat, copyFile, readFile, writeFile, realpath, rm } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'

async function digest(file){const h=createHash('sha256');for await(const chunk of createReadStream(file))h.update(chunk);return h.digest('hex')}
async function listFiles(dir,rel=''){
 const out=[];for(const entry of await readdir(path.join(dir,rel),{withFileTypes:true})){const name=path.join(rel,entry.name),file=path.join(dir,name),stat=await lstat(file);if(stat.isSymbolicLink())throw Error('Backup refuses symbolic links');if(stat.isDirectory())out.push(...await listFiles(dir,name));else if(stat.isFile())out.push(name);else throw Error('Unsupported upload entry')};return out.sort()
}
export async function createResetBackup({backupDir,uploadDir,dump,databaseName=null,actorId=null,purpose='manual'}){
 const base=await realpath(backupDir),uploads=await realpath(uploadDir);if(base===uploads||base.startsWith(uploads+path.sep)||uploads.startsWith(base+path.sep))throw Error('Backup directory must be separate from uploads')
 const target=await mkdtemp(path.join(base,'reset-'));await syncDirectory(base);await mkdir(path.join(target,'uploads'),{mode:0o700})
 try{
  const db=path.join(target,'database.sql');await dump(db);if(!(await lstat(db)).isFile()||(await lstat(db)).size===0)throw Error('Database dump empty')
  await syncFile(db);const files=await listFiles(uploads);const directories=new Set([target,path.join(target,'uploads')]);for(const name of files){const destination=path.join(target,'uploads',name);await mkdir(path.dirname(destination),{recursive:true,mode:0o700});await copyFile(path.join(uploads,name),destination);await syncFile(destination);let folder=path.dirname(destination);while(folder.startsWith(target)){directories.add(folder);if(folder===target)break;folder=path.dirname(folder)}if(await digest(path.join(uploads,name))!==await digest(destination))throw Error('Upload backup mismatch')}
  const manifest={version:1,databaseName,actorId,purpose,createdAt:new Date().toISOString(),database:await digest(db),files:{}};for(const name of files)manifest.files[name.split(path.sep).join('/')]=await digest(path.join(target,'uploads',name));await writeFile(path.join(target,'manifest.json'),JSON.stringify(manifest),{mode:0o600,flag:'wx'});await verifyResetBackup(target);await syncFile(path.join(target,'manifest.json'));for(const dir of [...directories].sort((a,b)=>b.length-a.length))await syncDirectory(dir);return target
 }catch(e){await rm(target,{recursive:true,force:true});throw e}
}
export async function verifyResetBackup(target){
 const m=JSON.parse(await readFile(path.join(target,'manifest.json'),'utf8'));if(m.version!==1||await digest(path.join(target,'database.sql'))!==m.database)throw Error('Database backup checksum mismatch');const dir=path.join(target,'uploads'),files=await listFiles(dir),expected=Object.keys(m.files).sort();if(JSON.stringify(files.map(x=>x.split(path.sep).join('/')).sort())!==JSON.stringify(expected))throw Error('Upload backup file list mismatch');for(const name of files)if(await digest(path.join(dir,name))!==m.files[name.split(path.sep).join('/')])throw Error('Upload backup checksum mismatch');return true
}
export async function restoreResetUploads(target,uploadDir){
 await verifyResetBackup(target)
 const backup=await realpath(target),uploads=await realpath(uploadDir)
 if(backup===uploads||backup.startsWith(uploads+path.sep)||uploads.startsWith(backup+path.sep))throw Error('Backup directory must be separate from uploads')
 const source=path.join(backup,'uploads'),files=await listFiles(source),directories=new Set([uploads])
 for(const name of await readdir(uploads))await rm(path.join(uploads,name),{recursive:true,force:true})
 for(const name of files){const destination=path.join(uploads,name);await mkdir(path.dirname(destination),{recursive:true,mode:0o700});await copyFile(path.join(source,name),destination);await syncFile(destination);let folder=path.dirname(destination);while(folder.startsWith(uploads)){directories.add(folder);if(folder===uploads)break;folder=path.dirname(folder)}if(await digest(path.join(source,name))!==await digest(destination))throw Error('Upload restore checksum mismatch')}
 if(JSON.stringify(await listFiles(uploads))!==JSON.stringify(files))throw Error('Upload restore file list mismatch');for(const dir of [...directories].sort((a,b)=>b.length-a.length))await syncDirectory(dir)
}
