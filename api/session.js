/**
 * GET    /api/session  → 当前会话（飞书 OAuth 登录态）
 * DELETE /api/session  → 退出登录
 *
 * 除会话本身外，还会返回 Appwrite 会话密钥（appwriteSession）：
 * 浏览器侧的读写直连 Appwrite，表权限收紧到 users 之后必须带上这个密钥，
 * 前端拿到后调用 Client.setSession()。密钥只在持有有效 th_session 时下发。
 */
import {
  readSession, clearSessionCookie,
  readAppwriteSessionCookie, setAppwriteSessionCookie, clearAppwriteSessionCookie,
} from './_lib/session.js';
import { findOne } from './_lib/store.js';
import { ensureSessionForMember, appwriteSessionValid, identityReady } from './_lib/appwrite-identity.js';

export default async function handler(req, res) {
  // 开放麦接口通过 vercel.json 重写到本函数（__om 指定子路由），
  // 复用已有 Serverless Function，避免新增函数超出 Hobby 计划 12 个上限。
  const omRoute = req.query?.__om;
  if (omRoute) {
    const { handleOpenMic } = await import('./_lib/openmic-api.js');
    return handleOpenMic(String(omRoute), req, res);
  }
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'DELETE' || req.method === 'POST') {
    clearSessionCookie(res);
    clearAppwriteSessionCookie(res);
    return res.status(200).json({ ok: true });
  }

  const session = readSession(req);
  if (!session) return res.status(200).json({ ok: true, session: null });

  // 成员状态复核与 Appwrite 密钥校验互不依赖，并发执行省掉一次往返。
  const [member, validSecret] = await Promise.all([
    findOne('members', '$id', session.sub).catch(() => null),
    (async () => {
      const { secret, issuedAt } = readAppwriteSessionCookie(req);
      if (!secret) return '';
      // 刚签发 30 分钟内直接复用，跳过 /account 往返（启动快 300–500ms）；
      // 更早的 Cookie 仍校验一次，避免会话被删后前端静默读空。
      if (issuedAt && Date.now() / 1000 - issuedAt < 1800) return secret;
      return (await appwriteSessionValid(secret)) ? secret : '';
    })(),
  ]);

  // 会话签发后成员状态可能变化（如被转为 Alumni），每次读取都复核一次。
  if (member) {
    const status = String(member.member_status || 'active').toLowerCase();
    if (status === 'alumni' || status === 'inactive' || member.is_login_enabled === false) {
      clearSessionCookie(res);
      clearAppwriteSessionCookie(res);
      return res.status(200).json({ ok: true, session: null, revoked: status === 'alumni' ? 'alumni' : 'inactive' });
    }
  }
  // 开放麦外部评委：会员资格在开放麦评委名单中复核，停用或移除后立即失效。
  if (!member && session.role === 'judge' && String(session.sub || '').startsWith('judge_')) {
    const judge = await findOne('openmic_judges', '$id', session.sub.slice(6)).catch(() => null);
    if (!judge || judge.active === false) {
      clearSessionCookie(res);
      clearAppwriteSessionCookie(res);
      return res.status(200).json({ ok: true, session: null, revoked: 'judge' });
    }
  }

  // Appwrite 会话密钥：有效就复用，失效或缺失就现场开通。
  let appwriteSession = validSecret;
  if (!appwriteSession && identityReady()) {
    appwriteSession = await ensureSessionForMember({
      id: session.sub,
      name: member?.name || session.name,
      email: member?.email || session.email,
      feishu_open_id: session.openId || member?.feishu_open_id,
    }).catch(() => '');
    if (appwriteSession) setAppwriteSessionCookie(res, appwriteSession);
  }

  return res.status(200).json({
    ok: true,
    session: {
      id: session.sub,
      name: member?.name || session.name,
      email: member?.email || session.email,
      role: session.role,
      team: member?.team || session.team,
      avatar: member?.avatar_240 || member?.avatar || '',
      provider: session.provider || 'feishu',
      memberStatus: member?.member_status || 'active',
      exp: session.exp,
      appwriteSession,
    },
  });
}
