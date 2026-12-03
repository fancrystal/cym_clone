import { createSessionEpoch } from './commerce/session-epoch.js'
import { createWriteGate } from './commerce/write-gate.js'
import { validateBackupDir, maintenanceExists } from './commerce/reset-storage.js'
import { isRongjue } from './commerce/rongjue.js'
import express from 'express'
import jwt from 'jsonwebtoken'
import { rateLimit } from 'express-rate-limit'
import { routes } from './routes.js'
import path from 'node:path'

export function createApp({ db, secret, uploadDir = process.env.UPLOAD_DIR || path.resolve('uploads'), resetOptions = null } = {}) {
  const app = express()
  const sessions=createSessionEpoch(resetOptions?.backupDir)
  const gate=createWriteGate({initialLocked: Boolean(resetOptions?.backupDir && maintenanceExists(validateBackupDir(resetOptions.backupDir))),waitMs:resetOptions?.gateWaitMs ?? 30000})
  app.use((req,res,next)=>{if(gate.locked)return res.status(503).json({message:'\u7cfb\u7edf\u7ef4\u62a4\u4e2d'});if(req.method==='POST' && /^\/api\/admin\/reset\/?$/i.test(req.path))return next();if(!['POST','PUT','PATCH','DELETE'].includes(req.method))return next();const leave=gate.enter();if(!leave)return res.status(503).json({message:'\u7cfb\u7edf\u7ef4\u62a4\u4e2d'});req._cymReleaseWrite=leave;res.once('finish',leave);res.once('close',()=>{if(!req._cymAsync)leave()});next()})
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback')
  app.use(express.json({ limit: '1mb' }))
  const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: '尝试次数过多，请稍后再试' } })
  app.use(['/api/auth/login', '/api/admin/login', '/api/admin/reset'], loginLimit)
  app.use(['/api/auth/register', '/api/transfer', '/api/withdrawals'], rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: '尝试次数过多，请稍后再试' } }))
  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.use('/api/uploads', express.static(uploadDir, { dotfiles: 'deny', index: false, setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff') }))
  const auth = (req, res, next) => {
    try { req.identity = jwt.verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), secret); if(!sessions.accepts(req.identity))throw Error('session expired'); next() }
    catch { res.status(401).json({ message: '请先登录' }) }
  }
  app.get('/api/products', async (_req, res, next) => {
    try { const [data] = await db.query('SELECT * FROM products WHERE active = 1 ORDER BY sort_order ASC, id DESC'); res.json({ data }) } catch (error) { next(error) }
  })
  app.get('/api/me', auth, async (req, res, next) => {
    try { if (req.identity.role !== 'user') return res.status(403).json({ message: '无权限' }); const [[data]] = await db.query('SELECT id, phone, username, invite_code, is_root, balance, purchase_count FROM users WHERE id = ? AND status = ?', [req.identity.id, 'active']); if (!data) return res.status(401).json({ message: '账户不可用' }); const [team] = await db.query('WITH RECURSIVE team AS (SELECT id, 1 depth FROM users WHERE parent_id = ? UNION ALL SELECT u.id, team.depth + 1 FROM users u JOIN team ON u.parent_id = team.id WHERE team.depth < 100) SELECT depth, COUNT(*) count FROM team GROUP BY depth', [req.identity.id]); data.is_rongjue = isRongjue(Number(team.find(row => row.depth === 1)?.count || 0), team.reduce((sum, row) => sum + Number(row.count), 0)); res.json({ data }) } catch (error) { next(error) }
  })
  app.use('/api', routes(db, secret, uploadDir, {gate,resetOptions,sessions}))
  app.use((error, _req, res, _next) => { const status = error.status || (error.code === 'ER_DUP_ENTRY' ? 409 : 500); if (status === 500) console.error('API error:', error.code || error.name); res.status(status).json({ message: status === 500 ? '系统暂时不可用' : (error.code === 'ER_DUP_ENTRY' ? '手机号、用户名或请求已存在' : error.message) }) })
  return app
}
