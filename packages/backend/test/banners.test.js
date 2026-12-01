import { test } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/app.js'

test('公开轮播只查询启用图片并按排序限制数量，管理接口需要管理员', async t => {
  const queries = []
  const db = { query: async (sql, values) => { queries.push([sql, values]); return [[]] } }
  const server = createApp({ db, secret: 'test-secret' }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await new Promise(resolve => server.once('listening', resolve))
  const base = `http://127.0.0.1:${server.address().port}/api`
  assert.deepEqual((await (await fetch(base + '/banners')).json()).data, [])
  assert.match(queries[0][0], /WHERE is_active\s*=\s*1.*ORDER BY sort_order.*LIMIT 10/i)
  assert.equal((await fetch(base + '/admin/banners')).status, 401)
})

test('管理员可以创建、修改和删除轮播图，非法图片被拒绝', async t => {
  const calls = []
  const db = { query: async (sql, values) => {
    calls.push([sql, values])
    if (sql.startsWith('SELECT id FROM admins')) return [[{ id: 1 }]]
    if (sql.startsWith('INSERT')) return [{ insertId: 7 }]
    return [{ affectedRows: 1 }]
  } }
  const server = createApp({ db, secret: 'test-secret' }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await new Promise(resolve => server.once('listening', resolve))
  const url = `http://127.0.0.1:${server.address().port}/api/admin/banners`
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.sign({id:1,role:'admin'}, 'test-secret')}` }
  const body = {image_url:'/api/uploads/' + 'a'.repeat(40) + '.png', title:'测试', sort_order:2, is_active:true}
  assert.equal((await fetch(url, {method:'POST',headers,body:JSON.stringify({...body,image_url:'https://example.com/a.png'})})).status, 400)
  assert.equal((await fetch(url, {method:'POST',headers,body:JSON.stringify(body)})).status, 200)
  assert.equal((await fetch(url + '/7', {method:'PUT',headers,body:JSON.stringify({...body,is_active:false})})).status, 200)
  assert.equal((await fetch(url + '/7', {method:'DELETE',headers})).status, 200)
  assert.deepEqual(calls.find(([sql]) => sql.startsWith('UPDATE banners'))[1], [body.image_url,'测试',2,0,'7'])
})
