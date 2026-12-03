import { syncFile, syncDirectory } from './durable.js'
﻿import {readFile,realpath,writeFile,unlink} from 'node:fs/promises'
import path from 'node:path'
import {createResetBackup,verifyResetBackup,restoreResetUploads} from './reset-backup.js'
export async function runRestore({db,backup,backupDir,uploadDir,databaseName,dump,restore,invalidateSessions,prepareUploads}){
 if(typeof invalidateSessions!=='function'||typeof prepareUploads!=='function')throw Error('Recovery configuration incomplete')
 const base=await realpath(backupDir),target=await realpath(backup);if(path.dirname(target)!==base||!path.basename(target).startsWith('reset-'))throw Error('Invalid backup location')
 await verifyResetBackup(target);const manifest=JSON.parse(await readFile(path.join(target,'manifest.json'),'utf8'));if(!databaseName||manifest.databaseName!==databaseName)throw Error('Backup database does not match')
 const marker=path.join(base,'.reset-maintenance');try{await writeFile(marker,'restore in progress\n',{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
 await syncFile(marker);await syncDirectory(base)
 const before=await createResetBackup({backupDir:base,uploadDir,dump,databaseName,purpose:'before-restore'});await restore(path.join(target,'database.sql'));await restoreResetUploads(target,uploadDir);await prepareUploads(uploadDir)
 const [[root]]=await db.query('SELECT COUNT(*) n FROM users WHERE is_root=1');const [[admins]]=await db.query('SELECT COUNT(*) n FROM admins');if(Number(root.n)!==1||Number(admins.n)<1)throw Error('Restored accounts are incomplete')
 await invalidateSessions();await unlink(marker);await syncDirectory(base);return before
}
