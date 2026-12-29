import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Globe2, LifeBuoy, TriangleAlert, X } from 'lucide-react';
import './help.css';

/* ============================================================
 * 帮助中心 · 运行情况（参考 Apple 系统状态页的信息结构）
 *
 * 当前数据库迁移尚未完成、暂不可访问，本模块全部为手工维护的
 * 静态状态数据，不发起任何数据库查询。恢复后更新此文件即可。
 * ============================================================ */

export const RECOVERY_ETA = {
  iso: '2027-01-10',
  zh: '2027 年 1 月 10 日左右',
  en: 'around January 10, 2027',
};
export const STATUS_UPDATED_AT = { iso: '2026-12-29', zh: '2026 年 12 月 29 日', en: 'December 29, 2026' };

export const STATUS_LABEL = {
  operational: { zh: '运行正常', en: 'Operational' },
  degraded: { zh: '部分受影响', en: 'Partially affected' },
  outage: { zh: '暂不可用', en: 'Unavailable' },
};

export const STATUS_GROUPS = [
  {
    id: 'core',
    title: { zh: '核心服务', en: 'Core services' },
    items: [
      {
        id: 'database',
        name: { zh: '数据库与数据存储', en: 'Database & data storage' },
        status: 'outage',
        detail: {
          zh: '数据库迁移尚未完成，业务数据暂时无法读取或写入。恢复后数据将完整保留。',
          en: 'The database migration is not finished yet, so business data cannot be read or written. All data will be preserved once restored.',
        },
      },
      {
        id: 'auth',
        name: { zh: '登录与身份验证', en: 'Sign-in & authentication' },
        status: 'degraded',
        detail: {
          zh: '登录入口可以打开；登录后读取角色、团队与个人资料可能失败。',
          en: 'The sign-in page is available, but loading roles, teams and profile details after signing in may fail.',
        },
      },
      {
        id: 'members',
        name: { zh: '成员与团队名册', en: 'Members & teams' },
        status: 'outage',
        detail: {
          zh: '成员资料、团队编制与历届成员信息暂不可用。',
          en: 'Member profiles, team rosters and alumni records are temporarily unavailable.',
        },
      },
      {
        id: 'tasks',
        name: { zh: '任务与月报', en: 'Tasks & monthly reports' },
        status: 'outage',
        detail: {
          zh: '任务看板、月报提交与评审记录暂不可用。',
          en: 'The task board, monthly report submission and reviews are temporarily unavailable.',
        },
      },
      {
        id: 'points',
        name: { zh: '积分与排行', en: 'Points & rankings' },
        status: 'outage',
        detail: {
          zh: '积分流水、积分规则、申诉与排行榜暂不可用。',
          en: 'Point transactions, rules, appeals and rankings are temporarily unavailable.',
        },
      },
      {
        id: 'events',
        name: { zh: '活动与报名', en: 'Events & sign-ups' },
        status: 'outage',
        detail: {
          zh: '活动日程、报名与签到记录暂不可用。',
          en: 'Event schedules, sign-ups and check-in records are temporarily unavailable.',
        },
      },
      {
        id: 'inbox',
        name: { zh: '站内通知', en: 'In-app notifications' },
        status: 'outage',
        detail: {
          zh: '站内信与通知记录暂不可用。',
          en: 'In-app messages and notification history are temporarily unavailable.',
        },
      },
      {
        id: 'hall',
        name: { zh: '十周年纪念馆', en: '10th Anniversary Hall of Honor' },
        status: 'degraded',
        detail: {
          zh: '公开页面仍可打开，但届次、成员与影像数据可能显示不全。',
          en: 'The public page still opens, but term, member and media data may be incomplete.',
        },
      },
      {
        id: 'openmic',
        name: { zh: '开放麦（签到 / 评委台 / 管理）', en: 'Open Mic (check-in / judges / admin)' },
        status: 'outage',
        detail: {
          zh: '开放麦签到、评委评分与管理后台依赖数据库，暂不可用。',
          en: 'Open Mic check-in, judge scoring and the admin console rely on the database and are unavailable.',
        },
      },
      {
        id: 'feishu',
        name: { zh: '飞书同步与通知', en: 'Feishu sync & notifications' },
        status: 'outage',
        detail: {
          zh: '通讯录同步与飞书通知依赖数据库，已暂停，恢复后会自动补跑。',
          en: 'Directory sync and Feishu notifications depend on the database and are paused; they will resume after recovery.',
        },
      },
      {
        id: 'settings',
        name: { zh: '系统设置与数据备份', en: 'Settings & data backup' },
        status: 'degraded',
        detail: {
          zh: '本地偏好设置可用；云端设置读取与备份导出暂不可用。',
          en: 'Local preferences still work; cloud settings and backup export are temporarily unavailable.',
        },
      },
    ],
  },
  {
    id: 'support',
    title: { zh: '基础服务', en: 'Supporting services' },
    items: [
      { id: 'help', name: { zh: '帮助中心与运行情况', en: 'Help Center & system status' }, status: 'operational' },
      { id: 'a11y', name: { zh: '无障碍设置', en: 'Accessibility settings' }, status: 'operational' },
      { id: 'legal', name: { zh: '使用协议与隐私政策', en: 'Terms of Use & Privacy Policy' }, status: 'operational' },
    ],
  },
];

