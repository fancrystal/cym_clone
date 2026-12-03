import {spawn} from 'node:child_process'
import {createReadStream} from 'node:fs'
import {pipeline} from 'node:stream/promises'
export function createMysqlRestore(env=process.env){
 const {DB_NAME,DB_USER,DB_PASSWORD,DB_HOST='127.0.0.1',DB_PORT='3306'}=env
 if(!/^[A-Za-z0-9_]+$/.test(DB_NAME||'')||!DB_USER||DB_PASSWORD===undefined||!/^\d+$/.test(String(DB_PORT)))throw Error('Database restore configuration invalid')
 return async file=>{
  const child=spawn('mysql',['--host='+DB_HOST,'--port='+DB_PORT,'--user='+DB_USER,DB_NAME],{env:{PATH:process.env.PATH,MYSQL_PWD:DB_PASSWORD},stdio:['pipe','ignore','pipe']});child.stderr.resume()
  const exit=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('Database restore failed')))});try{await Promise.all([pipeline(createReadStream(file),child.stdin),exit])}catch(e){child.kill();throw Error('Database restore failed')}
 }
}
