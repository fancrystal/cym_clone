import {readFile,realpath,writeFile,chown} from 'node:fs/promises'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import dotenv from '../packages/backend/node_modules/dotenv/lib/main.js'
import mysql from '../packages/backend/node_modules/mysql2/promise.js'
import {createMysqlDump} from '../packages/backend/src/commerce/mysql-dump.js'
import {createMysqlRestore} from '../packages/backend/src/commerce/mysql-restore.js'
import {verifyResetBackup} from '../packages/backend/src/commerce/reset-backup.js'
import {runRestore} from '../packages/backend/src/commerce/reset-restore.js'
import {createSessionEpoch} from '../packages/backend/src/commerce/session-epoch.js'

const backupRoot='/srv/bdsq/reset-backups',uploads='/srv/bdsq/uploads',backupId=process.argv[2],confirm=process.argv[3]
if(!/^reset-[A-Za-z0-9]+$/.test(backupId||''))throw Error('Usage: node deploy/restore-reset.mjs reset-BACKUP_ID [--confirm]')
const base=await realpath(backupRoot),backup=await realpath(path.join(base,backupId));if(path.dirname(backup)!==base)throw Error('Invalid backup path')
await verifyResetBackup(backup)
const env=dotenv.parse(await readFile('/srv/bdsq/shared/backend.env'));if(env.DB_NAME!=='bdsq_db')throw Error('Unexpected database')
const manifest=JSON.parse(await readFile(path.join(backup,'manifest.json'),'utf8'));if(manifest.databaseName!==env.DB_NAME)throw Error('Backup database mismatch')
if(confirm!=='--confirm'){console.log(`Backup ${backupId} verified; created ${manifest.createdAt || 'unknown'}, purpose ${manifest.purpose || 'unknown'}. Restore overwrites current business data. Stop and review the time point; rerun with --confirm to proceed.`);process.exit(0)}
if(process.getuid?.()!==0)throw Error('Run as root')
const systemctl=(...args)=>{const r=spawnSync('systemctl',args,{stdio:'inherit'});if(r.status!==0)throw Error('Service command failed')}
const uidResult=spawnSync('id',['-u','cym'],{encoding:'utf8'}),gidResult=spawnSync('id',['-g','cym'],{encoding:'utf8'});if(uidResult.status!==0||gidResult.status!==0)throw Error('Service account unavailable');const uid=Number(uidResult.stdout.trim()),gid=Number(gidResult.stdout.trim());if(!Number.isInteger(uid)||!Number.isInteger(gid))throw Error('Service account invalid');
const marker=path.join(base,'.reset-maintenance');const pool=mysql.createPool({host:env.DB_HOST||'127.0.0.1',port:Number(env.DB_PORT||3306),user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME});let before
try{
 systemctl('stop','bdsq-backend')
 before=await runRestore({db:pool,backup,backupDir:base,uploadDir:uploads,databaseName:env.DB_NAME,dump:createMysqlDump(env),restore:createMysqlRestore(env),invalidateSessions:async()=>{await createSessionEpoch(base).rotate();await chown(path.join(base,'.auth-epoch'),uid,gid)},prepareUploads:async dir=>{if(await realpath(dir)!==uploads)throw Error('Unexpected upload directory');const r=spawnSync('chown',['-R','--no-dereference',`${uid}:${gid}`,uploads]);if(r.status!==0)throw Error('Upload ownership update failed')}})
 systemctl('start','bdsq-backend')
 let ok=false;for(let i=0;i<10;i++){try{const r=await fetch('http://127.0.0.1:3102/api/health');if(r.ok){ok=true;break}}catch{}await new Promise(r=>setTimeout(r,1000))}if(!ok)throw Error('Health check failed')
 console.log(`Restored ${backupId}; previous state saved as ${path.basename(before)}`)
}catch(e){await writeFile(marker,'restore requires operator review\n',{mode:0o600});spawnSync('systemctl',['stop','bdsq-backend']);console.error('Restore failed; service remains stopped for recovery.');process.exitCode=1}finally{await pool.end()}
