import { accessSync, constants, lstatSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'
export function validateBackupDir(directory){
 const info=lstatSync(directory);if(!info.isDirectory()||info.isSymbolicLink())throw Error('Invalid backup directory')
 accessSync(directory,constants.R_OK|constants.W_OK|constants.X_OK);return realpathSync(directory)
}
export function readOptional(file){try{return readFileSync(file,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}}
export function maintenanceExists(directory){return readOptional(path.join(directory,'.reset-maintenance'))!==null}
