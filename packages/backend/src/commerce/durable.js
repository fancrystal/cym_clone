import {open} from 'node:fs/promises'
export async function syncFile(file){const h=await open(file,process.platform==='win32'?'r+':'r');try{await h.sync()}finally{await h.close()}}
export async function syncDirectory(dir){if(process.platform==='win32')return;const h=await open(dir,'r');try{await h.sync()}finally{await h.close()}}
