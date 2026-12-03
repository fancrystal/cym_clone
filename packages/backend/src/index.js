import { realpathSync } from 'node:fs'
import { validateResetTarget } from './commerce/reset-target.js'
import { createMysqlDump } from './commerce/mysql-dump.js'
import 'dotenv/config'
import { createApp } from './app.js'
import { createPool } from './db.js'

const port = Number(process.env.PORT || 3100)
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET 至少需要 32 个字符')
if (!/^[a-f0-9]{64}$/i.test(process.env.WITHDRAWAL_ENCRYPTION_KEY || '')) throw new Error('WITHDRAWAL_ENCRYPTION_KEY 必须为 64 位十六进制')
if(process.env.RESET_BACKUP_DIR){const configuredUpload=process.env.UPLOAD_DIR||'';if(configuredUpload!=='/srv/bdsq/uploads'||process.env.RESET_BACKUP_DIR!=='/srv/bdsq/reset-backups')throw Error('Reset directory configuration invalid');validateResetTarget({database:process.env.DB_NAME,user:process.env.DB_USER,host:process.env.DB_HOST||'127.0.0.1',port:process.env.DB_PORT||3306,upload:realpathSync(configuredUpload),backup:realpathSync(process.env.RESET_BACKUP_DIR)})}
createApp({ db: createPool(), secret: process.env.JWT_SECRET, resetOptions: process.env.RESET_BACKUP_DIR ? {backupDir:process.env.RESET_BACKUP_DIR,databaseName:process.env.DB_NAME,rootHash:process.env.RESET_ROOT_HASH,adminHash:process.env.RESET_ADMIN_HASH,dump:createMysqlDump()} : null }).listen(port, '127.0.0.1', () => console.log(`API listening on 127.0.0.1:${port}`))
