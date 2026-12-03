import { syncFile, syncDirectory } from './durable.js'
﻿import { validateBackupDir, readOptional } from './reset-storage.js'
import { writeFile, rename } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
export function createSessionEpoch(backupDir){
 const file=backupDir?path.join(validateBackupDir(backupDir),'.auth-epoch'):null
 const stored=file?readOptional(file):null
 let epoch=stored===null?null:stored.trim()
 if(epoch!==null&&!/^[a-f0-9]{64}$/.test(epoch))throw Error('Invalid session epoch')
 return {
  accepts:identity=>epoch===null ? identity.epoch===undefined : identity.epoch===epoch,
  claims:()=>epoch===null?{}:{epoch},
  async rotate(){if(!file)throw Error('Session storage is not configured');const value=randomBytes(32).toString('hex'),temp=file+'.'+randomBytes(8).toString('hex');await writeFile(temp,value,{flag:'wx',mode:0o600});await syncFile(temp);await rename(temp,file);await syncDirectory(path.dirname(file));epoch=value}
 }
}
