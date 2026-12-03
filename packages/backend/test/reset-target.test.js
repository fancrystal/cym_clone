import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateResetTarget} from '../src/commerce/reset-target.js'
test('production reset accepts only the independent BDSQ database and paths',()=>{
 const ok={database:'bdsq_db',user:'bdsq_app',host:'127.0.0.1',port:3306,upload:'/srv/bdsq/uploads',backup:'/srv/bdsq/reset-backups'};assert.doesNotThrow(()=>validateResetTarget(ok));for(const changes of [{database:'cym_db'},{host:'other'},{user:'root'},{port:3307},{upload:'/srv/cym/uploads'},{backup:'/srv/cym/backups'}])assert.throws(()=>validateResetTarget({...ok,...changes}))
})
