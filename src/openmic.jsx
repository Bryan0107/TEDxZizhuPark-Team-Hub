/**
 * 开放麦（Open Mic）
 *
 * 三个入口共用一套数据与权限（全部走服务端 /api/openmic/*）：
 * 1. OpenMicCheckinPage —— 参与者自助签到页（公开路由 /openmic/checkin，无需登录，多端适配）
 * 2. OpenMicJudgePage   —— 评委台（飞书登录；按名单查看学生信息/背景/签到，在线打分）
 * 3. OpenMicAdminPage   —— 管理后台（仅管理员：活动、名单、评委、评分标准、评分汇总）
 * 4. OpenMicJudgeShell  —— 外部评委（不在成员库）飞书登录后的独立外壳
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Award, BookOpen, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight,
  CircleAlert, ClipboardCheck, Clock3, Copy, Download, ExternalLink, Eye, FileSpreadsheet, Globe2,
  Info, ListChecks, LockKeyhole, LogOut, MapPin, Menu, Mic, Pencil, Plus, QrCode, RefreshCw, RotateCcw,
  Save, Search, Send, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Star, Trash2, Trophy,
  Upload, UserCheck, UserRound, Users, X, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { useDialogA11y } from './a11y';
import { A11yButton } from './accessibility';
import { OnboardingGuide, GuideButton, RoleEmptyGuide, GUIDE_EVENT, guideSeenKey, readSidebarCollapsed, writeSidebarCollapsed } from './onboarding';

const OM_API = '/api/openmic';
const pad2 = n => String(n).padStart(2, '0');
const L = (isEn, zh, en) => (isEn ? en : zh);

async function api(path, options = {}) {
  try {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok) return { ok: false, status: res.status, ...(data || { error: `HTTP_${res.status}`, message: L(false, '请求失败，请稍后重试', 'Request failed') }) };
    return data || { ok: false, error: 'INVALID_RESPONSE', message: '服务返回异常' };
  } catch (err) {
    // 网络异常统一成与业务错误同形的对象，返回 ok:false。
    return { ok: false, status: 0, error: 'NETWORK', message: String(err?.message || err) };
  }
}

const fmtDateTime = (iso, isEn) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return isEn ? `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : `${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const fmtTime = (iso, isEn) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (dateStr, isEn) => {
  if (!dateStr) return '';
  const [y, m, d] = String(dateStr).split('-');
  if (!y || !m || !d) return dateStr;
  return isEn ? `${MONTHS_EN[Number(m) - 1] || m} ${Number(d)}, ${y}` : `${y}年${Number(m)}月${Number(d)}日`;
};
const eventWhen = (event, isEn) => {
  if (!event) return '';
  return [fmtDate(event.event_date, isEn), event.start_time, event.venue].filter(Boolean).join(' · ');
};
const EVENT_STATUS = { draft: ['筹备中', 'Draft'], open: ['进行中', 'Live'], closed: ['已结束', 'Closed'] };
const statusTone = status => (status === 'open' ? 'green' : status === 'closed' ? 'gray' : 'amber');

function downloadCsv(filename, rows) {
  const cell = value => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = `\ufeff${rows.map(r => r.map(cell).join(',')).join('\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function OmModal({ title, subtitle, onClose, children, footer, size = 'md' }) {
  const dialogRef = useDialogA11y(onClose);
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal modal-${size} om-modal`} role="dialog" aria-modal="true" aria-label={title} ref={dialogRef} tabIndex={-1}>
        <div className="modal-header">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭弹窗 / Close dialog"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

function useStoredLang() {
  const [lang, setLang] = useState(() => {
    try { return window.localStorage.getItem('tedx-hub-v2-language') || 'zh'; } catch { return 'zh'; }
  });
  const change = next => {
    setLang(next);
    try { window.localStorage.setItem('tedx-hub-v2-language', next); } catch { /* ignore */ }
  };
  return [lang, change];
}

function OmPageSkeleton({ isEn }) {
  return (
    <div className="page om-page" aria-busy="true" aria-label={L(isEn, '正在加载', 'Loading')}>
      <div className="om-skel-head"><i /><i /></div>
      <div className="om-skel-cards">{[0, 1, 2, 3].map(n => <i key={n} />)}</div>
      <div className="om-skel-body"><i /><i /><i /></div>
    </div>
  );
}

