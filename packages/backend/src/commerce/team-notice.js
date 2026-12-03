export function advanceNotice(state, depth) {
  if (depth <= state.highest) return state
  return { highest: depth, from: state.from ?? state.highest, to: depth }
}
export function acknowledgeNotice(state, seen) {
  if (state.to === null || seen <= state.from) return state
  if (seen >= state.to) return { ...state, from: null, to: null }
  return { ...state, from: seen }
}

export async function recordTeamGrowth(c, userId) {
  const [ancestors] = await c.query(`WITH RECURSIVE ancestors AS (
    SELECT u.parent_id id, 1 depth FROM users u WHERE u.id=? AND u.parent_id IS NOT NULL
    UNION ALL SELECT u.parent_id, a.depth+1 FROM ancestors a JOIN users u ON u.id=a.id WHERE u.parent_id IS NOT NULL AND a.depth<100
  ) SELECT id, depth FROM ancestors ORDER BY id`, [userId])
  for (const ancestor of ancestors) {
    const [[row]] = await c.query('SELECT highest_depth, pending_from, pending_to FROM team_notice_state WHERE user_id=? FOR UPDATE', [ancestor.id])
    if (!row) throw new Error('Missing team notice baseline')
    const state=advanceNotice({highest:Number(row.highest_depth),from:row.pending_from === null ? null : Number(row.pending_from),to:row.pending_to === null ? null : Number(row.pending_to)}, Number(ancestor.depth))
    await c.query('UPDATE team_notice_state SET highest_depth=?,pending_from=?,pending_to=? WHERE user_id=?',[state.highest,state.from,state.to,ancestor.id])
  }
}
export async function getTeamNotice(c, userId) {
  const [[row]]=await c.query('SELECT pending_from,pending_to FROM team_notice_state WHERE user_id=?',[userId])
  return row && row.pending_to !== null ? {from:Number(row.pending_from),to:Number(row.pending_to)} : null
}
export async function acknowledgeTeamNotice(c, userId, seen) {
  const [[row]]=await c.query('SELECT highest_depth,pending_from,pending_to FROM team_notice_state WHERE user_id=? FOR UPDATE',[userId])
  if (!row) return
  const state=acknowledgeNotice({highest:Number(row.highest_depth),from:row.pending_from === null ? null : Number(row.pending_from),to:row.pending_to === null ? null : Number(row.pending_to)},seen)
  await c.query('UPDATE team_notice_state SET pending_from=?,pending_to=? WHERE user_id=?',[state.from,state.to,userId])
}

export async function reconcileTeamDepths(c, ancestors) {
  for (const ancestor of ancestors) {
    const [[row]]=await c.query('SELECT highest_depth,pending_from,pending_to FROM team_notice_state WHERE user_id=? FOR UPDATE',[ancestor.id])
    if(!row)throw new Error('Missing team notice baseline')
    const [[count]]=await c.query(`WITH RECURSIVE team AS (SELECT id,1 depth FROM users WHERE parent_id=? UNION ALL SELECT u.id,t.depth+1 FROM users u JOIN team t ON u.parent_id=t.id WHERE t.depth<100) SELECT COALESCE(MAX(depth),0) depth FROM team`,[ancestor.id])
    const depth=Number(count.depth), from=row.pending_from===null?null:Number(row.pending_from), oldTo=row.pending_to===null?null:Number(row.pending_to)
    const to=oldTo===null?null:Math.min(oldTo,depth), keep=from!==null && to!==null && to>from
    await c.query('UPDATE team_notice_state SET highest_depth=?,pending_from=?,pending_to=? WHERE user_id=?',[depth,keep?from:null,keep?to:null,ancestor.id])
  }
}
