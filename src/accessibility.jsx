import React, { useEffect, useState } from 'react';
import {
  Accessibility, ArrowLeft, Check, Contrast, Globe2, Keyboard, Link2, RotateCcw, Sparkles, Type, Wind,
} from 'lucide-react';
import './accessibility.css';

/* ============================================================
 * 无障碍偏好：字体大小 / 高对比度 / 减弱动效 / 链接下划线
 * 存在 localStorage，启动时在首屏渲染前应用，避免闪烁。
 * ============================================================ */
export const A11Y_STORAGE_KEY = 'tedx-hub-a11y-prefs';
export const DEFAULT_A11Y_PREFS = { font: 'normal', contrast: false, motion: false, links: false };
const FONT_LEVELS = ['normal', 'large', 'xlarge'];

export function loadA11yPrefs() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY) || '{}');
    return {
      font: FONT_LEVELS.includes(raw.font) ? raw.font : 'normal',
      contrast: !!raw.contrast,
      motion: !!raw.motion,
      links: !!raw.links,
    };
  } catch {
    return { ...DEFAULT_A11Y_PREFS };
  }
}

export function applyA11yPrefs(prefs) {
  const root = document.documentElement;
  root.dataset.a11yFont = FONT_LEVELS.includes(prefs?.font) ? prefs.font : 'normal';
  root.dataset.a11yContrast = prefs?.contrast ? 'on' : 'off';
  root.dataset.a11yMotion = prefs?.motion ? 'reduce' : 'no-preference';
  root.dataset.a11yLinks = prefs?.links ? 'on' : 'off';
}

export function saveA11yPrefs(prefs) {
  try { window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs)); } catch { /* 存储不可用时仅本次生效 */ }
  applyA11yPrefs(prefs);
}

export function initA11yPrefs() {
  applyA11yPrefs(loadA11yPrefs());
}

const L = (isEn, zh, en) => (isEn ? en : zh);