function OpenMicQrModal({ event, isEn, onClose, notify }) {
  const dialogRef = useDialogA11y(onClose);
  const [src, setSrc] = useState('');
  const url = `${window.location.origin}/openmic/checkin?event=${encodeURIComponent(event.id)}`;
  useEffect(() => {
    let alive = true;
    import('qrcode')
      .then(mod => mod.toDataURL(url, { margin: 1, width: 440, errorCorrectionLevel: 'M' }))
      .then(data => { if (alive) setSrc(data); })
      .catch(() => { if (alive) setSrc(''); });
    return () => { alive = false; };
  }, [url]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify(L(isEn, '签到链接已复制', 'Check-in link copied'));
    } catch {
      notify(L(isEn, '复制失败，请手动选择链接复制', 'Copy failed, please select and copy the link manually'));
    }
  };
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal modal-md om-modal" role="dialog" aria-modal="true" aria-labelledby="om-qr-title" ref={dialogRef} tabIndex={-1}>
        <div className="modal-header">
          <div><h2 id="om-qr-title">{L(isEn, '开放麦签到二维码', 'Open Mic check-in QR')}</h2><p>{event.title}</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={L(isEn, '关闭', 'Close')}><X size={20} /></button>
        </div>
        <div className="modal-body">
          <div className="om-qr-wrap">
            {src ? <img src={src} alt={L(isEn, '开放麦签到二维码', 'Open Mic check-in QR code')} className="om-qr-img" /> : <div className="om-qr-placeholder">{L(isEn, '正在生成二维码…', 'Generating QR code…')}</div>}
            <code className="om-qr-url">{url}</code>
            <p className="om-muted">{L(isEn, '参与者扫码后选择姓名，并输入联系电话后四位即可完成签到。', 'Participants scan the code, select their name, and enter the last 4 digits of their phone to check in.')}</p>
            <div className="om-qr-actions">
              <button type="button" className="button button-secondary" onClick={copy}><Copy size={15} />{L(isEn, '复制链接', 'Copy link')}</button>
              {src && <a className="button button-primary" href={src} download={`开放麦签到二维码_${event.title}.png`}><Download size={15} />{L(isEn, '下载二维码', 'Download PNG')}</a>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * 1. 参与者自助签到端（公开，精简流程）
 *    选姓名 → 填写联系电话后四位 → 勾选到达确认 → 签到成功提示领取材料
 * ============================================================ */

function CheckinDialog({ person, event, isEn, onClose, onDone }) {
  const dialogRef = useDialogA11y(onClose);
  const [phoneLast4, setPhoneLast4] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);
  const alreadyChecked = Boolean(person.checked_in);

  const submit = async () => {
    if (submitting || alreadyChecked) return;
    if (!/^\d{4}$/.test(phoneLast4)) {
      setError(L(isEn, '请输入联系电话后四位（4 位数字）', 'Enter the last 4 digits of your phone'));
      inputRef.current?.focus();
      return;
    }
    if (!confirmed) {
      setError(L(isEn, '请先勾选「我已到达现场」', 'Please confirm you are on site first'));
      return;
    }
    setSubmitting(true);
    setError('');
    const res = await api(`${OM_API}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ eventId: event.id, participantId: person.id, phoneLast4, confirmed: true }),
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message || L(isEn, '签到失败，请核对后重试或联系现场工作人员', 'Check-in failed. Please check and try again, or ask on-site staff.'));
      if (res.error === 'PHONE_MISMATCH' || res.error === 'INVALID_PHONE_LAST4') {
        setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select?.(); }, 30);
      }
      return;
    }
    onDone(res);
  };

  return (
    <div className="modal-backdrop om-checkin-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="om-checkin-sheet" role="dialog" aria-modal="true" aria-labelledby="om-checkin-title" ref={dialogRef} tabIndex={-1}>
        <button type="button" className="om-sheet-close" onClick={onClose} aria-label={L(isEn, '关闭', 'Close')}><X size={22} aria-hidden="true" /></button>
        {alreadyChecked ? (
          <>
            <div className="om-success-mark small" aria-hidden="true"><Check size={24} /></div>
            <h2 id="om-checkin-title">{person.name}</h2>
            <p className="om-sheet-sub">{L(isEn, '你已完成签到，无需重复操作。', 'You have already checked in.')}</p>
            <div className="om-notice-box compact">
              <div className="om-notice-title"><BookOpen size={18} aria-hidden="true" /><span>{L(isEn, '请到旁边领取', 'Collect at the side desk')}</span></div>
              <ol>
                <li><strong>{L(isEn, '温馨提示', 'Warm Tips')}</strong></li>
                <li><strong>{L(isEn, '《开放麦个人授权协议》', 'Open Mic Personal Authorization Agreement')}</strong></li>
              </ol>
            </div>
            <button type="button" className="om-btn-primary om-btn-wide" onClick={onClose}>{L(isEn, '知道了', 'Got it')}</button>
          </>
        ) : (
          <>
            <span className="om-kicker">{L(isEn, '确认签到', 'Confirm check-in')}</span>
            <h2 id="om-checkin-title">{person.name}</h2>
            <p className="om-sheet-sub">{event.title}</p>
            <label className="om-phone-field" htmlFor={`om-phone-${person.id}`}>
              <span>{L(isEn, '联系电话后四位', 'Last 4 digits of your phone')}</span>
              <input
                id={`om-phone-${person.id}`}
                ref={inputRef}
                data-autofocus
                type="text"
                inputMode="numeric"
                autoComplete="off"
                pattern="[0-9]*"
                maxLength={4}
                placeholder="••••"
                value={phoneLast4}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'om-checkin-error' : undefined}
                onChange={e => {
                  setPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (error) setError('');
                }}
                onKeyDown={e => { if (e.key === 'Enter' && phoneLast4.length === 4 && confirmed) submit(); }}
              />
            </label>
            <label className={`om-confirm-check ${confirmed ? 'checked' : ''}`}>
              <input type="checkbox" checked={confirmed} onChange={e => { setConfirmed(e.target.checked); if (error) setError(''); }} />
              <span className="om-check-box" aria-hidden="true">{confirmed && <Check size={15} />}</span>
              <span>{L(isEn, '我已到达现场，确认签到', 'I am at the venue and confirm my check-in')}</span>
            </label>
            <div className="om-sheet-hint">
              <BookOpen size={16} aria-hidden="true" />
              <span>{L(isEn, '签到后请到旁边领取《温馨提示》和《开放麦个人授权协议》。', 'Collect Warm Tips and the Open Mic Personal Authorization Agreement at the side desk after check-in.')}</span>
            </div>
            {error && <div className="om-form-error" id="om-checkin-error" role="alert"><CircleAlert size={16} aria-hidden="true" /><span>{error}</span></div>}
            <button type="button" className="om-btn-primary om-btn-wide om-btn-lg" disabled={submitting || phoneLast4.length !== 4 || !confirmed} onClick={submit}>
              {submitting ? L(isEn, '正在签到…', 'Checking in…') : L(isEn, '确认签到', 'Confirm check-in')}<ArrowRight size={18} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function OpenMicCheckinPage() {
  const [lang, setLang] = useStoredLang();
  const isEn = lang === 'en';
  const [state, setState] = useState({ loading: true, error: '', event: null, participants: [] });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    document.documentElement.lang = isEn ? 'en' : 'zh-CN';
    document.title = L(isEn, '开放麦 · 参与者签到', 'Open Mic · Check-in');
  }, [isEn]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setState(s => ({ ...s, loading: true, error: '' }));
    const params = new URLSearchParams(window.location.search);
    const ev = params.get('event');
    const res = await api(`${OM_API}/checkin${ev ? `?event=${encodeURIComponent(ev)}` : ''}`);
    if (!res.ok) {
      setState(s => ({ ...s, loading: false, error: res.message || L(isEn, '签到信息加载失败，请稍后重试', 'Failed to load check-in info. Please try again.') }));
      return;
    }
    setState({ loading: false, error: '', event: res.event || null, participants: res.participants || [] });
  }, [isEn]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && !active && !result) load({ silent: true });
    }, 15000);
    const onFocus = () => { if (document.visibilityState === 'visible' && !active && !result) load({ silent: true }); };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); };
  }, [load, active, result]);

  const event = state.event;
  const participants = state.participants;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(p => p.name.toLowerCase().includes(q));
  }, [participants, query]);

  const handleDone = res => {
    setResult(res);
    setActive(null);
    if (res?.participant?.id) {
      setState(s => ({ ...s, participants: s.participants.map(p => (p.id === res.participant.id ? { ...p, checked_in: true } : p)) }));
    }
  };

  const brandBar = (
    <header className="om-checkin-top">
      <img className="om-checkin-logo" src="/assets/brand-lockup.svg" alt="TEDxZizhuPark" />
      <button type="button" className="language-button om-lang-btn" aria-label={isEn ? '切换为中文' : 'Switch to English'} onClick={() => setLang(isEn ? 'zh' : 'en')}>
        <Globe2 size={16} aria-hidden="true" /><span>{isEn ? '中文' : 'EN'}</span>
      </button>
    </header>
  );

  if (state.loading && !event) {
    return (
      <div className="om-checkin-page">
        {brandBar}
        <main className="om-checkin-main">
          <div className="om-skeleton-roster" aria-busy="true" aria-label={L(isEn, '正在加载签到信息', 'Loading check-in')}>
            <i className="om-skel-title" /><i className="om-skel-line" />
            <div className="om-skel-grid">{[0, 1, 2, 3, 4, 5].map(n => <i key={n} />)}</div>
          </div>
        </main>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="om-checkin-page">
        {brandBar}
        <main className="om-checkin-main om-checkin-main-narrow">
          <div className="om-checkin-card om-checkin-state">
            <span className="om-state-icon warn" aria-hidden="true"><CircleAlert size={24} /></span>
            <h1>{L(isEn, '暂时无法加载', 'Unable to load')}</h1>
            <p role="alert">{state.error}</p>
            <button type="button" className="om-btn-primary" onClick={() => load()}><RefreshCw size={17} aria-hidden="true" />{L(isEn, '重新加载', 'Retry')}</button>
          </div>
        </main>
      </div>
    );
  }

  // 成功签到：只保留姓名、时间与领取提示（温馨提示 + 授权协议）
  if (result) {
    return (
      <div className="om-checkin-page">
        {brandBar}
        <main className="om-checkin-main om-checkin-main-narrow">
          <section className="om-checkin-card om-checkin-success">
            <div className="om-success-mark" aria-hidden="true"><Check size={36} strokeWidth={2.4} /></div>
            <span className="om-kicker">{L(isEn, '已签到', 'Checked in')}</span>
            <h1>{L(isEn, `${result.participant.name}，签到成功`, `${result.participant.name}, checked in`)}</h1>
            <p className="om-success-time"><Clock3 size={15} aria-hidden="true" />{fmtDateTime(result.checkedAt, isEn)}</p>
            <div className="om-notice-box">
              <div className="om-notice-title"><BookOpen size={20} aria-hidden="true" /><span>{L(isEn, '请到旁边领取', 'Collect at the side desk')}</span></div>
              <ol>
                <li><strong>{L(isEn, '温馨提示', 'Warm Tips')}</strong></li>
                <li><strong>{L(isEn, '《开放麦个人授权协议》', 'Open Mic Personal Authorization Agreement')}</strong></li>
              </ol>
              <p className="om-notice-foot">{L(isEn, '领取并签署后即完成全部签到流程。', 'Collect and sign both items to complete check-in.')}</p>
            </div>
            <button type="button" className="om-btn-primary om-btn-wide" onClick={() => { setResult(null); setQuery(''); load({ silent: true }); }}>
              {L(isEn, '完成', 'Done')}<ArrowRight size={17} aria-hidden="true" />
            </button>
          </section>
        </main>
      </div>
    );
  }

  const openNow = event && event.status === 'open' && event.checkin_open;

  return (
    <div className="om-checkin-page">
      {brandBar}
      <main className="om-checkin-main">
        {!event ? (
          <div className="om-checkin-card om-checkin-state">
            <h1>{L(isEn, '签到暂未开放', 'Check-in is not open yet')}</h1>
            <p>{L(isEn, '请等待现场工作人员通知，或稍后刷新本页面。', 'Please wait for on-site staff or refresh this page later.')}</p>
          </div>
        ) : !openNow ? (
          <div className="om-checkin-card om-checkin-state">
            <h1>{event.status === 'closed' ? L(isEn, '活动已结束', 'Event closed') : event.status === 'draft' ? L(isEn, '活动尚未开始', 'Event not started') : L(isEn, '签到通道已关闭', 'Check-in closed')}</h1>
            <p><strong>{event.title}</strong></p>
            {eventWhen(event, isEn) && <p className="om-muted">{eventWhen(event, isEn)}</p>}
            <p className="om-muted">{event.status === 'closed' ? L(isEn, '签到通道已关闭，感谢参与。', 'The check-in channel is closed. Thanks for joining.') : L(isEn, '签到开放后刷新本页面即可签到。', 'Refresh this page once check-in opens.')}</p>
          </div>
        ) : (
          <section className="om-checkin-card om-roster-card">
            <div className="om-checkin-head">
              <h1>{L(isEn, '开放麦 · 签到', 'Open Mic · Check-in')}</h1>
              <p className="om-checkin-event">{event.title}</p>
              {eventWhen(event, isEn) && <p className="om-checkin-when">{eventWhen(event, isEn)}</p>}
            </div>
            <label className="om-search">
              <Search size={18} aria-hidden="true" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder={L(isEn, '搜索姓名', 'Search your name')} aria-label={L(isEn, '搜索姓名', 'Search your name')} />
              {query && <button type="button" onClick={() => setQuery('')} aria-label={L(isEn, '清空搜索', 'Clear search')}><X size={16} /></button>}
            </label>
            <p className="om-checkin-hint">{L(isEn, '选择你的姓名，输入联系电话后四位完成签到。', 'Select your name and enter the last 4 digits of your phone number.')}</p>
            {participants.length === 0 ? (
              <div className="om-empty-line">{L(isEn, '本场活动名单尚未公布，请联系现场工作人员。', 'The roster is not published yet. Please ask on-site staff.')}</div>
            ) : filtered.length === 0 ? (
              <div className="om-empty-line">{L(isEn, `没有找到“${query}”，请检查姓名或联系现场工作人员。`, `No match for “${query}”. Check the spelling or ask on-site staff.`)}</div>
            ) : (
              <div className="om-people-grid om-people-grid-simple">
                {filtered.map(person => (
                  <button type="button" key={person.id} className={`om-person ${person.checked_in ? 'is-checked' : ''}`} aria-label={`${person.name}，${person.checked_in ? L(isEn, '已签到', 'checked in') : L(isEn, '未签到，点击签到', 'not checked in, check in')}`} onClick={() => setActive(person)}>
                    <span className="om-person-name">{person.name}</span>
                    <span className={`om-person-status ${person.checked_in ? 'green' : ''}`}>{person.checked_in ? L(isEn, '已签到', 'Checked in') : L(isEn, '未签到', 'Not yet')}</span>
                    <ChevronRight size={17} className="om-person-arrow" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <div className="om-roster-foot-row">
              <button type="button" className="om-icon-text-btn" onClick={() => load({ silent: true })}><RefreshCw size={15} aria-hidden="true" />{L(isEn, '刷新名单', 'Refresh')}</button>
              <span>{L(isEn, '找不到姓名？请联系现场工作人员', 'Can’t find your name? Ask on-site staff')}</span>
            </div>
          </section>
        )}
      </main>

      {active && event && (
        <CheckinDialog person={active} event={event} isEn={isEn} onClose={() => setActive(null)} onDone={handleDone} />
      )}
    </div>
  );
}

/* ============================================================
 * 2. 评委台
 * ============================================================ */

export function OpenMicJudgePage({ isEn = false, notify = () => {}, session }) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [eventId, setEventId] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ scores: {}, note: '' });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const detailRef = useRef(null);

  const load = useCallback(async (ev = '', { silent = false } = {}) => {
    if (!silent) setState(s => ({ ...s, loading: true, error: null }));
    const res = await api(`${OM_API}/judge${ev ? `?event=${encodeURIComponent(ev)}` : ''}`);
    if (!res.ok) { setState({ loading: false, error: res, data: null }); return; }
    setState({ loading: false, error: null, data: res });
  }, []);

  useEffect(() => { load(eventId); }, [eventId, load]);

  useEffect(() => {
    const poll = () => { if (document.visibilityState === 'visible') load(eventId, { silent: true }); };
    const timer = setInterval(poll, 10000);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('focus', poll);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', poll); window.removeEventListener('focus', poll); };
  }, [eventId, load]);

  const data = state.data;
  const rubric = data?.rubric || null;
  const participants = data?.participants || [];
  const selected = participants.find(p => p.id === selectedId) || null;
  const myScore = (data?.myScores || []).find(s => s.participant_id === selectedId) || null;
  const canScore = Boolean(data?.canScore && data?.judge);

  // 选中的学生被删除或切换活动后，回到未选中状态
  useEffect(() => {
    if (selectedId && data && !participants.some(p => p.id === selectedId)) {
      setSelectedId(''); setDirty(false);
    }
  }, [data, selectedId, participants]);

  // 切换学生 / 切换活动 / 评分标准版本变化时，载入我的评分；轮询不覆盖正在编辑的内容
  useEffect(() => {
    if (!selectedId) { setForm({ scores: {}, note: '' }); setDirty(false); return; }
    if (dirty) return;
    const s = (data?.myScores || []).find(x => x.participant_id === selectedId);
    setForm({ scores: { ...(s?.scores || {}) }, note: s?.note || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, data?.event?.id, rubric?.version]);

  const selectParticipant = id => {
    if (id === selectedId) return;
    if (dirty && !window.confirm(L(isEn, '当前评分尚未保存，确定切换到其他学生吗？', 'Your changes are not saved. Switch to another student?'))) return;
    setDirty(false);
    setSelectedId(id);
    if (window.innerWidth < 960) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  const changeEvent = value => {
    if (value === (data?.event?.id || '')) return;
    if (dirty && !window.confirm(L(isEn, '当前评分尚未保存，确定切换活动吗？', 'Your changes are not saved. Switch events?'))) return;
    setDirty(false); setSelectedId('');
    setEventId(value);
  };

  const setDim = (key, raw) => {
    setForm(f => ({ ...f, scores: { ...f.scores, [key]: raw === '' ? undefined : Number(raw) } }));
    setDirty(true);
  };

  const filledCount = rubric ? rubric.dimensions.filter(d => {
    const v = form.scores[d.key];
    return v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));
  }).length : 0;
  const liveTotal = rubric ? Math.round(rubric.dimensions.reduce((sum, d) => {
    const v = form.scores[d.key];
    return sum + (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : 0);
  }, 0) * 10) / 10 : 0;

  const saveScore = async submit => {
    if (!selected || !rubric) return;
    if (submit && filledCount < rubric.dimensions.length) {
      notify(L(isEn, `还有 ${rubric.dimensions.length - filledCount} 个维度未评分，完成后才能提交`, `${rubric.dimensions.length - filledCount} dimension(s) still empty`));
      return;
    }
    const outOfRange = rubric.dimensions.find(d => {
      const v = form.scores[d.key];
      return v !== undefined && v !== null && v !== '' && (Number(v) < d.min || Number(v) > d.max);
    });
    if (outOfRange) { notify(L(isEn, `「${outOfRange.name}」分值需在 ${outOfRange.min}–${outOfRange.max} 之间`, `Score for ${outOfRange.nameEn} must be within ${outOfRange.min}–${outOfRange.max}`)); return; }
    const cleanScores = {};
    rubric.dimensions.forEach(d => {
      const v = form.scores[d.key];
      if (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) cleanScores[d.key] = Number(v);
    });
    setSaving(true);
    const res = await api(`${OM_API}/judge`, {
      method: 'POST',
      body: JSON.stringify({ action: 'saveScore', participantId: selected.id, scores: cleanScores, note: form.note, submit }),
    });
    setSaving(false);
    if (!res.ok) { notify(res.message || L(isEn, '保存失败', 'Save failed')); return; }
    setState(s => {
      if (!s.data) return s;
      const myScores = [...s.data.myScores.filter(x => x.participant_id !== selected.id), res.score];
      const allScores = s.data.allScores
        ? [...s.data.allScores.filter(x => !(x.participant_id === selected.id && x.judge_id === res.score.judge_id)), res.score]
        : [];
      return {
        ...s,
        data: {
          ...s.data,
          myScores,
          allScores,
          stats: { ...s.data.stats, myScored: myScores.length, myDraft: myScores.filter(x => x.status !== 'submitted').length, mySubmitted: myScores.filter(x => x.status === 'submitted').length },
        },
      };
    });
    setForm({ scores: { ...res.score.scores }, note: res.score.note || '' });
    setDirty(false);
    notify(submit
      ? L(isEn, `评分已提交 · 总分 ${res.score.total}`, `Score submitted · total ${res.score.total}`)
      : L(isEn, `草稿已保存 · 当前总分 ${res.score.total}`, `Draft saved · total ${res.score.total}`));
  };

  const scoreOf = id => (data?.myScores || []).find(s => s.participant_id === id) || null;

  const filtered = useMemo(() => participants.filter(p => {
    const q = query.trim().toLowerCase();
    if (q && !`${p.name}${p.english}${p.school}${p.topic}`.toLowerCase().includes(q)) return false;
    const s = scoreOf(p.id);
    if (filter === 'checked') return p.checked_in;
    if (filter === 'unchecked') return !p.checked_in;
    if (filter === 'unscored') return !s;
    if (filter === 'submitted') return Boolean(s && s.status === 'submitted');
    return true;
  }), [participants, query, filter, data]);

  if (state.loading && !data) {
    return <OmPageSkeleton isEn={isEn} />;
  }

  if (state.error) {
    const forbidden = state.error.status === 403;
    return (
      <div className="page om-page">
        <div className="page-title-row"><div><h1>{L(isEn, '开放麦评委台', 'Open Mic Judge Console')}</h1><p>{L(isEn, '查看学生资料与签到状态，在线完成评分', 'Review students and check-in status, then score online')}</p></div></div>
        <div className="card om-state-card">
          <span className="om-state-icon warn">{forbidden ? <LockKeyhole size={26} /> : <CircleAlert size={26} />}</span>
          <h3>{forbidden ? L(isEn, '没有评委权限', 'No judge access') : L(isEn, '加载失败', 'Failed to load')}</h3>
          <p>{forbidden ? L(isEn, '当前账号不在开放麦评委名单中，请联系管理员在「开放麦管理 → 评委」中添加。', 'This account is not on the Open Mic judge list. Ask an admin to add you under Open Mic Admin → Judges.') : state.error.message}</p>
          <button className="button button-secondary" onClick={() => load(eventId)}><RefreshCw size={15} />{L(isEn, '重试', 'Retry')}</button>
        </div>
      </div>
    );
  }

  const event = data?.event || null;
  const stats = data?.stats || { total: 0, checkedIn: 0, myScored: 0, mySubmitted: 0, myDraft: 0 };
  const checkRate = stats.total ? Math.round((stats.checkedIn / stats.total) * 100) : 0;
  const tabs = [
    ['all', L(isEn, '全部', 'All'), participants.length],
    ['checked', L(isEn, '已签到', 'Checked in'), participants.filter(p => p.checked_in).length],
    ['unchecked', L(isEn, '未签到', 'Not yet'), participants.filter(p => !p.checked_in).length],
    ['unscored', L(isEn, '未评分', 'Unscored'), participants.filter(p => !scoreOf(p.id)).length],
    ['submitted', L(isEn, '已提交', 'Submitted'), participants.filter(p => scoreOf(p.id)?.status === 'submitted').length],
  ];

  const selectedAllScores = (data?.allScores || []).filter(s => s.participant_id === selectedId);
  const avgOf = list => {
    const sub = list.filter(s => s.status === 'submitted');
    if (!sub.length) return null;
    return Math.round((sub.reduce((sum, s) => sum + (Number(s.total) || 0), 0) / sub.length) * 10) / 10;
  };

  return (
    <div className="page om-page">
      <div className="page-title-row">
        <div>
          <h1>{L(isEn, '开放麦评委台', 'Open Mic Judge Console')}</h1>
          <p>
            {event
              ? `${event.title}${eventWhen(event, isEn) ? ` · ${eventWhen(event, isEn)}` : ''}`
              : L(isEn, '查看学生资料与签到状态，在线完成评分', 'Review students and check-in status, then score online')}
          </p>
        </div>
        <div className="page-actions om-page-actions">
          {data?.events?.length > 1 && (
            <label className="om-select-wrap">
              <CalendarDays size={15} />
              <select value={event?.id || ''} onChange={e => changeEvent(e.target.value)}>
                {data.events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
              </select>
              <ChevronDown size={14} />
            </label>
          )}
          <button className="button button-secondary" onClick={() => load(eventId, { silent: true })}><RefreshCw size={15} />{L(isEn, '刷新', 'Refresh')}</button>
          <button className="button button-secondary" onClick={() => window.open('/openmic/checkin', '_blank', 'noopener')}><QrCode size={15} />{L(isEn, '签到页', 'Check-in page')}</button>
        </div>
      </div>

      {!event ? (
        <RoleEmptyGuide
          guideKey="judge"
          isEn={isEn}
          extraAction={<button type="button" className="button button-secondary" onClick={() => load(eventId, { silent: true })}><RefreshCw size={15} aria-hidden="true" />{L(isEn, '刷新看看', 'Refresh')}</button>}
        />
      ) : (
        <>
          {event.status === 'draft' && <div className="om-banner amber"><Info size={17} /><span>{L(isEn, '活动处于筹备中：名单可预览，签到与评分将在活动开始后开放。', 'Event is in draft: roster is preview-only; check-in and scoring open once the event starts.')}</span></div>}
          {event.status === 'closed' && <div className="om-banner gray"><Info size={17} /><span>{L(isEn, '活动已结束：签到已关闭，评分仍可查阅与补录。', 'Event closed: check-in is closed; scores remain available for review and late entry.')}</span></div>}
          {event.status === 'open' && !event.checkin_open && <div className="om-banner gray"><Info size={17} /><span>{L(isEn, '本场签到通道已关闭，评委端仍可查看已签到记录并继续评分。', 'Check-in is closed for this event; existing check-ins remain visible and scoring continues.')}</span></div>}
          {data?.isAdmin && !data?.judge && (
            <div className="om-banner blue"><ShieldCheck size={17} /><span>{L(isEn, '管理员只读视角：当前账号未列入评委名单，可查看全部评分汇总；如需打分，请在「开放麦管理 → 评委」中将当前账号加入评委名单。', 'Admin read-only view: this account is not on the judge list. Add yourself under Open Mic Admin → Judges to score.')}</span></div>
          )}

          <div className="metrics-grid om-metrics">
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '入选学生', 'Selected students')}</span><Users size={15} /></div><div className="metric-value">{stats.total}<small>{L(isEn, ' 人', '')}</small></div><div className="metric-note">{L(isEn, '本场开放麦名单', 'On this event roster')}</div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '已签到', 'Checked in')}</span><UserCheck size={15} /></div><div className="metric-value">{stats.checkedIn}<small> / {stats.total}</small></div><div className="metric-note"><div className="progress-track om-mini-progress"><i style={{ width: `${checkRate}%` }} /></div><span>{checkRate}% {L(isEn, '已到场', 'arrived')}</span></div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '我已评分', 'My scored')}</span><ClipboardCheck size={15} /></div><div className="metric-value">{stats.myScored}<small> / {stats.total}</small></div><div className="metric-note">{L(isEn, `已提交 ${stats.mySubmitted} · 草稿 ${stats.myDraft}`, `${stats.mySubmitted} submitted · ${stats.myDraft} draft`)}</div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '待评分', 'To score')}</span><Clock3 size={15} /></div><div className="metric-value">{Math.max(0, stats.total - stats.myScored)}<small>{L(isEn, ' 人', '')}</small></div><div className="metric-note">{data?.judge ? L(isEn, `评委：${data.judge.name}`, `Judge: ${data.judge.name}`) : L(isEn, '仅查看汇总', 'Overview only')}</div></div>
          </div>

          <div className="om-judge-grid">
            <section className="card om-roster-panel">
              <div className="om-panel-head">
                <div><h2>{L(isEn, '学生名单', 'Student roster')}</h2><p>{L(isEn, '签到状态每 10 秒自动同步', 'Check-in status syncs every 10s')}</p></div>
              </div>
              <div className="om-panel-tools">
                <label className="om-search compact"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={L(isEn, '搜索姓名 / 学校 / 主题', 'Search name, school, topic')} />{query && <button onClick={() => setQuery('')}><X size={15} /></button>}</label>
                <div className="filter-tabs om-filter-tabs">
                  {tabs.map(([key, label, count]) => <button key={key} className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>{label}<span>{count}</span></button>)}
                </div>
              </div>
              <div className="om-roster-list">
                {filtered.length === 0 ? (
                  participants.length === 0 ? (
                    <RoleEmptyGuide
                      guideKey="judgeRoster"
                      isEn={isEn}
                      variant="compact"
                      extraAction={<button type="button" className="button button-secondary" onClick={() => load(eventId, { silent: true })}><RefreshCw size={15} aria-hidden="true" />{L(isEn, '刷新', 'Refresh')}</button>}
                    />
                  ) : (
                    <div className="om-empty-line">{L(isEn, '没有符合筛选条件的学生，试试其他关键词或筛选条件。', 'No students match the filter. Try another keyword or filter.')}</div>
                  )
                ) : filtered.map(p => {
                  const s = scoreOf(p.id);
                  return (
                    <button key={p.id} className={`om-roster-row ${selectedId === p.id ? 'active' : ''}`} onClick={() => selectParticipant(p.id)}>
                      <span className="om-order-no">{p.order_no ? pad2(p.order_no) : '·'}</span>
                      <span className="om-roster-main">
                        <span className="om-roster-name">{p.name}{p.english && <small>{p.english}</small>}</span>
                        <span className="om-roster-sub">{[p.batch, p.grade].filter(Boolean).join(' · ') || p.school || L(isEn, '未填写学校', 'School not set')}</span>
                        {p.topic && <span className="om-roster-topic">{p.topic}</span>}
                      </span>
                      <span className="om-roster-side">
                        <span className={`om-pill ${p.checked_in ? 'green' : 'gray'}`}><i />{p.checked_in ? L(isEn, '已签到', 'Checked in') : L(isEn, '未签到', 'Not yet')}</span>
                        {s ? (
                          <span className={`om-score-pill ${s.status === 'submitted' ? 'solid' : 'draft'}`}>
                            {s.status === 'submitted' ? `${s.total} ${L(isEn, '分', 'pts')}` : L(isEn, `草稿 ${s.total}`, `Draft ${s.total}`)}
                          </span>
                        ) : (
                          <span className="om-score-pill empty">{L(isEn, '未评分', 'Unscored')}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="om-detail-col" ref={detailRef}>
              {!selected ? (
                <div className="card om-state-card om-detail-empty">
                  <span className="om-state-icon"><UserRound size={26} /></span>
                  <h3>{L(isEn, '选择一位学生开始评审', 'Select a student to review')}</h3>
                  <p>{L(isEn, '左侧名单展示每位学生的签到状态；点击后查看背景资料并在线打分。', 'Pick a student from the roster to view their background and submit a score.')}</p>
                  <ul className="om-judge-hints">
                    <li>{L(isEn, '先看签到状态，确认学生已到场', 'Check the check-in status first')}</li>
                    <li>{L(isEn, '通读主题与背景资料再打分', 'Read the topic and background before scoring')}</li>
                    <li>{L(isEn, '可先保存草稿，确认后提交', 'Save a draft first, submit when ready')}</li>
                  </ul>
                </div>
              ) : (
                <>
                  <article className="card om-student-card">
                    <div className="om-student-top">
                      <div className="om-student-id">
                        <span className="om-student-no">{selected.order_no ? pad2(selected.order_no) : '·'}</span>
                        <div>
                          <h2>{selected.name}{selected.english && <small>{selected.english}</small>}</h2>
                          <p>{[selected.batch, selected.grade, selected.school && selected.school.length <= 36 ? selected.school : ''].filter(Boolean).join(' · ') || L(isEn, '学校信息待补充', 'School not set')}</p>
                        </div>
                      </div>
                      <span className={`om-pill large ${selected.checked_in ? 'green' : 'gray'}`}>
                        <i />{selected.checked_in ? `${L(isEn, '已签到', 'Checked in')}${selected.checked_at ? ` · ${fmtTime(selected.checked_at, isEn)}` : ''}` : L(isEn, '未签到', 'Not checked in')}
                      </span>
                    </div>
                    {selected.topic && (
                      <div className="om-student-topic"><Mic size={16} /><div><span>{L(isEn, '演讲主题', 'Talk topic')}</span><strong>{selected.topic}</strong></div></div>
                    )}
                    <div className="om-student-bg">
                      <div className="om-section-label"><BookOpen size={15} />{L(isEn, '背景资料', 'Background')}</div>
                      {selected.background ? <p>{selected.background}</p> : <p className="om-muted">{L(isEn, '暂无背景资料', 'No background provided')}</p>}
                    </div>
                  </article>

                  {canScore && rubric ? (
                    <article className="card om-score-card">
                      <div className="om-score-head">
                        <div>
                          <h2>{L(isEn, rubric.title, rubric.titleEn)}</h2>
                          <p>{L(isEn, `评分标准 ${rubric.version} · 满分 ${rubric.totalMax} 分 · 共 ${rubric.dimensions.length} 个维度`, `Rubric ${rubric.version} · max ${rubric.totalMax} · ${rubric.dimensions.length} dimensions`)}</p>
                        </div>
                        <div className="om-live-total">
                          <span>{L(isEn, '当前总分', 'Live total')}</span>
                          <strong>{liveTotal}<small> / {rubric.totalMax}</small></strong>
                        </div>
                      </div>
                      <div className="om-dims">
                        {rubric.dimensions.map(dim => {
                          const raw = form.scores[dim.key];
                          const has = raw !== undefined && raw !== null && raw !== '';
                          const invalid = has && (Number(raw) < dim.min || Number(raw) > dim.max);
                          return (
                            <div className={`om-dim ${has ? 'has-value' : ''} ${invalid ? 'invalid' : ''}`} key={dim.key}>
                              <div className="om-dim-head">
                                <div>
                                  <strong>{L(isEn, dim.name, dim.nameEn)}<small>{L(isEn, dim.nameEn, dim.name)}</small></strong>
                                  {L(isEn, dim.desc, dim.descEn) && <p>{L(isEn, dim.desc, dim.descEn)}</p>}
                                </div>
                                <span className="om-dim-range">{dim.min}–{dim.max} {L(isEn, '分', 'pts')}</span>
                              </div>
                              <div className="om-dim-control">
                                <input
                                  type="range" min={dim.min} max={dim.max} step="0.5"
                                  value={has ? Math.min(dim.max, Math.max(dim.min, Number(raw))) : dim.min}
                                  onChange={e => setDim(dim.key, e.target.value)}
                                  aria-label={dim.name}
                                />
                                <div className="om-dim-number">
                                  <input
                                    type="number" inputMode="decimal" min={dim.min} max={dim.max} step="0.5"
                                    placeholder="—" value={raw ?? ''}
                                    onChange={e => setDim(dim.key, e.target.value)}
                                  />
                                  <span>/ {dim.max}</span>
                                </div>
                              </div>
                              {invalid && <small className="om-dim-error">{L(isEn, `请输入 ${dim.min}–${dim.max} 之间的分值`, `Enter a value between ${dim.min} and ${dim.max}`)}</small>}
                            </div>
                          );
                        })}
                      </div>
                      <div className="om-note-block">
                        <label className="om-section-label" htmlFor={`om-note-${selected.id}`}><Pencil size={15} />{L(isEn, '评委备注', 'Judge notes')}</label>
                        <textarea
                          id={`om-note-${selected.id}`} rows={4} maxLength={2000}
                          value={form.note}
                          onChange={e => { setForm(f => ({ ...f, note: e.target.value })); setDirty(true); }}
                          placeholder={L(isEn, rubric.notePrompt, rubric.notePromptEn)}
                        />
                        <div className="om-note-foot"><span>{form.note.length} / 2000</span>{dirty && <em>{L(isEn, '有未保存的修改', 'Unsaved changes')}</em>}</div>
                      </div>
                      <div className="om-score-footer">
                        <div className="om-score-status">
                          {myScore ? (
                            myScore.status === 'submitted'
                              ? <span className="om-pill green"><i />{L(isEn, `已提交 · 总分 ${myScore.total} · ${fmtDateTime(myScore.updated_at, isEn)}`, `Submitted · ${myScore.total} · ${fmtDateTime(myScore.updated_at, isEn)}`)}</span>
                              : <span className="om-pill amber"><i />{L(isEn, `草稿 · 当前 ${myScore.total} 分 · ${fmtDateTime(myScore.updated_at, isEn)}`, `Draft · ${myScore.total} · ${fmtDateTime(myScore.updated_at, isEn)}`)}</span>
                          ) : <span className="om-pill gray"><i />{L(isEn, '尚未评分', 'Not scored yet')}</span>}
                          <small>{L(isEn, `已填 ${filledCount} / ${rubric.dimensions.length} 个维度`, `${filledCount} / ${rubric.dimensions.length} dimensions filled`)}</small>
                        </div>
                        <div className="om-score-actions">
                          <button className="button button-secondary" disabled={saving || !dirty} onClick={() => saveScore(false)}><Save size={15} />{L(isEn, '保存草稿', 'Save draft')}</button>
                          <button className="button button-primary" disabled={saving} onClick={() => saveScore(true)}><Send size={15} />{saving ? L(isEn, '保存中…', 'Saving…') : (myScore?.status === 'submitted' ? L(isEn, '更新已提交评分', 'Update submitted score') : L(isEn, '提交评分', 'Submit score'))}</button>
                        </div>
                      </div>
                    </article>
                  ) : (
                    <article className="card om-score-card">
                      <div className="om-score-head">
                        <div>
                          <h2>{L(isEn, rubric?.title || '评分汇总', rubric?.titleEn || 'Score summary')}</h2>
                          <p>{L(isEn, '只读视角 · 展示各评委已保存的评分与备注', 'Read-only view · saved scores and notes from all judges')}</p>
                        </div>
                        {avgOf(selectedAllScores) !== null && (
                          <div className="om-live-total"><span>{L(isEn, '平均分', 'Average')}</span><strong>{avgOf(selectedAllScores)}<small> / {rubric?.totalMax || 100}</small></strong></div>
                        )}
                      </div>
                      {selectedAllScores.length === 0 ? (
                        <div className="om-empty-line">{L(isEn, '评委尚未保存该学生的评分。', 'No judge has saved a score for this student yet.')}</div>
                      ) : (
                        <div className="om-all-scores">
                          {selectedAllScores.map(s => (
                            <div className="om-judge-score" key={s.id}>
                              <div className="om-judge-score-head">
                                <strong>{s.judge_name || L(isEn, '评委', 'Judge')}</strong>
                                <span className={`om-pill ${s.status === 'submitted' ? 'green' : 'amber'}`}><i />{s.status === 'submitted' ? L(isEn, '已提交', 'Submitted') : L(isEn, '草稿', 'Draft')}</span>
                                <b>{s.total}<small> / {rubric?.totalMax || 100}</small></b>
                              </div>
                              <div className="om-chip-row">
                                {(rubric?.dimensions || []).map(dim => (
                                  s.scores?.[dim.key] !== undefined
                                    ? <span className="om-chip" key={dim.key}>{L(isEn, dim.name, dim.nameEn)} <b>{s.scores[dim.key]}</b></span>
                                    : null
                                ))}
                              </div>
                              {s.note && <p className="om-judge-note">{s.note}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================
 * 3. 管理后台
 * ============================================================ */

const EMPTY_EVENT = { id: '', title: '', year: new Date().getFullYear() + 1, event_date: '', start_time: '19:00', venue: '', status: 'draft', checkin_open: true, description: '' };
const EMPTY_PARTICIPANT = { id: '', name: '', english: '', school: '', grade: '', batch: '', phone: '', topic: '', background: '', order_no: '' };
const EMPTY_JUDGE = { id: '', name: '', email: '', feishu_open_id: '', member_id: '', title: '', active: true };

export function OpenMicAdminPage({ isEn = false, notify = () => {}, session }) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [eventId, setEventId] = useState('');
  const [tab, setTab] = useState('roster');
  const [query, setQuery] = useState('');
  const [rosterFilter, setRosterFilter] = useState('all');
  const [modal, setModal] = useState(null); // { type, ... }
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rubricDraft, setRubricDraft] = useState(null);
  const [rubricDirty, setRubricDirty] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [importText, setImportText] = useState('');
  const [importErrors, setImportErrors] = useState([]);
  const [resultId, setResultId] = useState('');
  const [sortByAvg, setSortByAvg] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState(null);

  const load = useCallback(async (ev = '', { silent = false } = {}) => {
    if (!silent) setState(s => ({ ...s, loading: true, error: null }));
    const res = await api(`${OM_API}/admin${ev ? `?event=${encodeURIComponent(ev)}` : ''}`);
    if (!res.ok) { setState({ loading: false, error: res, data: null }); return; }
    setState({ loading: false, error: null, data: res });
  }, []);

  useEffect(() => { load(eventId); }, [eventId, load]);

  useEffect(() => {
    if (tab !== 'roster') return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && !modal && !confirm) load(eventId, { silent: true });
    }, 12000);
    return () => clearInterval(timer);
  }, [tab, eventId, load, modal, confirm]);

  const data = state.data;
  const event = data?.event || null;
  const participants = data?.participants || [];
  const judges = data?.judges || [];
  const scores = data?.scores || [];

  // 进入评分标准标签时，从服务端最新标准载入编辑草稿
  useEffect(() => {
    if (tab === 'rubric' && data?.rubric && !rubricDirty) {
      setRubricDraft(JSON.parse(JSON.stringify(data.rubric)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, data?.rubric]);

  const switchTab = next => {
    if (tab === 'rubric' && rubricDirty && !window.confirm(L(isEn, '评分标准有未保存的修改，确定离开吗？', 'Rubric changes are not saved. Leave anyway?'))) return;
    if (next === 'rubric') { setRubricDraft(data?.rubric ? JSON.parse(JSON.stringify(data.rubric)) : null); setRubricDirty(false); setJsonOpen(false); setJsonError(''); }
    setTab(next);
  };

  const refresh = async (ev = eventId) => { await load(ev, { silent: true }); };

  // ── 活动 ──
  const saveEvent = async (eventForm, { skipConfirm = false } = {}) => {
    // 从非「进行中」切到「进行中」前二次确认，说明开放后的对外影响。
    if (!skipConfirm && eventForm.status === 'open' && event?.status !== 'open') {
      setModal(null);
      setPublishConfirm(eventForm);
      return;
    }
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'saveEvent', event: eventForm }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '保存失败', 'Save failed')); return; }
    setModal(null);
    setPublishConfirm(null);
    notify(L(isEn, eventForm.id ? '活动信息已更新' : '活动已创建', eventForm.id ? 'Event updated' : 'Event created'));
    const nextId = res.id || eventId;
    setEventId(nextId);
    await load(nextId);
  };

  const deleteEvent = async () => {
    if (!confirm) return;
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'deleteEvent', id: confirm.id }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '删除失败', 'Delete failed')); return; }
    setConfirm(null);
    notify(L(isEn, '活动及其名单、签到与评分已删除', 'Event and all related data deleted'));
    setEventId('');
    setResultId('');
    await load('');
  };

  // ── 学生名单 ──
  const saveParticipant = async form => {
    if (!event) return;
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'saveParticipant', participant: { ...form, event_id: event.id, order_no: form.order_no === '' ? 0 : Number(form.order_no) } }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '保存失败', 'Save failed')); return; }
    setModal(null);
    notify(form.id ? L(isEn, '学生信息已更新', 'Student updated') : L(isEn, '学生已添加', 'Student added'));
    await refresh();
  };

  const deleteParticipant = async () => {
    if (!confirm) return;
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'deleteParticipant', id: confirm.id }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '删除失败', 'Delete failed')); return; }
    setConfirm(null);
    notify(L(isEn, '学生及其签到、评分记录已删除', 'Student, check-in and scores removed'));
    await refresh();
  };

  const importParticipants = async () => {
    if (!event || !importText.trim()) { notify(L(isEn, '请先粘贴名单内容', 'Paste the roster first')); return; }
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'importParticipants', event_id: event.id, text: importText }) });
    setBusy(false);
    if (!res.ok) { setImportErrors(res.errors || []); notify(res.message || L(isEn, '导入失败', 'Import failed')); return; }
    setImportErrors(res.errors || []);
    notify(L(isEn, `已导入 ${res.imported} 位学生${res.errors?.length ? `，${res.errors.length} 行需检查` : ''}`, `Imported ${res.imported} students${res.errors?.length ? `, ${res.errors.length} lines need review` : ''}`));
    if (res.imported > 0) { setImportText(''); if (!res.errors?.length) setModal(null); }
    await refresh();
  };

  // ── 评委 ──
  const saveJudge = async form => {
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'saveJudge', judge: form }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '保存失败', 'Save failed')); return; }
    setModal(null);
    notify(form.id ? L(isEn, '评委信息已更新', 'Judge updated') : L(isEn, '评委已添加', 'Judge added'));
    await refresh();
  };

  const toggleJudge = async judge => {
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'saveJudge', judge: { ...judge, active: !judge.active } }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '操作失败', 'Failed')); return; }
    notify(judge.active ? L(isEn, `已停用评委 ${judge.name}`, `${judge.name} deactivated`) : L(isEn, `已启用评委 ${judge.name}`, `${judge.name} activated`));
    await refresh();
  };

  const deleteJudge = async () => {
    if (!confirm) return;
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'deleteJudge', id: confirm.id }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '删除失败', 'Delete failed')); return; }
    setConfirm(null);
    notify(L(isEn, '评委已移出名单（历史评分保留）', 'Judge removed (past scores kept)'));
    await refresh();
  };

  // ── 现场代签 / 撤销签到（管理员） ──
  const manualCheckin = async (participant, note) => {
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'manualCheckin', participantId: participant.id, note }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '代签失败', 'Manual check-in failed')); return; }
    setModal(null);
    notify(res.already
      ? L(isEn, `${participant.name} 此前已签到，已补充代签信息`, `${participant.name} was already checked in; staff info updated`)
      : L(isEn, `已为 ${participant.name} 完成现场代签`, `${participant.name} checked in by staff`));
    await refresh();
  };

  const undoCheckin = async () => {
    if (!confirm) return;
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'undoCheckin', participantId: confirm.id }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '撤销失败', 'Undo failed')); return; }
    setConfirm(null);
    notify(L(isEn, `已撤销 ${confirm.name} 的签到记录`, `Check-in undone for ${confirm.name}`));
    await refresh();
  };

  // ── 评分标准 ──
  const patchRubric = patch => { setRubricDraft(d => ({ ...(d || {}), ...patch })); setRubricDirty(true); };
  const patchDim = (index, patch) => {
    setRubricDraft(d => ({ ...d, dimensions: d.dimensions.map((x, i) => (i === index ? { ...x, ...patch } : x)) }));
    setRubricDirty(true);
  };
  const addDim = () => {
    setRubricDraft(d => {
      const used = new Set((d?.dimensions || []).map(x => x.key));
      let n = (d?.dimensions?.length || 0) + 1;
      while (used.has(`dim${n}`)) n += 1;
      return {
        ...d,
        dimensions: [...(d?.dimensions || []), { key: `dim${n}`, name: '', nameEn: '', desc: '', descEn: '', min: 0, max: 10 }],
      };
    });
    setRubricDirty(true);
  };
  const removeDim = index => {
    setRubricDraft(d => ({ ...d, dimensions: d.dimensions.filter((_, i) => i !== index) }));
    setRubricDirty(true);
  };
  const rubricTotal = (rubricDraft?.dimensions || []).reduce((sum, d) => sum + (Number(d.max) || 0), 0);

  const saveRubric = async () => {
    if (!rubricDraft) return;
    const payload = {
      ...rubricDraft,
      version: String(rubricDraft.version || '').trim(),
      dimensions: (rubricDraft.dimensions || []).map(d => ({
        ...d, min: Number(d.min) || 0, max: Number(d.max) || 0,
      })),
    };
    setBusy(true);
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'saveRubric', rubric: payload }) });
    setBusy(false);
    if (!res.ok) { notify(res.message || L(isEn, '保存失败', 'Save failed')); return; }
    setRubricDraft(JSON.parse(JSON.stringify(res.rubric)));
    setRubricDirty(false);
    notify(L(isEn, `评分标准已保存 · ${res.rubric.version}（满分 ${res.rubric.totalMax}）`, `Rubric saved · ${res.rubric.version} (max ${res.rubric.totalMax})`));
    await refresh();
  };

  const loadDefaultRubric = async () => {
    const res = await api(`${OM_API}/admin`, { method: 'POST', body: JSON.stringify({ action: 'defaultRubric' }) });
    if (!res.ok || !res.rubric) { notify(res.message || L(isEn, '加载默认标准失败', 'Failed to load default rubric')); return; }
    const next = JSON.parse(JSON.stringify(res.rubric));
    setRubricDraft(d => ({ ...next, version: d?.version || next.version }));
    setRubricDirty(true);
    setJsonOpen(false); setJsonError('');
    notify(L(isEn, '已载入默认评分标准，点击「保存评分标准」后生效', 'Default rubric loaded. Click Save rubric to apply.'));
  };

  const applyRubricJson = () => {
    setJsonError('');
    let parsed;
    try { parsed = JSON.parse(jsonText); } catch { setJsonError(L(isEn, 'JSON 解析失败，请检查括号与引号', 'Invalid JSON. Check brackets and quotes.')); return; }
    const rawDims = Array.isArray(parsed?.dimensions) ? parsed.dimensions : (Array.isArray(parsed) ? parsed : null);
    if (!rawDims || !rawDims.length) { setJsonError(L(isEn, 'JSON 中缺少 dimensions 数组', 'JSON must include a dimensions array')); return; }
    const dims = rawDims.map((d, i) => ({
      key: /^[a-z][a-z0-9_]{0,23}$/.test(String(d?.key || '')) ? d.key : `dim${i + 1}`,
      name: String(d?.name || d?.label || '').trim(),
      nameEn: String(d?.nameEn || d?.name || d?.label || '').trim(),
      desc: String(d?.desc || d?.description || '').trim(),
      descEn: String(d?.descEn || d?.desc || d?.description || '').trim(),
      min: Number(d?.min ?? 0),
      max: Number(d?.max ?? d?.maxScore ?? 0),
    }));
    const next = {
      version: String(parsed?.version || rubricDraft?.version || '').trim(),
      title: String(parsed?.title || rubricDraft?.title || '').trim(),
      titleEn: String(parsed?.titleEn || rubricDraft?.titleEn || '').trim(),
      notePrompt: String(parsed?.notePrompt || rubricDraft?.notePrompt || '').trim(),
      notePromptEn: String(parsed?.notePromptEn || rubricDraft?.notePromptEn || '').trim(),
      dimensions: dims,
    };
    setRubricDraft(next);
    setRubricDirty(true);
    setJsonOpen(false);
    notify(L(isEn, '已从 JSON 填入表单，请核对后点击「保存评分标准」', 'JSON loaded into the editor. Review and click Save rubric.'));
  };

  // ── 汇总 ──
  const activeJudges = judges.filter(j => j.active !== false);
  const scoreJudgeIds = new Set(scores.map(s => s.judge_id));
  const resultJudges = judges.filter(j => j.active !== false || scoreJudgeIds.has(j.id));
  const scoreFor = (participantId, judgeId) => scores.find(s => s.participant_id === participantId && s.judge_id === judgeId) || null;
  const avgFor = participantId => {
    const list = resultJudges.map(j => scoreFor(participantId, j.id)).filter(s => s && s.status === 'submitted');
    if (!list.length) return null;
    return Math.round((list.reduce((sum, s) => sum + (Number(s.total) || 0), 0) / list.length) * 10) / 10;
  };
  const avgRank = useMemo(() => {
    const arr = participants.map(p => ({ id: p.id, avg: avgFor(p.id) })).filter(x => x.avg !== null).sort((a, b) => b.avg - a.avg);
    const map = new Map();
    arr.forEach((x, i) => map.set(x.id, i + 1));
    return map;
  }, [participants, scores, resultJudges.length]);

  const sortedParticipants = useMemo(() => {
    const base = [...participants];
    if (sortByAvg) {
      return base.sort((a, b) => {
        const av = avgFor(a.id); const bv = avgFor(b.id);
        if (av === null && bv === null) return (a.order_no || 9999) - (b.order_no || 9999);
        if (av === null) return 1; if (bv === null) return -1;
        return bv - av;
      });
    }
    return base.sort((a, b) => (a.order_no || 9999) - (b.order_no || 9999) || a.name.localeCompare(b.name, 'zh'));
  }, [participants, sortByAvg, scores, resultJudges.length]);

  const filteredParticipants = participants.filter(p => {
    const q = query.trim().toLowerCase();
    if (q && !`${p.name}${p.english}${p.school}${p.grade}${p.batch}${p.topic}`.toLowerCase().includes(q)) return false;
    if (rosterFilter === 'checked') return p.checked_in;
    if (rosterFilter === 'unchecked') return !p.checked_in;
    return true;
  });

  const exportRoster = () => {
    const rows = [
      ['序号', '活动环节', '姓名', '英文名', '学校 / 身份背景', '组别', '演讲主题', '背景资料', '签到状态', '签到时间'],
      ...participants.map(p => [p.order_no || '', p.batch, p.name, p.english, p.school, p.grade, p.topic, p.background, p.checked_in ? '已签到' : '未签到', p.checked_at || '']),
    ];
    downloadCsv(`开放麦名单_${event?.title || 'event'}.csv`, rows);
    notify(L(isEn, '名单已导出为 CSV', 'Roster exported as CSV'));
  };

  const exportResults = () => {
    const rows = [
      ['序号', '活动环节', '姓名', '英文名', '学校 / 身份背景', '组别', '演讲主题', '签到状态', '签到时间',
        ...resultJudges.flatMap(j => [`${j.name} 总分`, `${j.name} 状态`, `${j.name} 备注`]),
        '平均分', '已提交评委数', '平均分排名'],
      ...sortedParticipants.map(p => {
        const submitted = resultJudges.map(j => scoreFor(p.id, j.id)).filter(s => s && s.status === 'submitted');
        return [
          p.order_no || '', p.batch, p.name, p.english, p.school, p.grade, p.topic,
          p.checked_in ? '已签到' : '未签到', p.checked_at || '',
          ...resultJudges.flatMap(j => {
            const s = scoreFor(p.id, j.id);
            return s ? [s.total, s.status === 'submitted' ? '已提交' : '草稿', s.note || ''] : ['', '未评分', ''];
          }),
          avgFor(p.id) ?? '', submitted.length, avgRank.get(p.id) ?? '',
        ];
      }),
    ];
    downloadCsv(`开放麦评分汇总_${event?.title || 'event'}.csv`, rows);
    notify(L(isEn, '评分汇总已导出为 CSV', 'Results exported as CSV'));
  };

  const openEventModal = () => {
    if (event) setModal({ type: 'event', data: { ...EMPTY_EVENT, ...event } });
    else setModal({ type: 'event', data: { ...EMPTY_EVENT } });
  };

  if (state.loading && !data) {
    return <OmPageSkeleton isEn={isEn} />;
  }
  if (state.error) {
    return (
      <div className="page om-page">
        <div className="page-title-row"><div><h1>{L(isEn, '开放麦管理', 'Open Mic Admin')}</h1><p>{L(isEn, '管理活动、学生名单、评委与评分标准', 'Manage events, students, judges and the scoring rubric')}</p></div></div>
        <div className="card om-state-card">
          <span className="om-state-icon warn"><LockKeyhole size={26} /></span>
          <h3>{state.error.status === 403 ? L(isEn, '仅管理员可访问', 'Admins only') : L(isEn, '加载失败', 'Failed to load')}</h3>
          <p>{state.error.message}</p>
          <button className="button button-secondary" onClick={() => load(eventId)}><RefreshCw size={15} />{L(isEn, '重试', 'Retry')}</button>
        </div>
      </div>
    );
  }

  const tabs = [
    ['roster', L(isEn, '名单与签到', 'Roster & check-in'), ListChecks],
    ['judges', L(isEn, '评委', 'Judges'), Users],
    ['rubric', L(isEn, '评分标准', 'Scoring rubric'), SlidersHorizontal],
    ['results', L(isEn, '评分汇总', 'Results'), Trophy],
  ];

  const stats = data?.stats || { total: 0, checkedIn: 0, judges: 0, submitted: 0 };
  const selectedResult = participants.find(p => p.id === resultId) || null;

  return (
    <div className="page om-page om-admin-page">
      <div className="page-title-row">
        <div>
          <h1>{L(isEn, '开放麦管理', 'Open Mic Admin')}</h1>
          <p>{event ? `${event.title}${eventWhen(event, isEn) ? ` · ${eventWhen(event, isEn)}` : ''}` : L(isEn, '管理活动、学生名单、评委与评分标准', 'Manage events, students, judges and the scoring rubric')}</p>
        </div>
        <div className="page-actions om-page-actions">
          {data?.events?.length > 0 && (
            <label className="om-select-wrap">
              <CalendarDays size={15} />
              <select value={event?.id || ''} onChange={e => { setEventId(e.target.value); setResultId(''); if (tab === 'rubric' && rubricDirty) { setRubricDirty(false); setRubricDraft(null); } }}>
                {data.events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}{ev.event_date ? ` · ${ev.event_date}` : ''}</option>)}
              </select>
              <ChevronDown size={14} />
            </label>
          )}
          <button className="button button-secondary" onClick={openEventModal}>{event ? <Settings2 size={15} /> : <Plus size={15} />}{event ? L(isEn, '活动设置', 'Event settings') : L(isEn, '新建活动', 'New event')}</button>
          {event && <button className="button button-secondary" onClick={() => setModal({ type: 'event', data: { ...EMPTY_EVENT, title: '', event_date: '', venue: '' } })}><Plus size={15} />{L(isEn, '新建活动', 'New event')}</button>}
          {event && <button className="button button-primary" onClick={() => setQrOpen(true)}><QrCode size={15} />{L(isEn, '签到二维码', 'Check-in QR')}</button>}
          {event && <button className="button button-secondary" onClick={() => window.open(`/openmic/checkin?event=${encodeURIComponent(event.id)}`, '_blank', 'noopener')}><ExternalLink size={15} />{L(isEn, '打开签到页', 'Open check-in page')}</button>}
        </div>
      </div>

      {!event ? (
        <RoleEmptyGuide
          guideKey="adminOpenMic"
          isEn={isEn}
          extraAction={<button className="button button-primary" onClick={() => setModal({ type: 'event', data: { ...EMPTY_EVENT } })}><Plus size={16} aria-hidden="true" />{L(isEn, '创建第一场活动', 'Create the first event')}</button>}
        />
      ) : (
        <>
          {event.status === 'draft' && <div className="om-banner amber"><Info size={17} /><span>{L(isEn, '活动处于筹备中：签到页暂不显示名单，评委端暂不能打分。将状态改为「进行中」后正式开放。', 'Event is in draft: check-in hides the roster and scoring is disabled. Switch status to Live to open.')}</span></div>}

          <div className="metrics-grid om-metrics">
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '入选学生', 'Students')}</span><Users size={15} /></div><div className="metric-value">{stats.total}<small>{L(isEn, ' 人', '')}</small></div><div className="metric-note">{L(isEn, `已签到 ${stats.checkedIn} 人`, `${stats.checkedIn} checked in`)}</div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '已签到', 'Checked in')}</span><UserCheck size={15} /></div><div className="metric-value">{stats.checkedIn}<small> / {stats.total}</small></div><div className="metric-note"><div className="progress-track om-mini-progress"><i style={{ width: `${stats.total ? Math.round(stats.checkedIn / stats.total * 100) : 0}%` }} /></div><span>{stats.total ? Math.round(stats.checkedIn / stats.total * 100) : 0}%</span></div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '启用评委', 'Active judges')}</span><ShieldCheck size={15} /></div><div className="metric-value">{stats.judges}<small>{L(isEn, ' 人', '')}</small></div><div className="metric-note">{judges.length > stats.judges ? L(isEn, `另有 ${judges.length - stats.judges} 位已停用`, `${judges.length - stats.judges} inactive`) : L(isEn, '可用飞书账号登录评委台', 'Sign in with Feishu to judge')}</div></div>
            <div className="metric-card"><div className="metric-top"><span>{L(isEn, '已提交评分', 'Submitted scores')}</span><ClipboardCheck size={15} /></div><div className="metric-value">{stats.submitted}<small>{L(isEn, ' 份', '')}</small></div><div className="metric-note">{L(isEn, `评分标准 ${data.rubric.version} · 满分 ${data.rubric.totalMax}`, `Rubric ${data.rubric.version} · max ${data.rubric.totalMax}`)}</div></div>
          </div>

          <div className="card om-admin-card">
            <div className="card-tabs om-admin-tabs">
              {tabs.map(([key, label, Icon]) => (
                <button key={key} className={tab === key ? 'active' : ''} onClick={() => switchTab(key)}><Icon size={15} />{label}
                  {key === 'roster' && <span>{participants.length}</span>}
                  {key === 'judges' && <span>{judges.length}</span>}
                  {key === 'results' && <span>{scores.length}</span>}
                </button>
              ))}
            </div>

            {/* ── 名单与签到 ── */}
            {tab === 'roster' && (
              <div className="om-tab-body">
                <div className="om-tab-toolbar">
                  <div className="om-tab-tools-left">
                    <label className="om-search compact"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={L(isEn, '搜索姓名 / 学校 / 主题', 'Search name, school, topic')} />{query && <button onClick={() => setQuery('')}><X size={15} /></button>}</label>
                    <div className="filter-tabs om-filter-tabs">
                      {[['all', L(isEn, '全部', 'All'), participants.length], ['checked', L(isEn, '已签到', 'Checked in'), participants.filter(p => p.checked_in).length], ['unchecked', L(isEn, '未签到', 'Not yet'), participants.filter(p => !p.checked_in).length]].map(([key, label, count]) => (
                        <button key={key} className={rosterFilter === key ? 'active' : ''} onClick={() => setRosterFilter(key)}>{label}<span>{count}</span></button>
                      ))}
                    </div>
                  </div>
                  <div className="om-tab-tools-right">
                    <button className="button button-secondary" onClick={exportRoster}><Download size={15} />{L(isEn, '导出名单', 'Export roster')}</button>
                    <button className="button button-secondary" onClick={() => { setImportText(''); setImportErrors([]); setModal({ type: 'import' }); }}><Upload size={15} />{L(isEn, '批量导入', 'Bulk import')}</button>
                    <button className="button button-primary" onClick={() => setModal({ type: 'participant', data: { ...EMPTY_PARTICIPANT, order_no: participants.reduce((m, p) => Math.max(m, Number(p.order_no) || 0), 0) + 1 } })}><Plus size={15} />{L(isEn, '添加学生', 'Add student')}</button>
                  </div>
                </div>
                {filteredParticipants.length === 0 ? (
                  <div className="om-empty-block">
                    <span className="om-state-icon"><Users size={24} /></span>
                    <h3>{participants.length === 0 ? L(isEn, '还没有学生名单', 'No students yet') : L(isEn, '没有符合条件的学生', 'No students match')}</h3>
                    <p>{participants.length === 0 ? L(isEn, '可逐个添加，或从表格粘贴批量导入几十位入选学生。', 'Add one by one, or paste dozens of selected students to bulk import.') : L(isEn, '试试调整搜索或筛选条件。', 'Try adjusting search or filters.')}</p>
                    {participants.length === 0 && <button className="button button-primary" onClick={() => { setImportText(''); setImportErrors([]); setModal({ type: 'import' }); }}><Upload size={15} />{L(isEn, '批量导入名单', 'Bulk import')}</button>}
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table om-table">
                      <thead><tr>
                        <th style={{ width: 56 }}>{L(isEn, '序号', 'No.')}</th>
                        <th>{L(isEn, '学生', 'Student')}</th>
                        <th>{L(isEn, '演讲主题', 'Topic')}</th>
                        <th>{L(isEn, '背景资料', 'Background')}</th>
                        <th>{L(isEn, '签到状态', 'Check-in')}</th>
                        <th style={{ width: 112 }}>{L(isEn, '操作', 'Actions')}</th>
                      </tr></thead>
                      <tbody>
                        {filteredParticipants.map(p => (
                          <tr key={p.id}>
                            <td><span className="om-order-no">{p.order_no ? pad2(p.order_no) : '·'}</span></td>
                            <td>
                              <strong>{p.name}</strong>{p.english && <small>{p.english}</small>}
                              <small>{[p.batch, p.grade].filter(Boolean).join(' · ') || '—'}</small>
                              {p.school && <small title={p.school}>{p.school}</small>}
                              {!p.phone && <small className="om-warn-text">{L(isEn, '未登记联系电话（无法自助签到）', 'No phone (self check-in blocked)')}</small>}
                            </td>
                            <td className="om-cell-topic">{p.topic || <span className="om-muted">—</span>}</td>
                            <td className="om-cell-bg"><span title={p.background}>{p.background || '—'}</span></td>
                            <td>
                              <div className="om-checkin-cell">
                                {p.checked_in
                                  ? <span className="om-pill green"><i />{L(isEn, '已签到', 'Checked in')}</span>
                                  : <span className="om-pill gray"><i />{L(isEn, '未签到', 'Not yet')}</span>}
                                {p.checked_at && <small className="om-cell-time">{fmtDateTime(p.checked_at, isEn)}</small>}
                                {p.checked_in && p.checkin_channel === 'staff' && (
                                  <small className="om-cell-time">{L(isEn, `现场代签${p.checkin_operator ? ` · ${p.checkin_operator}` : ''}`, `Manual check-in${p.checkin_operator ? ` · ${p.checkin_operator}` : ''}`)}{p.checkin_note ? ` · ${p.checkin_note}` : ''}</small>
                                )}
                                <div className="om-checkin-actions">
                                  {p.checked_in
                                    ? <button type="button" className="om-link-btn danger" onClick={() => setConfirm({ kind: 'undoCheckin', id: p.id, name: p.name })}>{L(isEn, '撤销签到', 'Undo check-in')}</button>
                                    : <button type="button" className="om-link-btn" onClick={() => setModal({ type: 'manualCheckin', data: p })}>{L(isEn, '现场代签', 'Manual check-in')}</button>}
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className="row-actions om-row-actions">
                                <button onClick={() => setModal({ type: 'participant', data: { ...EMPTY_PARTICIPANT, ...p, order_no: p.order_no || '' } })}><Pencil size={14} />{L(isEn, '编辑', 'Edit')}</button>
                                <button className="danger" onClick={() => setConfirm({ kind: 'deleteParticipant', id: p.id, name: p.name })}><Trash2 size={14} />{L(isEn, '删除', 'Delete')}</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="om-tab-foot"><Info size={14} /><span>{L(isEn, '签到状态由参与者通过 `/openmic/checkin` 自助签到后实时回传；评委端每 10 秒同步一次。', 'Check-in status is synced from the public /openmic/checkin page in real time; the judge console polls every 10s.')}</span></div>
              </div>
            )}

            {/* ── 评委 ── */}
            {tab === 'judges' && (
              <div className="om-tab-body">
                <div className="om-tab-toolbar">
                  <div className="om-tab-tools-left"><div className="om-inline-note"><ShieldCheck size={15} /><span>{L(isEn, '评委使用飞书账号登录。系统按「飞书邮箱 / 关联团队成员 / 飞书 open_id」匹配名单，启用后方可进入评委台打分。', 'Judges sign in with Feishu. Access matches by Feishu email, linked member, or open_id; only active judges can score.')}</span></div></div>
                  <div className="om-tab-tools-right">
                    <button className="button button-primary" onClick={() => setModal({ type: 'judge', data: { ...EMPTY_JUDGE } })}><Plus size={15} />{L(isEn, '添加评委', 'Add judge')}</button>
                  </div>
                </div>
                {judges.length === 0 ? (
                  <div className="om-empty-block">
                    <span className="om-state-icon"><ShieldCheck size={24} /></span>
                    <h3>{L(isEn, '还没有评委', 'No judges yet')}</h3>
                    <p>{L(isEn, '添加评委的飞书邮箱，或直接关联一位在编团队成员。', 'Add a judge by Feishu email, or link an active team member.')}</p>
                    <button className="button button-primary" onClick={() => setModal({ type: 'judge', data: { ...EMPTY_JUDGE } })}><Plus size={15} />{L(isEn, '添加评委', 'Add judge')}</button>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table om-table">
                      <thead><tr>
                        <th>{L(isEn, '评委', 'Judge')}</th>
                        <th>{L(isEn, '飞书邮箱', 'Feishu email')}</th>
                        <th>{L(isEn, '关联团队成员 / open_id', 'Linked member / open_id')}</th>
                        <th>{L(isEn, '评分记录', 'Scores')}</th>
                        <th>{L(isEn, '状态', 'Status')}</th>
                        <th style={{ width: 170 }}>{L(isEn, '操作', 'Actions')}</th>
                      </tr></thead>
                      <tbody>
                        {judges.map(j => {
                          const count = scores.filter(s => s.judge_id === j.id);
                          return (
                            <tr key={j.id}>
                              <td><strong>{j.name}</strong>{j.title && <small>{j.title}</small>}</td>
                              <td>{j.email || <span className="om-muted">—</span>}</td>
                              <td>{j.member_id ? <span className="om-chip">{j.member_id}</span> : <span className="om-muted">—</span>}{j.feishu_open_id && <small className="om-cell-time">{j.feishu_open_id}</small>}</td>
                              <td>{count.length ? L(isEn, `${count.filter(s => s.status === 'submitted').length} 份已提交`, `${count.filter(s => s.status === 'submitted').length} submitted`) : <span className="om-muted">{L(isEn, '暂无', 'None')}</span>}</td>
                              <td>{j.active ? <span className="om-pill green"><i />{L(isEn, '启用中', 'Active')}</span> : <span className="om-pill gray"><i />{L(isEn, '已停用', 'Inactive')}</span>}</td>
                              <td>
                                <div className="row-actions om-row-actions">
                                  <button onClick={() => setModal({ type: 'judge', data: { ...EMPTY_JUDGE, ...j } })}><Pencil size={14} />{L(isEn, '编辑', 'Edit')}</button>
                                  <button onClick={() => toggleJudge(j)}>{j.active ? L(isEn, '停用', 'Disable') : L(isEn, '启用', 'Enable')}</button>
                                  <button className="danger" onClick={() => setConfirm({ kind: 'deleteJudge', id: j.id, name: j.name })}><Trash2 size={14} />{L(isEn, '移除', 'Remove')}</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="om-tab-foot"><Info size={14} /><span>{L(isEn, '停用或移除评委后，其飞书登录仍可进入 Team Hub（如是在编成员），但评委台与评分接口会立即拒绝访问；历史评分保留。', 'Disabling or removing a judge revokes Open Mic scoring immediately; past scores are kept.')}</span></div>
              </div>
            )}

            {/* ── 评分标准 ── */}
            {tab === 'rubric' && rubricDraft && (
              <div className="om-tab-body">
                <div className="om-rubric-top">
                  <div className="form-grid om-rubric-meta">
                    <label className="field"><span className="field-label">{L(isEn, '标准名称', 'Rubric title')}</span><input value={rubricDraft.title || ''} onChange={e => patchRubric({ title: e.target.value })} placeholder={L(isEn, '如：开放麦五分钟演讲评分标准', 'e.g. Open Mic 5-Minute Talk Scoring Rubric')} /></label>
                    <label className="field"><span className="field-label">{L(isEn, '英文名称', 'English title')}</span><input value={rubricDraft.titleEn || ''} onChange={e => patchRubric({ titleEn: e.target.value })} /></label>
                    <label className="field"><span className="field-label">{L(isEn, '版本号', 'Version')}<small>{L(isEn, '留空保存时自动递增', 'Auto-increments when blank')}</small></span><input value={rubricDraft.version || ''} onChange={e => patchRubric({ version: e.target.value })} placeholder="v1" /></label>
                    <div className="field"><span className="field-label">{L(isEn, '总分汇总', 'Total')}</span><div className="om-total-box"><strong>{rubricTotal}</strong><span>{L(isEn, '分（各维度最高分之和，自动计算）', 'pts (sum of dimension max scores)')}</span></div></div>
                    <label className="field field-full"><span className="field-label">{L(isEn, '备注栏提示语', 'Notes prompt')}</span><input value={rubricDraft.notePrompt || ''} onChange={e => patchRubric({ notePrompt: e.target.value })} /></label>
                    <label className="field field-full"><span className="field-label">{L(isEn, '备注栏提示语（英文）', 'Notes prompt (English)')}</span><input value={rubricDraft.notePromptEn || ''} onChange={e => patchRubric({ notePromptEn: e.target.value })} /></label>
                  </div>
                  <div className="om-rubric-side">
                    <div className="om-rubric-info">
                      <strong>{L(isEn, '当前生效', 'Currently active')}</strong>
                      <p>{L(isEn, `版本 ${data.rubric.version} · 满分 ${data.rubric.totalMax} 分 · ${data.rubric.dimensions.length} 个维度`, `Version ${data.rubric.version} · max ${data.rubric.totalMax} · ${data.rubric.dimensions.length} dimensions`)}</p>
                      <small>{L(isEn, '修改并保存后立即用于评委端新评分；已保存的评分保留原总分与版本号。', 'Saved changes apply immediately to new scoring; existing scores keep their totals and version.')}</small>
                    </div>
                    <button className="button button-secondary" onClick={() => { setJsonOpen(o => !o); setJsonError(''); }}><FileSpreadsheet size={15} />{L(isEn, '粘贴 JSON 替换', 'Replace via JSON')}</button>
                    {jsonOpen && (
                      <div className="om-json-box">
                        <textarea rows={7} value={jsonText} onChange={e => setJsonText(e.target.value)} placeholder={`{\n  "version": "v2",\n  "title": "新评分标准",\n  "dimensions": [\n    { "key": "content", "name": "内容", "min": 0, "max": 40, "desc": "维度说明" }\n  ]\n}`} />
                        {jsonError && <div className="om-form-error"><CircleAlert size={15} /><span>{jsonError}</span></div>}
                        <button className="button button-secondary" onClick={applyRubricJson}><Check size={15} />{L(isEn, '解析并填入表单', 'Parse into editor')}</button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="om-dims-editor">
                  {(rubricDraft.dimensions || []).map((dim, i) => (
                    <div className="om-dim-edit" key={`${dim.key}-${i}`}>
                      <div className="om-dim-edit-head">
                        <span className="om-dim-edit-index">{pad2(i + 1)}</span>
                        <strong>{dim.name || L(isEn, '未命名维度', 'Untitled dimension')}</strong>
                        <span className="om-dim-edit-range">{Number(dim.min) || 0}–{Number(dim.max) || 0} {L(isEn, '分', 'pts')}</span>
                        <button className="om-icon-danger" onClick={() => removeDim(i)} title={L(isEn, '删除维度', 'Remove dimension')}><Trash2 size={15} /></button>
                      </div>
                      <div className="form-grid om-dim-edit-grid">
                        <label className="field"><span className="field-label">{L(isEn, '维度名称', 'Dimension name')}<b>*</b></span><input value={dim.name || ''} onChange={e => patchDim(i, { name: e.target.value })} /></label>
                        <label className="field"><span className="field-label">{L(isEn, '英文名称', 'English name')}</span><input value={dim.nameEn || ''} onChange={e => patchDim(i, { nameEn: e.target.value })} /></label>
                        <label className="field"><span className="field-label">{L(isEn, '最低分', 'Min')}</span><input type="number" min="0" step="0.5" value={dim.min ?? 0} onChange={e => patchDim(i, { min: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
                        <label className="field"><span className="field-label">{L(isEn, '最高分', 'Max')}</span><input type="number" min="0" step="0.5" value={dim.max ?? 0} onChange={e => patchDim(i, { max: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
                        <label className="field field-full"><span className="field-label">{L(isEn, '评分说明', 'Description')}</span><input value={dim.desc || ''} onChange={e => patchDim(i, { desc: e.target.value })} /></label>
                        <label className="field field-full"><span className="field-label">{L(isEn, '评分说明（英文）', 'Description (English)')}</span><input value={dim.descEn || ''} onChange={e => patchDim(i, { descEn: e.target.value })} /></label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="om-rubric-actions">
                  <button className="button button-secondary" onClick={addDim}><Plus size={15} />{L(isEn, '添加评分维度', 'Add dimension')}</button>
                  <div className="om-rubric-actions-right">
                    <button className="button button-secondary" onClick={loadDefaultRubric}><RotateCcw size={15} />{L(isEn, '恢复默认标准', 'Load default rubric')}</button>
                    <button className="button button-primary" disabled={busy} onClick={saveRubric}><Save size={15} />{busy ? L(isEn, '保存中…', 'Saving…') : L(isEn, '保存评分标准', 'Save rubric')}</button>
                  </div>
                </div>
              </div>
            )}

            {/* ── 评分汇总 ── */}
            {tab === 'results' && (
              <div className="om-tab-body">
                <div className="om-tab-toolbar">
                  <div className="om-tab-tools-left"><div className="om-inline-note"><Trophy size={15} /><span>{L(isEn, `平均分按已提交评委计算，草稿不计入。当前 ${stats.submitted} 份已提交评分。`, `Average uses submitted scores only. ${stats.submitted} submitted so far.`)}</span></div></div>
                  <div className="om-tab-tools-right">
                    <button className="button button-secondary" onClick={() => setSortByAvg(v => !v)}><SlidersHorizontal size={15} />{sortByAvg ? L(isEn, '按序号排序', 'Sort by order') : L(isEn, '按平均分排序', 'Sort by average')}</button>
                    <button className="button button-secondary" onClick={exportResults} disabled={!participants.length}><Download size={15} />{L(isEn, '导出汇总 CSV', 'Export CSV')}</button>
                  </div>
                </div>
                {participants.length === 0 ? (
                  <div className="om-empty-block">
                    <span className="om-state-icon"><Trophy size={24} /></span>
                    <h3>{L(isEn, '暂无可汇总的数据', 'Nothing to summarize yet')}</h3>
                    <p>{L(isEn, '先在「名单与签到」中导入学生，评委完成评分后会在这里汇总。', 'Import students under Roster first; scores will aggregate here once judges submit.')}</p>
                  </div>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="data-table om-table om-results-table">
                        <thead>
                          <tr>
                            <th style={{ width: 52 }}>{L(isEn, '序号', 'No.')}</th>
                            <th>{L(isEn, '学生', 'Student')}</th>
                            <th>{L(isEn, '签到', 'Check-in')}</th>
                            {resultJudges.map(j => <th key={j.id} className="om-th-center">{j.name}{j.active ? '' : ` (${L(isEn, '停用', 'off')})`}</th>)}
                            <th className="om-th-center">{L(isEn, '平均分', 'Average')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedParticipants.map(p => {
                            const avg = avgFor(p.id);
                            return (
                              <tr key={p.id} className={`om-result-row ${resultId === p.id ? 'selected' : ''}`} onClick={() => setResultId(resultId === p.id ? '' : p.id)}>
                                <td><span className="om-order-no">{p.order_no ? pad2(p.order_no) : '·'}</span></td>
                                <td><strong>{p.name}</strong><small>{[p.batch, p.grade].filter(Boolean).join(' · ') || p.school || '—'}</small></td>
                                <td>{p.checked_in ? <span className="om-pill green"><i />{L(isEn, '已签到', 'Yes')}</span> : <span className="om-pill gray"><i />{L(isEn, '未签到', 'No')}</span>}</td>
                                {resultJudges.map(j => {
                                  const s = scoreFor(p.id, j.id);
                                  return (
                                    <td key={j.id} className="om-td-center">
                                      {s ? (
                                        s.status === 'submitted'
                                          ? <strong className="om-total-cell">{s.total}</strong>
                                          : <span className="om-pill amber"><i />{L(isEn, `草稿 ${s.total}`, `Draft ${s.total}`)}</span>
                                      ) : <span className="om-muted">—</span>}
                                    </td>
                                  );
                                })}
                                <td className="om-td-center">
                                  {avg !== null ? <strong className="om-avg-cell">{avg}{avgRank.get(p.id) ? <small>#{avgRank.get(p.id)}</small> : null}</strong> : <span className="om-muted">—</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {resultJudges.length === 0 && <div className="om-empty-line">{L(isEn, '尚未添加评委，评分列将在添加评委后显示。', 'Add judges to see per-judge columns.')}</div>}
                    {selectedResult && (
                      <div className="om-result-detail">
                        <div className="om-result-detail-head">
                          <div><span className="om-kicker">{L(isEn, '评分详情', 'Score detail')}</span><h3>{selectedResult.name}<small>{[selectedResult.school, selectedResult.grade].filter(Boolean).join(' · ')}</small></h3></div>
                          <div className="om-result-detail-meta">
                            {selectedResult.checked_in ? <span className="om-pill green"><i />{L(isEn, `已签到 ${fmtDateTime(selectedResult.checked_at, isEn)}`, `Checked in ${fmtDateTime(selectedResult.checked_at, isEn)}`)}</span> : <span className="om-pill gray"><i />{L(isEn, '未签到', 'Not checked in')}</span>}
                            <button className="om-icon-btn" onClick={() => setResultId('')}><X size={17} /></button>
                          </div>
                        </div>
                        {selectedResult.topic && <p className="om-detail-topic"><Mic size={15} />{selectedResult.topic}</p>}
                        <div className="om-result-judges">
                          {resultJudges.length === 0 ? <div className="om-empty-line">{L(isEn, '暂无评委。', 'No judges yet.')}</div> : resultJudges.map(j => {
                            const s = scoreFor(selectedResult.id, j.id);
                            return (
                              <div className="om-judge-score" key={j.id}>
                                <div className="om-judge-score-head">
                                  <strong>{j.name}</strong>
                                  {s ? (
                                    <>
                                      <span className={`om-pill ${s.status === 'submitted' ? 'green' : 'amber'}`}><i />{s.status === 'submitted' ? L(isEn, '已提交', 'Submitted') : L(isEn, '草稿', 'Draft')}</span>
                                      <b>{s.total}<small> / {data.rubric.totalMax}</small></b>
                                    </>
                                  ) : <span className="om-pill gray"><i />{L(isEn, '未评分', 'Not scored')}</span>}
                                </div>
                                {s && (
                                  <>
                                    <div className="om-chip-row">
                                      {Object.entries(s.scores || {}).map(([key, value]) => {
                                        const dim = (data.rubric.dimensions || []).find(d => d.key === key);
                                        return <span className="om-chip" key={key}>{dim ? L(isEn, dim.name, dim.nameEn) : key} <b>{value}</b></span>;
                                      })}
                                      {s.rubric_version && <span className="om-chip ghost">{L(isEn, `标准 ${s.rubric_version}`, `Rubric ${s.rubric_version}`)}</span>}
                                    </div>
                                    {s.note ? <p className="om-judge-note">{s.note}</p> : <p className="om-judge-note empty">{L(isEn, '无备注', 'No notes')}</p>}
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── 弹窗：活动设置 ── */}
      {modal?.type === 'event' && (
        <EventModal
          initial={modal.data} isEn={isEn} busy={busy}
          canDelete={Boolean(modal.data.id && data?.events?.some(e => e.id === modal.data.id))}
          onDelete={() => { const d = modal.data; setModal(null); setConfirm({ kind: 'deleteEvent', id: d.id, name: d.title }); }}
          onClose={() => setModal(null)}
          onSave={saveEvent}
        />
      )}

      {/* ── 弹窗：学生 ── */}
      {modal?.type === 'participant' && (
        <ParticipantModal initial={modal.data} isEn={isEn} busy={busy} onClose={() => setModal(null)} onSave={saveParticipant} />
      )}

      {/* ── 弹窗：批量导入 ── */}
      {modal?.type === 'import' && (
        <OmModal
          title={L(isEn, '批量导入学生名单', 'Bulk import students')} subtitle={L(isEn, `导入到「${event?.title || ''}」`, `Import into “${event?.title || ''}”`)} size="lg"
          onClose={() => setModal(null)}
          footer={<>
            <button className="button button-secondary" onClick={() => setModal(null)}>{L(isEn, '取消', 'Cancel')}</button>
            <button className="button button-primary" disabled={busy} onClick={importParticipants}><Upload size={15} />{busy ? L(isEn, '导入中…', 'Importing…') : L(isEn, '开始导入', 'Import')}</button>
          </>}
        >
          <div className="om-import-help">
            <p><strong>{L(isEn, '每行一位学生，列顺序为：', 'One student per line, columns in this order:')}</strong></p>
            <code>{L(isEn, '姓名 | 英文名 | 学校 | 组别 | 演讲主题 | 背景资料 | 出场序号 | 活动环节（可选） | 联系电话（选填）', 'Name | English | School | Grade | Topic | Background | Order no. | Batch (optional) | Phone (optional)')}</code>
            <p className="om-muted">{L(isEn, '支持从 Excel / 飞书表格直接复制粘贴（Tab 分隔），也支持 | 或逗号分隔；表头行会自动忽略；除姓名外均可留空，序号留空时自动顺延。', 'Paste directly from Excel / Feishu Sheets (tab-separated), or use | or commas. Header rows are skipped. Only name is required.')}</p>
          </div>
          <textarea className="om-import-textarea" rows={9} value={importText} onChange={e => setImportText(e.target.value)} placeholder={L(isEn, '林知夏\tLin Zhixia\t华东师范大学\t大二\t把失败讲成一个好故事\t校辩论队主力……\t1', 'Lin Zhixia\tLin Zhixia\tECNU\tSophomore\tTurning failure into a story\tDebate team lead…\t1')} />
          {importErrors.length > 0 && (
            <div className="om-import-errors">
              <strong>{L(isEn, '以下行需要检查：', 'Lines needing attention:')}</strong>
              <ul>{importErrors.slice(0, 12).map((err, i) => <li key={i}>{err}</li>)}</ul>
            </div>
          )}
        </OmModal>
      )}

      {/* ── 弹窗：评委 ── */}
      {modal?.type === 'judge' && (
        <JudgeModal initial={modal.data} members={data?.members || []} isEn={isEn} busy={busy} onClose={() => setModal(null)} onSave={saveJudge} />
      )}

      {/* ── 弹窗：现场代签 ── */}
      {modal?.type === 'manualCheckin' && (
        <ManualCheckinModal participant={modal.data} isEn={isEn} busy={busy} onClose={() => setModal(null)} onSave={manualCheckin} />
      )}

      {/* ── 弹窗：签到二维码 ── */}
      {qrOpen && event && (
        <OpenMicQrModal event={event} isEn={isEn} onClose={() => setQrOpen(false)} notify={notify} />
      )}

      {/* ── 发布（开放）确认 ── */}
      {publishConfirm && (
        <OmModal
          title={L(isEn, '确认开放本场活动？', 'Open this event now?')}
          onClose={() => setPublishConfirm(null)}
          footer={<>
            <button type="button" className="button button-secondary" onClick={() => setPublishConfirm(null)}>{L(isEn, '取消', 'Cancel')}</button>
            <button type="button" className="button button-primary" disabled={busy} onClick={() => saveEvent(publishConfirm, { skipConfirm: true })}>
              {busy ? L(isEn, '保存中…', 'Saving…') : L(isEn, '确认开放', 'Confirm & open')}
            </button>
          </>}
        >
          <div className="om-confirm-body">
            <span className="om-state-icon warn"><CircleAlert size={24} /></span>
            <div>
              <p>{L(isEn, '将活动状态改为「进行中」后，以下变化会立即生效：', 'Switching the event to Live takes effect immediately:')}</p>
              <ul className="om-confirm-list">
                <li>{L(isEn, '签到页公开显示学生名单，参与者可凭姓名 + 联系电话后四位自助签到；', 'The check-in page shows the roster publicly; participants can self check-in with name + phone last 4 digits;')}</li>
                <li>{L(isEn, '评委可开始为名单中的学生打分；', 'Judges can start scoring students on the roster;')}</li>
                <li>{L(isEn, '请确认名单、活动环节、联系电话与评委名单已核对无误。', 'Make sure the roster, sessions, phone numbers and judge list are ready.')}</li>
              </ul>
            </div>
          </div>
        </OmModal>
      )}

      {/* ── 确认删除 / 撤销 ── */}
      {confirm && (
        <OmModal
          title={confirm.kind === 'deleteEvent' ? L(isEn, '删除活动', 'Delete event') : confirm.kind === 'deleteParticipant' ? L(isEn, '删除学生', 'Delete student') : confirm.kind === 'undoCheckin' ? L(isEn, '撤销签到', 'Undo check-in') : L(isEn, '移除评委', 'Remove judge')}
          onClose={() => setConfirm(null)}
          footer={<>
            <button type="button" className="button button-secondary" onClick={() => setConfirm(null)}>{L(isEn, '取消', 'Cancel')}</button>
            <button type="button" className="button om-btn-danger" disabled={busy} onClick={confirm.kind === 'deleteEvent' ? deleteEvent : confirm.kind === 'deleteParticipant' ? deleteParticipant : confirm.kind === 'undoCheckin' ? undoCheckin : deleteJudge}>
              <Trash2 size={15} aria-hidden="true" />{confirm.kind === 'undoCheckin' ? L(isEn, '确认撤销', 'Confirm undo') : L(isEn, '确认删除', 'Confirm delete')}
            </button>
          </>}
        >
          <div className="om-confirm-body">
            <span className="om-state-icon warn" aria-hidden="true"><CircleAlert size={24} /></span>
            <div>
              <p dangerouslySetInnerHTML={{ __html: confirm.kind === 'deleteEvent'
                ? L(isEn, `将删除活动 <strong>${escapeHtml(confirm.name)}</strong> 及其全部学生名单、签到记录与评分，且不可恢复。`, `This deletes event <strong>${escapeHtml(confirm.name)}</strong> with all students, check-ins and scores. This cannot be undone.`)
                : confirm.kind === 'deleteParticipant'
                  ? L(isEn, `将删除学生 <strong>${escapeHtml(confirm.name)}</strong> 及其签到记录与评分。`, `This deletes <strong>${escapeHtml(confirm.name)}</strong> with their check-in and scores.`)
                  : confirm.kind === 'undoCheckin'
                    ? L(isEn, `将撤销 <strong>${escapeHtml(confirm.name)}</strong> 的签到记录（保留学生名单与评分）。`, `This undoes the check-in for <strong>${escapeHtml(confirm.name)}</strong> (roster and scores are kept).`)
                    : L(isEn, `将把 <strong>${escapeHtml(confirm.name)}</strong> 移出评委名单，其历史评分保留。`, `This removes <strong>${escapeHtml(confirm.name)}</strong> from judges; past scores are kept.`) }} />
            </div>
          </div>
        </OmModal>
      )}
    </div>
  );
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function EventModal({ initial, isEn, busy, canDelete, onDelete, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_EVENT, ...initial,
    year: initial?.year ?? '',
    checkin_open: initial?.checkin_open !== false,
  }));
  const set = patch => setForm(f => ({ ...f, ...patch }));
  return (
    <OmModal
      title={form.id ? L(isEn, '活动设置', 'Event settings') : L(isEn, '新建开放麦活动', 'New Open Mic event')}
      subtitle={L(isEn, '状态改为「进行中」后，签到页与评委评分才会正式开放', 'Check-in and scoring open once status is set to Live')}
      onClose={onClose}
      footer={<>
        {canDelete && <button className="button button-danger-ghost om-footer-left" onClick={onDelete}><Trash2 size={15} />{L(isEn, '删除活动', 'Delete event')}</button>}
        <button className="button button-secondary" onClick={onClose}>{L(isEn, '取消', 'Cancel')}</button>
        <button className="button button-primary" disabled={busy} onClick={() => onSave(form)}><Save size={15} />{busy ? L(isEn, '保存中…', 'Saving…') : L(isEn, '保存活动', 'Save event')}</button>
      </>}
    >
      <div className="form-grid">
        <label className="field field-full"><span className="field-label">{L(isEn, '活动名称', 'Event title')}<b>*</b></span><input value={form.title} onChange={e => set({ title: e.target.value })} placeholder={L(isEn, '如：2027 开放麦 · 冬季场', 'e.g. Open Mic 2027 · Winter')} /></label>
        <label className="field"><span className="field-label">{L(isEn, '年份', 'Year')}<small>{L(isEn, '用于讲者库归属', 'For speaker pool')}</small></span><input type="number" value={form.year} onChange={e => set({ year: e.target.value })} placeholder="2027" /></label>
        <label className="field"><span className="field-label">{L(isEn, '活动状态', 'Status')}</span>
          <select value={form.status} onChange={e => set({ status: e.target.value })}>
            <option value="draft">{L(isEn, '筹备中（不开放签到与评分）', 'Draft (closed for check-in & scoring)')}</option>
            <option value="open">{L(isEn, '进行中（开放签到与评分）', 'Live (check-in & scoring open)')}</option>
            <option value="closed">{L(isEn, '已结束（停止签到，评分可补录）', 'Closed (check-in off, scoring allowed)')}</option>
          </select>
        </label>
        <label className="field"><span className="field-label">{L(isEn, '活动日期', 'Date')}</span><input type="date" value={form.event_date || ''} onChange={e => set({ event_date: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '开始时间', 'Start time')}</span><input type="time" value={form.start_time || ''} onChange={e => set({ start_time: e.target.value })} /></label>
        <label className="field field-full"><span className="field-label">{L(isEn, '活动地点', 'Venue')}</span><input value={form.venue} onChange={e => set({ venue: e.target.value })} placeholder={L(isEn, '如：紫竹高新区 · 一号报告厅', 'e.g. Zizhu Hi-Tech Park · Hall 1')} /></label>
        <label className="field field-full"><span className="field-label">{L(isEn, '活动说明', 'Description')}<small>{L(isEn, '显示在签到页顶部', 'Shown on the check-in page')}</small></span><textarea rows={3} value={form.description} onChange={e => set({ description: e.target.value })} /></label>
        <label className="om-switch field-full">
          <input type="checkbox" checked={form.checkin_open} onChange={e => set({ checkin_open: e.target.checked })} />
          <span className="om-switch-track"><i /></span>
          <span>{L(isEn, '开放参与者自助签到', 'Allow participant self check-in')}<small>{L(isEn, '关闭后签到页提示通道已关闭', 'When off, the check-in page shows a closed notice')}</small></span>
        </label>
      </div>
    </OmModal>
  );
}

function ParticipantModal({ initial, isEn, busy, onClose, onSave }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_PARTICIPANT, ...initial, order_no: initial?.order_no || '' }));
  const set = patch => setForm(f => ({ ...f, ...patch }));
  return (
    <OmModal
      title={form.id ? L(isEn, '编辑学生信息', 'Edit student') : L(isEn, '添加学生', 'Add student')}
      subtitle={L(isEn, '学校、组别、主题与背景资料会在评委端展示；联系电话仅用于签到后四位校验', 'School, group, topic and background are shown to judges; phone is only used for check-in verification')}
      size="lg" onClose={onClose}
      footer={<>
        <button className="button button-secondary" onClick={onClose}>{L(isEn, '取消', 'Cancel')}</button>
        <button className="button button-primary" disabled={busy} onClick={() => onSave(form)}><Save size={15} />{busy ? L(isEn, '保存中…', 'Saving…') : L(isEn, '保存', 'Save')}</button>
      </>}
    >
      <div className="form-grid">
        <label className="field"><span className="field-label">{L(isEn, '姓名', 'Name')}<b>*</b></span><input value={form.name} onChange={e => set({ name: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '英文名', 'English name')}</span><input value={form.english} onChange={e => set({ english: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '学校 / 单位', 'School')}</span><input value={form.school} onChange={e => set({ school: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '年级 / 身份', 'Grade')}</span><input value={form.grade} onChange={e => set({ grade: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '活动环节 / 批次', 'Session / batch')}<small>{L(isEn, '如：第1批 · 9:50 签到', 'e.g. Batch 1 · 9:50 check-in')}</small></span><input value={form.batch || ''} onChange={e => set({ batch: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '出场序号', 'Order no.')}</span><input type="number" min="1" value={form.order_no} onChange={e => set({ order_no: e.target.value })} placeholder={L(isEn, '留空自动排后', 'Auto at end')} /></label>
        <label className="field"><span className="field-label">{L(isEn, '联系电话', 'Phone')}<small>{L(isEn, '仅管理员可见，用于签到后四位校验', 'Admin only; used for check-in verification')}</small></span><input type="tel" inputMode="numeric" value={form.phone || ''} onChange={e => set({ phone: e.target.value })} placeholder={L(isEn, '11 位手机号', '11-digit mobile')} /></label>
        <label className="field"><span className="field-label">{L(isEn, '演讲主题', 'Talk topic')}</span><input value={form.topic} onChange={e => set({ topic: e.target.value })} /></label>
        <label className="field field-full"><span className="field-label">{L(isEn, '背景资料', 'Background')}<small>{L(isEn, '经历、亮点、推荐理由等，仅评委与管理员可见', 'Experience, highlights, recommendation — judges & admins only')}</small></span><textarea rows={6} value={form.background} onChange={e => set({ background: e.target.value })} /></label>
      </div>
    </OmModal>
  );
}

function ManualCheckinModal({ participant, isEn, busy, onClose, onSave }) {
  const [note, setNote] = useState('');
  return (
    <OmModal
      title={L(isEn, '现场代签', 'Manual check-in')}
      subtitle={participant.name}
      onClose={onClose}
      footer={<>
        <button type="button" className="button button-secondary" onClick={onClose}>{L(isEn, '取消', 'Cancel')}</button>
        <button type="button" className="button button-primary" disabled={busy} onClick={() => onSave(participant, note)}>
          <UserCheck size={15} aria-hidden="true" />{busy ? L(isEn, '提交中…', 'Saving…') : L(isEn, '确认代签', 'Confirm check-in')}
        </button>
      </>}
    >
      <p className="om-modal-note">{L(isEn, '确认为该学生完成现场签到。签到时间记为当前时间，操作人与备注会记录在签到记录中。', 'Confirm on-site check-in for this student. The time, operator and note will be recorded.')}</p>
      <label className="field"><span className="field-label">{L(isEn, '备注（选填）', 'Note (optional)')}<small>{L(isEn, '如：未带手机，工作人员核验身份后代签', 'e.g. no phone; identity verified by staff')}</small></span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={L(isEn, '如：现场核验身份后协助签到', 'e.g. ID verified on site')} /></label>
    </OmModal>
  );
}

function JudgeModal({ initial, members = [], isEn, busy, onClose, onSave }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_JUDGE, ...initial, active: initial?.active !== false }));
  const set = patch => setForm(f => ({ ...f, ...patch }));
  const pickMember = id => {
    const m = members.find(x => x.id === id);
    if (!m) { set({ member_id: '', feishu_open_id: '' }); return; }
    set({ member_id: m.id, feishu_open_id: m.feishu_open_id || '', name: form.name || m.name, email: form.email || m.email });
  };
  const linked = members.find(m => m.id === form.member_id);
  return (
    <OmModal
      title={form.id ? L(isEn, '编辑评委', 'Edit judge') : L(isEn, '添加评委', 'Add judge')}
      subtitle={L(isEn, '飞书邮箱或关联团队成员任一匹配即可登录；建议两者都填', 'Feishu email or linked member is enough to sign in; filling both is recommended')}
      onClose={onClose}
      footer={<>
        <button className="button button-secondary" onClick={onClose}>{L(isEn, '取消', 'Cancel')}</button>
        <button className="button button-primary" disabled={busy} onClick={() => onSave(form)}><Save size={15} />{busy ? L(isEn, '保存中…', 'Saving…') : L(isEn, '保存', 'Save')}</button>
      </>}
    >
      <div className="form-grid">
        <label className="field"><span className="field-label">{L(isEn, '评委姓名', 'Name')}<b>*</b></span><input value={form.name} onChange={e => set({ name: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '头衔 / 机构', 'Title / Org')}</span><input value={form.title} onChange={e => set({ title: e.target.value })} placeholder={L(isEn, '如：内容策划、特邀评委', 'e.g. Content lead, guest judge')} /></label>
        <label className="field field-full"><span className="field-label">{L(isEn, '关联团队成员（可选）', 'Link a team member (optional)')}<small>{L(isEn, '优先匹配飞书 open_id，登录最稳', 'Matches Feishu open_id first')}</small></span>
          <select value={form.member_id || ''} onChange={e => pickMember(e.target.value)}>
            <option value="">{L(isEn, '不关联 / 手动填写', 'None / enter manually')}</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.name}{m.team ? ` · ${m.team}` : ''}{m.email ? ` · ${m.email}` : ''}</option>)}
          </select>
        </label>
        <label className="field"><span className="field-label">{L(isEn, '飞书邮箱', 'Feishu email')}<small>{L(isEn, '与飞书账号邮箱一致', 'Same as Feishu account')}</small></span><input type="email" value={form.email} onChange={e => set({ email: e.target.value })} /></label>
        <label className="field"><span className="field-label">{L(isEn, '飞书 open_id（选填）', 'Feishu open_id (optional)')}</span><input value={form.feishu_open_id} onChange={e => set({ feishu_open_id: e.target.value })} placeholder="ou_..." /></label>
        {linked && <div className="field-full om-linked-note"><CheckCircle2 size={15} /><span>{L(isEn, `已关联成员档案：${linked.name}${linked.team ? ` · ${linked.team}` : ''}`, `Linked member profile: ${linked.name}${linked.team ? ` · ${linked.team}` : ''}`)}</span></div>}
        <label className="om-switch field-full">
          <input type="checkbox" checked={form.active} onChange={e => set({ active: e.target.checked })} />
          <span className="om-switch-track"><i /></span>
          <span>{L(isEn, '启用该评委', 'Judge is active')}<small>{L(isEn, '停用后无法进入评委台，历史评分保留', 'Inactive judges cannot access the console; past scores stay')}</small></span>
        </label>
      </div>
    </OmModal>
  );
}

/* ============================================================
 * 4. 外部评委（非成员库）飞书登录后的独立外壳
 * ============================================================ */

export function OpenMicJudgeShell({ session, onLogout, language, setLanguage }) {
  const isEn = language === 'en';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [guide, setGuide] = useState(null);
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const toggleCollapsed = () => setCollapsed(prev => { const next = !prev; writeSidebarCollapsed(next); return next; });
  useEffect(() => {
    const open = e => setGuide({ topic: e.detail?.topic || '' });
    window.addEventListener(GUIDE_EVENT, open);
    return () => window.removeEventListener(GUIDE_EVENT, open);
  }, []);
  // 外部评委首次登录自动弹一次新手指导
  useEffect(() => {
    try {
      const key = guideSeenKey(session);
      if (!window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, '1');
        setGuide({ firstTime: true });
      }
    } catch { /* ignore */ }
  }, [session?.email]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <div className={`app-shell om-judge-shell ${collapsed ? 'has-collapsed-sidebar' : ''}`}>
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-head">
          <div className="brand"><img className="brand-lockup" src="/assets/brand-lockup.svg" alt="TEDxZizhuPark Team Hub" /><span className="brand-mini" aria-hidden="true">x</span></div>
          <button type="button" className="sidebar-toggle" aria-expanded={!collapsed} aria-label={collapsed ? L(isEn, '展开侧栏', 'Expand sidebar') : L(isEn, '收起侧栏', 'Collapse sidebar')} title={collapsed ? L(isEn, '展开侧栏', 'Expand sidebar') : L(isEn, '收起侧栏', 'Collapse sidebar')} onClick={toggleCollapsed}>
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          </button>
        </div>
        <nav className="side-nav">
          <div className="nav-group">
            <div className="nav-label">{L(isEn, '开放麦', 'Open Mic')}</div>
            <button type="button" title={collapsed ? L(isEn, '评委台', 'Judge Console') : undefined} aria-label={collapsed ? L(isEn, '评委台', 'Judge Console') : undefined} className="nav-item active"><Mic size={16} strokeWidth={1.6} /><span>{L(isEn, '评委台', 'Judge Console')}</span></button>
            <button type="button" title={collapsed ? L(isEn, '签到页', 'Check-in page') : undefined} aria-label={collapsed ? L(isEn, '签到页', 'Check-in page') : undefined} className="nav-item" onClick={() => window.open('/openmic/checkin', '_blank', 'noopener')}><QrCode size={16} strokeWidth={1.6} /><span>{L(isEn, '签到页', 'Check-in page')}</span></button>
          </div>
        </nav>
        <div className="sidebar-bottom">
          <GuideButton isEn={isEn} onClick={() => setGuide({})} />
          <div className="profile-wrap">
            <button className="profile" onClick={onLogout}><span className="om-avatar">{(session?.name || 'J').slice(0, 1)}</span><div><strong>{session?.name || L(isEn, '评委', 'Judge')}</strong><span>{L(isEn, '开放麦评委', 'Open Mic Judge')}</span></div><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
            <span className="breadcrumb-root">TEDx 紫竹</span><ChevronRight size={14} /><strong>{L(isEn, '开放麦评委台', 'Open Mic Judge')}</strong>
          </div>
          <div className="topbar-right">
            <span className="om-role-chip"><ShieldCheck size={14} />{L(isEn, '评委', 'Judge')} · {session?.name || ''}</span>
            <button className="language-button" onClick={() => setLanguage(isEn ? 'zh' : 'en')}><Globe2 size={16} /><span>{isEn ? 'English' : '中文'}</span></button>
            <A11yButton isEn={isEn} />
            <button className="icon-button" onClick={onLogout} title={L(isEn, '退出登录', 'Sign out')}><LogOut size={18} /></button>
          </div>
        </header>
        <main className="main-content">
          <OpenMicJudgePage isEn={isEn} notify={setToast} session={session} />
        </main>
        <footer className="app-footer"><span>TEDxZizhuPark Team Hub · Open Mic</span><span>Ideas change everything.</span></footer>
      </div>
      {guide && <OnboardingGuide role="judge" isEn={isEn} initialKey={guide.topic || ''} onClose={() => setGuide(null)} />}
      {toast && <div className="toast" role="status" aria-live="polite"><span aria-hidden="true"><Check size={16} /></span>{toast}<button type="button" onClick={() => setToast('')} aria-label={L(isEn, '关闭提示', 'Dismiss')}><X size={15} /></button></div>}
    </div>
  );
}
