import React, { useEffect, useState } from 'react';
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, Compass, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { useDialogA11y } from './a11y';
import './onboarding.css';

export const GUIDE_EVENT = 'tedx:open-guide';
export const openGuide = topic => {
  try { window.dispatchEvent(new CustomEvent(GUIDE_EVENT, { detail: { topic: topic || '' } })); } catch { /* ignore */ }
};

export const SIDEBAR_COLLAPSED_KEY = 'tedx-hub-sidebar-collapsed';
export function readSidebarCollapsed() {
  try { return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'; } catch { return false; }
}
export function writeSidebarCollapsed(value) {
  try { window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, value ? '1' : '0'); } catch { /* ignore */ }
}

export function guideSeenKey(session) {
  return `tedx-hub-guide-seen:${session?.email || session?.sub || session?.id || 'guest'}`;
}

const L = (isEn, zh, en) => (isEn ? en : zh);

const ROLE_LABEL = {
  admin: ['管理员', 'Admin'],
  leader: ['团队组长', 'Team Lead'],
  member: ['普通成员', 'Member'],
  judge: ['开放麦评委', 'Open Mic Judge'],
};

/* ============================================================
 * 角色化新手指导内容
 * ============================================================ */
export function getGuide(role, isEn) {
  if (role === 'judge') {
    return {
      title: L(isEn, '评委台上手指引', 'Getting started as a judge'),
      sub: L(isEn, '4 步了解开放麦评审流程，随时可以回到评委台继续。', 'Four steps to learn the Open Mic judging flow.'),
      steps: [
        { key: 'roster', title: L(isEn, '查看名单与签到状态', 'Roster & check-in status'), desc: L(isEn, '评委台按活动名单展示学生，签到状态每 10 秒自动刷新；可以搜索姓名、学校或主题，也能按「已签到 / 未签到」筛选，先确认学生是否到场。', 'The console lists students on the event roster and refreshes check-in status every 10 seconds. Search by name, school or topic, and filter by checked in / not yet.'), tips: [L(isEn, '左侧名单显示序号、环节与签到状态', 'The roster shows order, session and check-in status'), L(isEn, '签到状态自动同步，无需手动刷新', 'Check-in status syncs automatically'), L(isEn, '草稿与已提交评分都会显示在名单右侧', 'Draft and submitted scores appear beside each student')] },
        { key: 'profile', title: L(isEn, '阅读背景资料', 'Read the background'), desc: L(isEn, '点击学生后，右侧展示演讲主题、学校 / 年级、完整背景资料与报名信息。建议评审前先通读背景，再开始打分。', 'Click a student to see the talk topic, school / grade, full background and sign-up details. Read them before scoring.'), tips: [L(isEn, '背景资料包含核心论点、分享动机与听众收获', 'Background covers core argument, motivation and audience takeaway'), L(isEn, '主题与签到时间可用于现场核对', 'Topic and check-in time help you verify on site')] },
        { key: 'score', title: L(isEn, '按评分标准逐项打分', 'Score against the rubric'), desc: L(isEn, '每个维度可用滑杆或直接输入分数，系统实时汇总总分；可在「评委备注」写下推荐意见，方便后续筛选 2027 讲者库。', 'Use sliders or type scores per dimension; the total updates live. Add notes to support 2027 speaker-pool selection.'), tips: [L(isEn, '所有维度都完成后才能提交', 'All dimensions are required before submitting'), L(isEn, '可先「保存草稿」，现场结束后再提交', 'Save a draft first and submit later if needed'), L(isEn, '分数超出范围会被拒绝并给出提示', 'Out-of-range scores are rejected with a clear message')] },
        { key: 'submit', title: L(isEn, '提交与修改评分', 'Submit & update'), desc: L(isEn, '提交后仍可更新自己的评分；评委只能看到自己的打分，管理员在后台查看汇总与平均分。活动结束后评分仍可查阅与补录。', 'You can update your own scores after submitting. Judges only see their own scores; admins see the summary and averages.'), tips: [L(isEn, '切换学生前若有未保存修改会提醒', 'You will be warned before switching with unsaved changes'), L(isEn, '每人只保留一条评分记录，重复提交即更新', 'One record per judge per student; submitting again updates it')] },
      ],
    };
  }
  if (role === 'leader') {
    return {
      title: L(isEn, '组长上手指引', 'Getting started as a team lead'),
      sub: L(isEn, '围绕「带好本组 + 按时交月报」四步上手。', 'Four steps to run your team and file reports on time.'),
      steps: [
        { key: 'dashboard', title: L(isEn, '查看本组工作台', 'Your team dashboard'), desc: L(isEn, '首页只展示与你相关的数据：本组在编成员、本月任务、月报填报状态和你的待办。', 'The home page shows only what matters to you: team members, this month’s tasks, report status and your open to-dos.'), tips: [L(isEn, '指标卡可快速判断本月进度', 'Metric cards show monthly progress at a glance'), L(isEn, '「本月状态」展示本组月报当前阶段', '“This month” shows your team report stage')] },
        { key: 'reports', title: L(isEn, '填写本组月报', 'File the team report'), desc: L(isEn, '每月在「月报」中填写本组工作、任务清单与成员参与情况，提交后由管理员审核，审核通过按建议积分自动入账。', 'Fill in the team report each month; after admin approval, suggested points are credited automatically.'), tips: [L(isEn, '月报提交后仍可在退回时修改', 'You can revise a report if it is returned'), L(isEn, '成员参与情况会影响积分入账', 'Member participation drives point credits')], page: 'reports' },
        { key: 'tasks', title: L(isEn, '分配与跟进任务', 'Assign & track tasks'), desc: L(isEn, '在「任务」中把工作拆成任务并指定负责人，成员完成任务后自动记积分；看板视图可直接拖拽状态。', 'Break work into tasks with owners in Tasks; completing a task credits points automatically.'), tips: [L(isEn, '给成员分配任务后，会出现在对方工作台', 'Assigned tasks appear on the member’s dashboard'), L(isEn, '状态可切换列表 / 看板视图', 'Switch between list and board views')], page: 'tasks' },
        { key: 'team', title: L(isEn, '了解成员与积分', 'Members & points'), desc: L(isEn, '在「团队」查看本组成员与工作量，在「积分管理」查看流水；有疑问可在「我的积分」发起申诉。', 'Check team members in Teams and transactions in Points; appeals start from My Points.'), tips: [L(isEn, '成员档案展示参与记录与积分构成', 'Member profiles show participation and points'), L(isEn, '积分规则在系统设置中由管理员维护', 'Admins maintain points rules in Settings')], page: 'teams' },
      ],
    };
  }
  if (role === 'admin') {
    return {
      title: L(isEn, '管理员上手指引', 'Getting started as an admin'),
      sub: L(isEn, '从搭建组织到开放麦与规则配置，四步掌握全局。', 'Four steps from setting up the org to Open Mic and rules.'),
      steps: [
        { key: 'dashboard', title: L(isEn, '认识管理员工作台', 'Meet the admin dashboard'), desc: L(isEn, '首页汇总年度月报提交进度、任务、成员与积分。先看指标卡与「团队概览」，再按需进入具体模块。', 'The home page summarizes report progress, tasks, members and points. Start with the metric cards and Team overview.'), tips: [L(isEn, '「月报进度」显示各状态团队数量', 'Report progress counts teams by status'), L(isEn, '右上角搜索可直达成员、任务与团队', 'Global search jumps to members, tasks and teams')] },
        { key: 'org', title: L(isEn, '搭建成员与团队', 'Set up members & teams'), desc: L(isEn, '在「成员管理」添加成员或同步飞书通讯录，在「团队管理」划分小组并指定组长，组长才能填写本组月报。', 'Add members or sync Feishu in Members, then set up teams and leads in Teams so leads can file reports.'), tips: [L(isEn, '成员可批量导入 CSV', 'Members can be imported via CSV'), L(isEn, '团队决定任务与月报的归属', 'Teams define ownership of tasks and reports')], page: 'members' },
        { key: 'review', title: L(isEn, '审核月报与任务', 'Review reports & tasks'), desc: L(isEn, '组长提交月报后在「月报」审核，通过后按建议积分给成员入账；「任务」与「积分管理」用于日常跟进与调整。', 'Review team reports and credit points on approval; track daily work in Tasks and Points.'), tips: [L(isEn, '退回月报时可附修改意见', 'Attach revision notes when returning a report'), L(isEn, '积分调整与审核操作会记入审计日志', 'Point changes and reviews are written to the audit log')], page: 'reports' },
        { key: 'openmic', title: L(isEn, '开放麦与现场签到', 'Open Mic & check-in'), desc: L(isEn, '在「开放麦管理」创建活动、导入学生名单、添加评委；发布后生成签到二维码，评委用飞书登录评委台打分。', 'Create events, import students and add judges in Open Mic Admin; publish, share the QR code and judges sign in with Feishu.'), tips: [L(isEn, '名单支持批量粘贴导入与 CSV 导出', 'Paste to bulk import students and export CSV'), L(isEn, '评分标准可随时替换，保存后立即生效', 'Rubrics can be replaced and apply immediately'), L(isEn, '系统设置中可配置积分规则、通知与备份', 'Points rules, notifications and backups live in Settings')], page: 'openmicAdmin' },
      ],
    };
  }
  return {
    title: L(isEn, '新成员上手指引', 'Getting started as a member'),
    sub: L(isEn, '四步了解你的工作台、活动与积分。', 'Four steps to learn your dashboard, events and points.'),
    steps: [
      { key: 'dashboard', title: L(isEn, '认识你的工作台', 'Your dashboard'), desc: L(isEn, '首页只呈现和你有关的内容：我的待办任务、本月状态与团队动态。初始为空是正常的，组长分配任务后会自动出现。', 'The home page only shows what relates to you: open tasks, this month and team activity. It is normal to be empty at first.'), tips: [L(isEn, '「我的任务」列出尚未完成的待办', 'My tasks lists your open items'), L(isEn, '「本月状态」展示团队月报与你的积分', 'This month shows team report and your points')] },
      { key: 'events', title: L(isEn, '报名活动与现场签到', 'Events & check-in'), desc: L(isEn, '在「活动」中浏览并报名感兴趣的活动；现场打开签到页，选择姓名并输入手机号后四位即可完成签到。', 'Browse and sign up for events. On site, open the check-in page, pick your name and enter the last four digits of your phone.'), tips: [L(isEn, '签到成功后请领取温馨提示与授权协议', 'Collect the notice and consent form after check-in'), L(isEn, '签到状态会实时同步给现场评委', 'Check-in status syncs to judges in real time')], page: 'events' },
      { key: 'points', title: L(isEn, '查看我的积分', 'My points'), desc: L(isEn, '完成任务、参加活动或被组长登记月报后积分会自动入账；可在「我的积分」查看来源、审核状态，有疑问可发起申诉。', 'Points are credited after completing tasks, joining events or monthly reports. Review sources and appeals in My Points.'), tips: [L(isEn, '每笔积分都有来源与审核记录', 'Every point has a source and review record'), L(isEn, '积分是贡献记录，不是排名评价', 'Points record contribution, not your value')], page: 'myPoints' },
      { key: 'team', title: L(isEn, '认识团队与伙伴', 'Meet your team'), desc: L(isEn, '在「团队」查看所在小组的成员与分工，遇到问题可以直接联系组长；在左下角个人菜单可随时开启新手指导。', 'See your team members and roles in Teams, and reach out to your lead. Reopen this guide from the account menu anytime.'), tips: [L(isEn, '团队页展示组长与成员分工', 'Teams shows leads and member roles'), L(isEn, '系统设置里可修改头像与通知偏好', 'Update avatar and notification preferences in Settings')], page: 'teams' },
    ],
  };
}