/* 圆形无障碍入口：放在语言切换旁边，点击进入无障碍设置页 */
export function A11yButton({ isEn, from: fromProp = '', className = '' }) {
  const current = fromProp || (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/');
  const href = `/accessibility?from=${encodeURIComponent(current)}`;
  return (
    <a
      className={`a11y-circle ${className}`.trim()}
      href={href}
      aria-label={L(isEn, '无障碍设置', 'Accessibility settings')}
      title={L(isEn, '无障碍设置', 'Accessibility settings')}
    >
      <Accessibility size={19} aria-hidden="true" />
    </a>
  );
}

function ToggleRow({ icon: Icon, title, desc, checked, onChange }) {
  return (
    <div className="a11y-toggle-row">
      <span className="a11y-toggle-icon" aria-hidden="true"><Icon size={18} /></span>
      <div className="a11y-toggle-copy">
        <strong>{title}</strong>
        <p>{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        className={`a11y-switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <i aria-hidden="true" />
      </button>
    </div>
  );
}

export function AccessibilityPage({ language: languageProp, setLanguage: setLanguageProp }) {
  const [prefs, setPrefs] = useState(() => loadA11yPrefs());
  const [lang, setLang] = useState(() => {
    if (languageProp) return languageProp;
    try { return window.localStorage.getItem('tedx-hub-v2-language') || 'zh'; } catch { return 'zh'; }
  });
  const isEn = lang === 'en';

  useEffect(() => { applyA11yPrefs(prefs); }, [prefs]);
  useEffect(() => { document.documentElement.lang = isEn ? 'en' : 'zh-CN'; }, [isEn]);

  const update = patch => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveA11yPrefs(next);
  };
  const changeLanguage = () => {
    const next = isEn ? 'zh' : 'en';
    setLang(next);
    try { window.localStorage.setItem('tedx-hub-v2-language', next); } catch { /* ignore */ }
    if (setLanguageProp) setLanguageProp(next);
  };
  const reset = () => {
    setPrefs({ ...DEFAULT_A11Y_PREFS });
    saveA11yPrefs({ ...DEFAULT_A11Y_PREFS });
  };

  const fromParam = (() => {
    try {
      const from = new URLSearchParams(window.location.search).get('from') || '';
      return from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/accessibility') ? from : '';
    } catch { return ''; }
  })();
  const goBack = () => { window.location.href = fromParam || '/'; };

  const fontOptions = [
    ['normal', L(isEn, '标准', 'Standard'), '100%'],
    ['large', L(isEn, '大', 'Large'), '112%'],
    ['xlarge', L(isEn, '特大', 'Extra large'), '125%'],
  ];

  const shortcuts = [
    ['Tab / Shift + Tab', L(isEn, '在可操作元素间前后移动焦点', 'Move focus forward and backward between controls')],
    ['Enter / Space', L(isEn, '激活按钮、链接或开关', 'Activate buttons, links and switches')],
    ['Esc', L(isEn, '关闭当前弹窗或菜单', 'Close the open dialog or menu')],
    ['Tab', L(isEn, '页面首个焦点为「跳到主要内容」链接', 'The first focus stop is the “Skip to main content” link')],
    ['⌘ K / Ctrl K', L(isEn, '打开顶部全局搜索', 'Open global search in the top bar')],
  ];

  return (
    <div className="a11y-page">
      <a className="skip-link" href="#a11y-main">{L(isEn, '跳到主要内容', 'Skip to main content')}</a>
      <header className="a11y-top">
        <button type="button" className="a11y-back" onClick={goBack}>
          <ArrowLeft size={17} aria-hidden="true" /><span>{L(isEn, '返回', 'Back')}</span>
        </button>
        <img className="a11y-brand" src="/assets/brand-lockup.svg" alt="TEDxZizhuPark Team Hub" />
        <div className="a11y-top-actions">
          <button type="button" className="language-button" onClick={changeLanguage} aria-label={L(isEn, '切换界面语言', 'Switch interface language')}>
            <Globe2 size={16} aria-hidden="true" /><span>{isEn ? 'English' : '中文'}</span>
          </button>
        </div>
      </header>

      <main className="a11y-main" id="a11y-main" tabIndex={-1}>
        <div className="a11y-hero">
          <span className="a11y-hero-icon" aria-hidden="true"><Accessibility size={26} /></span>
          <div>
            <h1>{L(isEn, '无障碍设置', 'Accessibility settings')}</h1>
            <p>{L(isEn, '按你的阅读与操作习惯调整界面。设置保存在本设备，立即生效并持续沿用。', 'Adjust the interface to how you read and operate. Settings are stored on this device, take effect immediately and persist.')}</p>
          </div>
        </div>

        <section className="a11y-card" aria-labelledby="a11y-font-title">
          <div className="a11y-card-head">
            <span className="a11y-toggle-icon" aria-hidden="true"><Type size={18} /></span>
            <div>
              <h2 id="a11y-font-title">{L(isEn, '文字大小', 'Text size')}</h2>
              <p>{L(isEn, '整体放大页面文字与控件，便于远距离或低视力阅读。', 'Scale text and controls across the whole app for low vision or reading at a distance.')}</p>
            </div>
          </div>
          <div className="a11y-segment" role="radiogroup" aria-labelledby="a11y-font-title">
            {fontOptions.map(([key, label, hint]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={prefs.font === key}
                className={prefs.font === key ? 'active' : ''}
                onClick={() => update({ font: key })}
              >
                <span>{label}</span><small>{hint}</small>
              </button>
            ))}
          </div>
          <div className="a11y-preview" aria-hidden="true">
            <strong>{L(isEn, '字号预览：让每一个想法都被听见', 'Preview: Ideas worth spreading, for everyone')}</strong>
            <p>{L(isEn, '当前档位会同步应用到导航、表格、弹窗与开放麦签到页。', 'The selected level applies to navigation, tables, dialogs and the Open Mic check-in page.')}</p>
          </div>
        </section>

        <section className="a11y-card" aria-labelledby="a11y-display-title">
          <div className="a11y-card-head">
            <span className="a11y-toggle-icon" aria-hidden="true"><Sparkles size={18} /></span>
            <div>
              <h2 id="a11y-display-title">{L(isEn, '阅读与显示', 'Reading & display')}</h2>
              <p>{L(isEn, '减少视觉干扰，让内容更清晰、更稳定。', 'Reduce visual distractions so content is clearer and steadier.')}</p>
            </div>
          </div>
          <div className="a11y-toggle-list">
            <ToggleRow
              icon={Contrast}
              title={L(isEn, '高对比度', 'High contrast')}
              desc={L(isEn, '增强文字、边框与背景的对比度。', 'Increase contrast between text, borders and backgrounds.')}
              checked={prefs.contrast}
              onChange={v => update({ contrast: v })}
            />
            <ToggleRow
              icon={Wind}
              title={L(isEn, '减弱动效', 'Reduce motion')}
              desc={L(isEn, '关闭页面切换、加载与 shimmer 动画。', 'Turn off transitions, loading and shimmer animations.')}
              checked={prefs.motion}
              onChange={v => update({ motion: v })}
            />
            <ToggleRow
              icon={Link2}
              title={L(isEn, '链接下划线', 'Underline links')}
              desc={L(isEn, '为正文中的文字链接始终显示下划线。', 'Always underline text links inside content.')}
              checked={prefs.links}
              onChange={v => update({ links: v })}
            />
          </div>
        </section>

        <section className="a11y-card" aria-labelledby="a11y-keys-title">
          <div className="a11y-card-head">
            <span className="a11y-toggle-icon" aria-hidden="true"><Keyboard size={18} /></span>
            <div>
              <h2 id="a11y-keys-title">{L(isEn, '键盘与读屏', 'Keyboard & screen reader')}</h2>
              <p>{L(isEn, '常用键盘操作；所有弹窗打开时焦点会被限制在弹窗内，关闭后回到触发位置。', 'Common keyboard controls. Focus stays inside an open dialog and returns to where you left off when it closes.')}</p>
            </div>
          </div>
          <ul className="a11y-key-list">
            {shortcuts.map(([keys, desc]) => (
              <li key={keys}><kbd>{keys}</kbd><span>{desc}</span></li>
            ))}
          </ul>
        </section>

        <section className="a11y-card a11y-statement" aria-labelledby="a11y-statement-title">
          <h2 id="a11y-statement-title">{L(isEn, '无障碍说明', 'Accessibility statement')}</h2>
          <p>{L(isEn, '我们以 WCAG 2.1 AA 为改进目标，持续完善 Team Hub 的无障碍体验：键盘可完成登录、签到与评分等核心流程，弹窗支持焦点管理与 Esc 关闭，交互控件提供读屏可识别的名称，触屏点击区域不小于 44px，并尊重系统的「减弱动态效果」设置。', 'We aim toward WCAG 2.1 AA and keep improving Team Hub: key flows such as sign-in, check-in and judging can be completed by keyboard; dialogs manage focus and close with Esc; controls expose accessible names; touch targets are at least 44px; and the system reduce-motion preference is respected.')}</p>
          <p>{L(isEn, '已知限制：部分历史管理类弹窗尚未完成英文翻译；复杂数据表在窄屏上需要横向滚动。若你在使用中遇到障碍，请联系团队管理组，我们会尽快协助并跟进修复。', 'Known limitations: some legacy admin dialogs are not yet fully translated into English; complex data tables require horizontal scrolling on narrow screens. If anything blocks you, contact the team admin group and we will help and follow up.')}</p>
        </section>

        <div className="a11y-actions">
          <button type="button" className="button button-secondary" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />{L(isEn, '恢复默认设置', 'Reset to defaults')}
          </button>
          <button type="button" className="button button-primary" onClick={goBack}>
            <Check size={15} aria-hidden="true" />{L(isEn, '返回上一页', 'Back to previous page')}
          </button>
        </div>
      </main>
    </div>
  );
}