/** 登录页内嵌的紧凑摘要条目（只列最关键的几项）。 */
const EMBED_ITEMS = [
  { zh: '数据库、成员、任务、积分等主要功能', en: 'Database, members, tasks, points and other main features', status: 'outage' },
  { zh: '登录入口（登录后部分资料可能无法加载）', en: 'Sign-in (some profile data may fail to load)', status: 'degraded' },
  { zh: '十周年纪念馆公开页（部分内容可能不全）', en: 'Hall of Honor public page (may be incomplete)', status: 'degraded' },
  { zh: '帮助中心与无障碍设置', en: 'Help Center & accessibility settings', status: 'operational' },
];

const L = (isEn, zh, en) => (isEn ? en : zh);

function StatusDot({ status }) {
  return <i className={`hk-dot hk-dot-${status}`} aria-hidden="true" />;
}

/** 登录页内嵌的运行情况模块：概览 + 关键影响 + 全部状态入口。 */
export function HelpStatusBoard({ isEn = false, compact = true }) {
  return (
    <section className={`hk-embed${compact ? ' is-compact' : ''}`} aria-label={L(isEn, '运行情况', 'System status')}>
      <div className="hk-embed-head">
        <span className="hk-embed-state"><StatusDot status="outage" />{L(isEn, '部分功能暂时不可用', 'Some services are temporarily unavailable')}</span>
        <a className="hk-embed-more" href="/help">{L(isEn, '全部运行情况', 'Full status')} →</a>
      </div>
      <p className="hk-embed-eta">
        {L(isEn, `数据库迁移尚未完成，预计 ${RECOVERY_ETA.zh}恢复。`, `The database migration is not finished. Expected recovery: ${RECOVERY_ETA.en}.`)}
      </p>
      {compact && (
        <ul className="hk-embed-list">
          {EMBED_ITEMS.map(item => (
            <li key={item.status + item.en}>
              <StatusDot status={item.status} />
              <span>{L(isEn, item.zh, item.en)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StatusRow({ item, isEn }) {
  const [open, setOpen] = useState(false);
  const detail = item.detail ? L(isEn, item.detail.zh, item.detail.en) : '';
  const label = L(isEn, STATUS_LABEL[item.status].zh, STATUS_LABEL[item.status].en);
  const name = L(isEn, item.name.zh, item.name.en);
  return (
    <li className={`hk-row hk-row-${item.status}`}>
      <button
        type="button"
        className="hk-row-btn"
        aria-expanded={detail ? open : undefined}
        onClick={() => detail && setOpen(v => !v)}
        disabled={!detail}
      >
        <span className="hk-row-name">{name}</span>
        <span className="hk-row-state">
          <StatusDot status={item.status} />
          <span>{label}</span>
          {detail && <ChevronDown size={15} className={`hk-chev${open ? ' is-open' : ''}`} aria-hidden="true" />}
        </span>
      </button>
      {detail && open && <p className="hk-row-detail">{detail}</p>}
    </li>
  );
}

/** 独立页面：/help（帮助中心 · 运行情况）。 */
export function HelpCenterPage({ language: languageProp, setLanguage: setLanguageProp }) {
  const [lang, setLang] = useState(() => {
    if (languageProp) return languageProp;
    try { return window.localStorage.getItem('tedx-hub-v2-language') || 'zh'; } catch { return 'zh'; }
  });
  const isEn = lang === 'en';

  useEffect(() => { document.documentElement.lang = isEn ? 'en' : 'zh-CN'; }, [isEn]);
  useEffect(() => {
    const prev = document.title;
    document.title = L(isEn, '运行情况 · 帮助中心 · TEDxZizhuPark Team Hub', 'System Status · Help Center · TEDxZizhuPark Team Hub');
    return () => { document.title = prev; };
  }, [isEn]);

  const changeLanguage = () => {
    const next = isEn ? 'zh' : 'en';
    setLang(next);
    try { window.localStorage.setItem('tedx-hub-v2-language', next); } catch { /* ignore */ }
    if (setLanguageProp) setLanguageProp(next);
  };

  const fromParam = (() => {
    try {
      const from = new URLSearchParams(window.location.search).get('from') || '';
      return from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/help') ? from : '';
    } catch { return ''; }
  })();

  return (
    <div className="hk-page">
      <a className="skip-link" href="#hk-main">{L(isEn, '跳到主要内容', 'Skip to main content')}</a>
      <header className="hk-top">
        <button type="button" className="hk-back" onClick={() => { window.location.href = fromParam || '/'; }}>
          <ArrowLeft size={17} aria-hidden="true" /><span>{L(isEn, '返回', 'Back')}</span>
        </button>
        <img className="hk-brand" src="/assets/brand-lockup.svg" alt="TEDxZizhuPark Team Hub" />
        <div className="hk-top-actions">
          <button type="button" className="language-button" onClick={changeLanguage} aria-label={L(isEn, '切换界面语言', 'Switch interface language')}>
            <Globe2 size={16} aria-hidden="true" /><span>{isEn ? 'English' : '中文'}</span>
          </button>
        </div>
      </header>

      <main className="hk-main" id="hk-main" tabIndex={-1}>
        <nav className="hk-crumbs" aria-label={L(isEn, '面包屑导航', 'Breadcrumb')}>
          <span>{L(isEn, '帮助中心', 'Help Center')}</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{L(isEn, '运行情况', 'System Status')}</span>
        </nav>

        <div className="hk-hero">
          <span className="hk-hero-icon" aria-hidden="true"><LifeBuoy size={22} /></span>
          <div>
            <h1>{L(isEn, '运行情况', 'System Status')}</h1>
            <p>{L(isEn, '以下列出各项功能当前的运行状态；受影响的项目可点击查看说明。', 'The current status of each service is listed below. Select an affected item to see details.')}</p>
          </div>
        </div>

        <section className="hk-summary" aria-label={L(isEn, '当前概况', 'Current overview')}>
          <div className="hk-summary-main">
            <StatusDot status="outage" />
            <strong>{L(isEn, '部分服务暂时不可用', 'Some services are temporarily unavailable')}</strong>
          </div>
          <p className="hk-summary-eta">
            {L(isEn, '原因：数据库迁移尚未完成，数据库暂不可访问。', 'Cause: the database migration is not finished and the database is temporarily unavailable.')}
            {' '}
            {L(isEn, `预计恢复时间：${RECOVERY_ETA.zh}。`, `Estimated recovery: ${RECOVERY_ETA.en}.`)}
          </p>
          <p className="hk-summary-updated">
            {L(isEn, `最后更新：${STATUS_UPDATED_AT.zh}`, `Last updated: ${STATUS_UPDATED_AT.en}`)}
          </p>
        </section>

        {STATUS_GROUPS.map(group => (
          <section className="hk-group" key={group.id} aria-labelledby={`hk-group-${group.id}`}>
            <h2 id={`hk-group-${group.id}`}>{L(isEn, group.title.zh, group.title.en)}</h2>
            <ul className="hk-list">
              {group.items.map(item => <StatusRow key={item.id} item={item} isEn={isEn} />)}
            </ul>
          </section>
        ))}

        <footer className="hk-foot">
          <p>{L(isEn, '本页状态为人工维护，不查询数据库；服务恢复后将及时更新。', 'This status page is maintained manually and does not query the database. It will be updated once services recover.')}</p>
          <p>{L(isEn, '登录或使用中遇到其他问题，请联系团队管理组。', 'For other issues signing in or using the hub, contact the Team Management Group.')}</p>
        </footer>
      </main>
    </div>
  );
}

/** 登录页风险提示弹窗：进入登录页时提示，可关闭。 */
export function RiskNoticeModal({ isEn = false, onClose }) {
  const okRef = useRef(null);
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    try { okRef.current?.focus(); } catch { /* ignore */ }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="hk-overlay"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section className="hk-dialog" role="alertdialog" aria-modal="true" aria-labelledby="risk-title" aria-describedby="risk-desc">
        <button type="button" className="hk-dialog-close" onClick={onClose} aria-label={L(isEn, '关闭提示', 'Close notice')}>
          <X size={17} aria-hidden="true" />
        </button>
        <span className="hk-dialog-icon" aria-hidden="true"><TriangleAlert size={22} /></span>
        <h2 id="risk-title">{L(isEn, '服务状态提示', 'Service notice')}</h2>
        <p id="risk-desc" className="hk-dialog-lead">
          {L(isEn, '当前登录后可暂时无法使用部分功能。', 'After signing in, some features may be temporarily unavailable.')}
        </p>
        <p className="hk-dialog-sub">
          {L(isEn, `数据库迁移尚未完成，预计 ${RECOVERY_ETA.zh}恢复。`, `The database migration is not finished yet. Estimated recovery: ${RECOVERY_ETA.en}.`)}
        </p>
        <div className="hk-dialog-actions">
          <a className="hk-dialog-link" href="/help">{L(isEn, '查看运行情况', 'View system status')}</a>
          <button type="button" className="hk-dialog-ok" onClick={onClose} ref={okRef}>
            {L(isEn, '我知道了', 'Got it')}
          </button>
        </div>
      </section>
    </div>
  );
}