/* ============================================================
 * 侧栏 / 评委台的紧凑「开启新手指导」按钮
 * ============================================================ */
export function GuideButton({ isEn, onClick }) {
  return (
    <button type="button" className="side-guide-btn" onClick={onClick} title={L(isEn, '开启新手指导', 'Start beginner guide')} aria-label={L(isEn, '开启新手指导', 'Start beginner guide')}>
      <Compass size={15} aria-hidden="true" />
      <span>{L(isEn, '开启新手指导', 'Start beginner guide')}</span>
    </button>
  );
}

/* ============================================================
 * 新手指导弹窗（步进式）
 * ============================================================ */
export function OnboardingGuide({ role = 'member', isEn, onClose, onNavigate, initialKey = '' }) {
  const guide = getGuide(role, isEn);
  const [index, setIndex] = useState(() => {
    const found = guide.steps.findIndex(step => step.key === initialKey);
    return found >= 0 ? found : 0;
  });
  const dialogRef = useDialogA11y(onClose);
  const step = guide.steps[index];
  const total = guide.steps.length;
  const pageLabel = {
    dashboard: L(isEn, '工作台', 'Dashboard'), reports: L(isEn, '月报', 'Reports'), tasks: L(isEn, '任务', 'Tasks'),
    teams: L(isEn, '团队', 'Teams'), members: L(isEn, '成员', 'Members'), events: L(isEn, '活动', 'Events'),
    myPoints: L(isEn, '我的积分', 'My points'), openmicAdmin: L(isEn, '开放麦管理', 'Open Mic Admin'),
    openmicJudge: L(isEn, '评委台', 'Judge console'), settings: L(isEn, '系统设置', 'Settings'),
  };
  const [roleZh, roleEn] = ROLE_LABEL[role] || ROLE_LABEL.member;

  return (
    <div className="modal-backdrop guide-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal guide-modal" role="dialog" aria-modal="true" aria-labelledby="guide-title" ref={dialogRef} tabIndex={-1}>
        <div className="guide-head">
          <div className="guide-head-copy">
            <span className="guide-role"><Sparkles size={13} aria-hidden="true" />{L(isEn, `${roleZh} · 新手指导`, `${roleEn} · Beginner guide`)}</span>
            <h2 id="guide-title">{guide.title}</h2>
            <p>{guide.sub}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={L(isEn, '关闭新手指导', 'Close beginner guide')}><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="guide-body">
          <ol className="guide-steps" aria-label={L(isEn, '指导步骤', 'Guide steps')}>
            {guide.steps.map((item, i) => (
              <li key={item.key}>
                <button type="button" className={`guide-step-btn ${i === index ? 'active' : ''} ${i < index ? 'done' : ''}`} aria-current={i === index ? 'step' : undefined} onClick={() => setIndex(i)}>
                  <span>{i < index ? <Check size={13} aria-hidden="true" /> : i + 1}</span>
                  <strong>{item.title}</strong>
                </button>
              </li>
            ))}
          </ol>
          <div className="guide-panel">
            <span className="guide-step-count">{L(isEn, `步骤 ${index + 1} / ${total}`, `Step ${index + 1} of ${total}`)}</span>
            <h3>{step.title}</h3>
            <p className="guide-desc">{step.desc}</p>
            {step.tips?.length > 0 && <ul className="guide-tips">{step.tips.map(tip => <li key={tip}><Check size={14} aria-hidden="true" /><span>{tip}</span></li>)}</ul>}
            {step.page && onNavigate && (
              <button type="button" className="button button-secondary guide-go" onClick={() => onNavigate(step.page)}>
                {L(isEn, `前往${pageLabel[step.page] || ''}`, `Open ${pageLabel[step.page] || ''}`)}<ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="guide-foot">
          <span className="guide-progress-dots" aria-hidden="true">{guide.steps.map((s, i) => <i key={s.key} className={i === index ? 'active' : ''} />)}</span>
          <div className="guide-foot-actions">
            <button type="button" className="button button-secondary" disabled={index === 0} onClick={() => setIndex(i => Math.max(0, i - 1))}><ChevronLeft size={15} aria-hidden="true" />{L(isEn, '上一步', 'Back')}</button>
            {index < total - 1
              ? <button type="button" className="button button-primary" onClick={() => setIndex(i => Math.min(total - 1, i + 1))}>{L(isEn, '下一步', 'Next')}<ChevronRight size={15} aria-hidden="true" /></button>
              : <button type="button" className="button button-primary" onClick={onClose}><Check size={15} aria-hidden="true" />{L(isEn, '开始使用', 'Get started')}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * 角色化空状态引导（首次登录空白页）
 * ============================================================ */
export function getEmptyGuide(key, isEn) {
  if (key === 'adminOpenMic') {
    return {
      icon: Compass,
      eyebrow: L(isEn, '开放麦 · 管理员', 'Open Mic · Admin'),
      title: L(isEn, '三步开启第一场开放麦', 'Launch your first Open Mic in three steps'),
      desc: L(isEn, '先把活动、名单和评委准备好，学生就能自助签到，评委就能在线打分。', 'Set up the event, roster and judges — then students can check in and judges can score.'),
      steps: [
        { title: L(isEn, '创建活动并填写时间地点', 'Create the event'), desc: L(isEn, '点击上方「新建活动」填写名称、日期与地点；状态可先保持「筹备中」。', 'Use New event above to set title, date and venue. Keep it as Draft if not ready.') },
        { title: L(isEn, '导入学生名单与评委', 'Import roster & judges'), desc: L(isEn, '在「名单与签到」批量粘贴或逐个添加学生；在「评委」添加飞书邮箱或团队成员。', 'Bulk paste or add students in Roster, and add judges by Feishu email or team member.') },
        { title: L(isEn, '开放活动并展示签到码', 'Go live & share the QR code'), desc: L(isEn, '把活动状态改为「进行中」后即可签到与评分；点「签到二维码」可保存海报供现场扫码。', 'Switch status to Live to open check-in and scoring; download the QR code for on-site use.') },
      ],
    };
  }
  if (key === 'judgeRoster') {
    return {
      icon: ShieldCheck,
      eyebrow: L(isEn, '开放麦 · 评委', 'Open Mic · Judge'),
      title: L(isEn, '本场活动还没有学生名单', 'No students on this event yet'),
      desc: L(isEn, '管理员导入名单后会自动出现在左侧；你也可以稍后刷新查看。', 'Students appear on the left once an admin imports them. Refresh again in a moment.'),
      steps: [
        { title: L(isEn, '确认右上角活动选择正确', 'Check the selected event'), desc: L(isEn, '如有多场活动，可在右上角下拉切换。', 'If there are several events, switch from the selector in the top right.') },
        { title: L(isEn, '等待管理员导入名单', 'Wait for the roster'), desc: L(isEn, '名单与签到状态会实时同步到评委台。', 'Roster and check-in status sync to the judge console automatically.') },
        { title: L(isEn, '点击「刷新」重试', 'Tap Refresh to retry'), desc: L(isEn, '也可以先点「开启新手指导」了解评审流程。', 'Or open the beginner guide to preview the judging flow.') },
      ],
    };
  }
  if (key === 'judge') {
    return {
      icon: ShieldCheck,
      eyebrow: L(isEn, '开放麦 · 评委', 'Open Mic · Judge'),
      title: L(isEn, '评委台已就绪，等待活动发布', 'Your judge console is ready'),
      desc: L(isEn, '管理员创建活动并导入学生名单后，学生信息、签到状态与在线打分会自动出现在这里。', 'Once an admin creates an event and imports students, profiles, check-in status and scoring appear here.'),
      steps: [
        { title: L(isEn, '确认飞书账号已在评委名单', 'Confirm your Feishu account is on the judge list'), desc: L(isEn, '如提示无权限，请联系管理员把你的飞书邮箱加入「开放麦管理 → 评委」。', 'If access is denied, ask an admin to add your Feishu email under Open Mic Admin → Judges.') },
        { title: L(isEn, '签到状态自动同步', 'Check-in status syncs automatically'), desc: L(isEn, '活动进行中，学生签到后名单状态每 10 秒刷新一次。', 'During a live event, check-in status refreshes every 10 seconds.') },
        { title: L(isEn, '阅读背景并在线打分', 'Read backgrounds & score online'), desc: L(isEn, '选择学生后可查看演讲主题与背景资料，按评分标准逐项打分并可先保存草稿。', 'Pick a student to read the topic and background, score each dimension and save a draft first if needed.') },
      ],
    };
  }
  if (key === 'leader') {
    return {
      icon: Sparkles,
      eyebrow: L(isEn, '团队组长', 'Team Lead'),
      title: L(isEn, '欢迎回来，开始带领你的小组', 'Welcome — let’s get your team going'),
      desc: L(isEn, '你的小组还没有任务与积分记录。按下面三步开始，成员的工作台也会跟着活跃起来。', 'Your team has no tasks or points yet. Follow these three steps to get things moving.'),
      steps: [
        { title: L(isEn, '查看并确认小组成员', 'Check your team members'), desc: L(isEn, '在「团队」中确认成员归属；不对可在「成员管理」调整。', 'Verify member assignments in Teams; admins can adjust in Members.'), cta: L(isEn, '查看团队', 'View teams'), page: 'teams' },
        { title: L(isEn, '创建第一项任务', 'Create the first task'), desc: L(isEn, '在「任务」中拆解工作并指定负责人，成员完成后自动记积分。', 'Break down work in Tasks and assign owners; completed tasks credit points.'), cta: L(isEn, '前往任务', 'Open tasks'), page: 'tasks' },
        { title: L(isEn, '填写本月月报', 'File this month’s report'), desc: L(isEn, '在「月报」填写本组工作与成员参与情况，管理员审核后积分入账。', 'File your team’s work and participation in Reports; points credit after approval.'), cta: L(isEn, '填写月报', 'Open reports'), page: 'reports' },
      ],
    };
  }
  if (key === 'admin') {
    return {
      icon: Compass,
      eyebrow: L(isEn, '管理员', 'Admin'),
      title: L(isEn, '欢迎使用 Team Hub，先把组织搭起来', 'Welcome, admin — let’s set up your workspace'),
      desc: L(isEn, '目前还没有团队数据。完成下面三步后，成员登录就能看到自己的任务、活动与积分。', 'There is no team data yet. Finish these three steps so members see their tasks, events and points on login.'),
      steps: [
        { title: L(isEn, '添加成员与团队', 'Add members and teams'), desc: L(isEn, '在「成员管理」逐个添加、CSV 导入或同步飞书通讯录，再到「团队管理」分组并指定组长。', 'Add members one by one, import CSV or sync Feishu in Members, then set up teams and leads.'), cta: L(isEn, '前往成员管理', 'Open members'), page: 'members' },
        { title: L(isEn, '发布第一项任务', 'Publish the first task'), desc: L(isEn, '创建任务并指定负责人，成员完成即可按积分规则自动入账。', 'Create a task with an owner; completion credits points by the rules.'), cta: L(isEn, '新建任务', 'Create a task'), page: 'tasks' },
        { title: L(isEn, '配置开放麦与规则', 'Set up Open Mic and rules'), desc: L(isEn, '在「开放麦管理」创建活动、导入名单与评委；在「系统设置」调整积分规则与通知。', 'Create events, rosters and judges in Open Mic Admin; tune points rules and notifications in Settings.'), cta: L(isEn, '开放麦管理', 'Open Mic Admin'), page: 'openmicAdmin' },
      ],
    };
  }
  return {
    icon: Sparkles,
    eyebrow: L(isEn, '普通成员', 'Member'),
    title: L(isEn, '欢迎加入 TEDxZizhuPark 策展团队', 'Welcome to the TEDxZizhuPark curation team'),
    desc: L(isEn, '你的工作台现在还是空的，这是正常的。组长分配任务或你报名活动后，这里会自动出现内容。可以从这几步开始：', 'Your dashboard is empty for now — that is expected. Content appears once a lead assigns tasks or you join events. Start here:'),
    steps: [
      { title: L(isEn, '浏览并报名活动', 'Browse & join events'), desc: L(isEn, '在「活动」查看近期活动并报名；现场打开签到页，输入手机号后四位完成签到。', 'See upcoming events and sign up. On site, check in with the last four digits of your phone.'), cta: L(isEn, '浏览活动', 'Browse events'), page: 'events' },
      { title: L(isEn, '认识你的团队', 'Meet your team'), desc: L(isEn, '在「团队」查看所在小组的成员与分工，有问题可以直接联系组长。', 'See your team members and roles in Teams, and reach out to your lead.'), cta: L(isEn, '查看团队', 'View teams'), page: 'teams' },
      { title: L(isEn, '了解积分与贡献', 'Understand points'), desc: L(isEn, '完成任务或月报审核通过后积分会自动入账，可在「我的积分」查看来源与申诉。', 'Points are credited after tasks or approved reports; review sources and appeals in My Points.'), cta: L(isEn, '我的积分', 'My points'), page: 'myPoints' },
    ],
  };
}

export function RoleEmptyGuide({ guideKey = 'member', isEn, onNavigate, variant = 'full', extraAction = null }) {
  const data = getEmptyGuide(guideKey, isEn);
  const Icon = data.icon || Sparkles;
  return (
    <section className={`card role-empty-guide ${variant === 'compact' ? 'compact' : ''}`}>
      <span className="role-empty-icon" aria-hidden="true"><Icon size={variant === 'compact' ? 20 : 24} /></span>
      <div className="role-empty-copy">
        <span className="role-empty-eyebrow">{data.eyebrow}</span>
        <h2>{data.title}</h2>
        <p>{data.desc}</p>
      </div>
      <ol className="role-empty-steps">
        {data.steps.map((step, i) => (
          <li key={step.title}>
            <span className="role-empty-num" aria-hidden="true">{i + 1}</span>
            <div>
              <strong>{step.title}</strong>
              <p>{step.desc}</p>
              {step.page && onNavigate && (
                <button type="button" className="role-empty-link" onClick={() => onNavigate(step.page)}>{step.cta || L(isEn, '前往', 'Open')}<ArrowRight size={13} aria-hidden="true" /></button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="role-empty-actions">
        <button type="button" className="button button-secondary" onClick={() => openGuide(guideKey === 'adminOpenMic' ? 'openmic' : guideKey === 'judgeRoster' ? 'roster' : '')}>
          <Compass size={15} aria-hidden="true" />{L(isEn, '开启新手指导', 'Start beginner guide')}
        </button>
        {extraAction}
      </div>
    </section>
  );
}

