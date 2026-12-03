import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWriteGate } from '../src/commerce/write-gate.js'

test('exclusive reset prevents new writes and waits for active writes', async()=>{
 const gate=createWriteGate();const leave=gate.enter();assert.ok(leave);const pending=gate.begin();assert.equal(gate.enter(),null);let ready=false;pending.then(()=>{ready=true});await new Promise(r=>setTimeout(r,5));assert.equal(ready,false);leave();const end=await pending;assert.equal(ready,true);assert.equal(gate.enter(),null);end();assert.ok(gate.enter())
})
