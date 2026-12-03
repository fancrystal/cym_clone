import {spawn} from 'node:child_process'
import {createWriteStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
export function createMysqlDump(env=process.env){
 const {DB_NAME,DB_USER,DB_PASSWORD,DB_HOST='127.0.0.1',DB_PORT='3306'}=env
 if(!/^[A-Za-z0-9_]+$/.test(DB_NAME||'')||!DB_USER||DB_PASSWORD===undefined||!/^\d+$/.test(String(DB_PORT)))throw Error('Database backup configuration invalid')
 return async file=>{
  const args=['--host='+DB_HOST,'--port='+DB_PORT,'--user='+DB_USER,'--single-transaction','--skip-lock-tables','--no-tablespaces','--set-gtid-purged=OFF','--routines','--triggers',DB_NAME]
  const child=spawn('mysqldump',args,{env:{PATH:process.env.PATH,MYSQL_PWD:DB_PASSWORD},stdio:['ignore','pipe','pipe']});child.stderr.resume()
  const exit=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('Database dump failed')))});try{await Promise.all([pipeline(child.stdout,createWriteStream(file,{flags:'wx',mode:0o600})),exit])}catch(e){child.kill();throw Error('Database dump failed')}
 }
}
