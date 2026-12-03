export function validateResetTarget({database,user,host,port,upload,backup}){
 if(database!=='bdsq_db'||user!=='bdsq_app'||!['127.0.0.1','localhost'].includes(host)||Number(port)!==3306||upload!=='/srv/bdsq/uploads'||backup!=='/srv/bdsq/reset-backups')throw Error('Reset target must be the isolated BDSQ instance')
}
