import { syncFile, syncDirectory } from './durable.js'
﻿import { writeFile, unlink, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { createResetBackup, restoreResetUploads } from './reset-backup.js'

const tables=['support_messages','addresses','coupon_transactions','topups','withdrawals','transfers','orders','team_notice_state','banners','products']
export async function runReset({db,backupDir,uploadDir,dump,rootHash,adminHash,adminId,databaseName=null,invalidateSessions,durability={syncFile,syncDirectory}}){
 if(!rootHash||!adminHash||typeof invalidateSessions!=='function')throw Error('Reset credentials or session storage are not configured')
 const marker=path.join(backupDir,'.reset-maintenance');let markerCreated=false
 try{await writeFile(marker,JSON.stringify({phase:'starting',actorId:adminId,startedAt:new Date().toISOString()}),{flag:'wx',mode:0o600});markerCreated=true;await durability.syncFile(marker);await durability.syncDirectory(backupDir)}catch(error){
  if(markerCreated){try{await unlink(marker);await durability.syncDirectory(backupDir)}catch{error.maintenanceRequired=true;try{await writeFile(marker,'maintenance required\n',{flag:'wx',mode:0o600})}catch{}}}
  else if(error.code==='EEXIST')error.maintenanceRequired=true
  throw error
 }
 let backup,connection,uploadsChanged=false,committed=false,commitAttempted=false,healthy=true
 try {
  const [schema]=await db.query('SELECT TABLE_NAME AS name,TABLE_TYPE AS type,ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()');const expected=new Set([...tables,'users','admins','admin_audit_log']);if(schema.length!==expected.size||schema.some(row=>!expected.has(row.name)))throw Error('Database schema differs from reset plan');if(schema.some(row=>row.type!=='BASE TABLE'||row.engine!=='InnoDB'))throw Error('Non-transactional database table')
  backup=await createResetBackup({backupDir,uploadDir,dump,databaseName,actorId:adminId,purpose:'reset'});await writeFile(marker,JSON.stringify({phase:'backup-ready',backupId:path.basename(backup),actorId:adminId,startedAt:new Date().toISOString()}),{mode:0o600});await syncFile(marker);await syncDirectory(backupDir);connection=await db.getConnection();await connection.beginTransaction()
  for(const table of tables)await connection.query(`DELETE FROM \`${table}\``)
  await connection.query('UPDATE users SET parent_id=NULL');await connection.query('DELETE FROM users');await connection.query('DELETE FROM admins')
  const [root]=await connection.query('INSERT INTO users (phone,username,password_hash,is_root) VALUES (?,?,?,1)',['11100000000','\u5546\u5708\u6839\u8d26\u6237',rootHash]);await connection.query('INSERT INTO team_notice_state (user_id) VALUES (?)',[root.insertId]);await connection.query('INSERT INTO admins (username,password_hash) VALUES (?,?)',['admin',adminHash]);await connection.query("INSERT INTO admin_audit_log (admin_id,action) VALUES (?,'reset_data')",[adminId])
  uploadsChanged=true;for(const name of await readdir(uploadDir))await rm(path.join(uploadDir,name),{recursive:true,force:true});await syncDirectory(uploadDir)
  commitAttempted=true;await connection.commit();committed=true;await invalidateSessions();await unlink(marker);await syncDirectory(backupDir);return backup
 }catch(e){
  try{if(connection&&!commitAttempted)await connection.rollback();if(uploadsChanged&&!commitAttempted){await restoreResetUploads(backup,uploadDir)}if(!commitAttempted){await unlink(marker);await syncDirectory(backupDir)}}catch(recovery){healthy=false;e.recoveryFailed=true}
  if(commitAttempted){healthy=false;e.recoveryFailed=true;try{await writeFile(marker,'maintenance required\n',{flag:'wx',mode:0o600})}catch{}}if(!healthy)e.maintenanceRequired=true;throw e
 }finally{if(connection)connection.release()}
}
