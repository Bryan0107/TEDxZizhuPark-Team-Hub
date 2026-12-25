/**
 * GET /api/openmic/me
 * 返回当前登录账号在开放麦里的角色（用于侧栏入口显隐，真正的权限校验在每个接口内）。
 */
import { getOpenMicIdentity, formatJudge } from '../_lib/openmic.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method not allowed' });
  try {
    const identity = await getOpenMicIdentity(req);
    if (!identity.session) {
      return res.status(200).json({ ok: true, authenticated: false, role: 'none', canAdmin: false, canJudge: false, canScore: false, judge: null });
    }
    return res.status(200).json({
      ok: true,
      authenticated: true,
      role: identity.isAdmin ? 'admin' : (identity.judge ? 'judge' : 'member'),
      canAdmin: identity.isAdmin,
      canJudge: identity.canJudge,
      canScore: Boolean(identity.scoringJudge),
      judge: formatJudge(identity.scoringJudge),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err?.message || err).slice(0, 160) });
  }
}
