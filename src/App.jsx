import React, { useContext, useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import {
  LayoutDashboard, Coins, FileText, CheckSquare, UsersRound, UserRound,
  BarChart3, Settings, Search, Bell, ChevronDown, ChevronRight, Plus, MessageSquare,
  Download, ArrowUpRight, ArrowDownRight, CalendarDays, Clock3, CircleCheck,
  CircleAlert, MoreHorizontal, Menu, X, Target, TrendingUp, Sparkles,
  ClipboardCheck, Send, Save, Filter, List, LayoutGrid, Paperclip, Link2,
  MessageSquareText, History, ShieldCheck, LogOut, Check,
  UserPlus, Users, BriefcaseBusiness, Activity, Award, Star, SlidersHorizontal,
  ChevronLeft, Eye, Pencil, RotateCcw, Info, ExternalLink, Copy, CheckCircle2,
  FileSpreadsheet, Upload, Trash2, LockKeyhole, Database, Palette, Globe2, RefreshCw, Mic, QrCode, WifiOff,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
// recharts 体积大（400KB+），按需懒加载，主包不再包含，首屏更快。
// 每个图表组件单独 lazy，用到哪个才加载哪个（共用一个 charts chunk）。
const Charts = {
  TrendChart: lazy(() => import('./charts').then(m => ({ default: m.TrendChart }))),
  TeamBarChart: lazy(() => import('./charts').then(m => ({ default: m.TeamBarChart }))),
  PointsPieChart: lazy(() => import('./charts').then(m => ({ default: m.PointsPieChart }))),
  TeamWorkloadChart: lazy(() => import('./charts').then(m => ({ default: m.TeamWorkloadChart }))),
};
import { teams as initialTeams, members as initialMembers, initialTasks, initialReports, pointTransactions, reserveVolunteers } from './data';
import { fetchTable, syncTable, saveRow, fetchSettings, saveSettings, fetchAppSetting, saveAppSetting, removeRow, pingCloud, setAppwriteSession, subscribeApiEvents, reportApiError, APPWRITE_ENDPOINT, APPWRITE_PROJECT, DB } from './api';
import { useDialogA11y } from './a11y';
import { AccessibilityPage, A11yButton } from './accessibility';
import { HelpCenterPage, HelpStatusBoard, RiskNoticeModal } from './help';
import { OnboardingGuide, GuideButton, RoleEmptyGuide, GUIDE_EVENT, guideSeenKey, readSidebarCollapsed, writeSidebarCollapsed } from './onboarding';
import HallOfHonor, { HallAdmin } from './hall';
import { OpenMicCheckinPage, OpenMicJudgePage, OpenMicAdminPage, OpenMicJudgeShell } from './openmic';
import { EventsPage, CheckInPage } from './events';
import { CsvImportPanel, AuditPanel } from './admin';
import Changelog from './Changelog';
import { notifyPerson } from './inbox';
import { AppealSheet, MyAppeals, AppealsQueue, APPEAL_HANDLER } from './appeals';
import YearReport from './YearReport';
import MemberMultiPicker from './MemberMultiPicker';
import LegalDocModal from './LegalDocs';
import { computeRulePoints, TASK_ACTION } from './rules';
import { logAudit } from './audit';
import './hall.css';
import { getCurrentUser, signIn, signOut, updateMyPrefs, roleLabel } from './auth';
import FeishuSettings from './FeishuSettings';
import { getFeishuSession, logoutFeishu, notifyFeishu, feishuSync, feishuSyncMember, feishuOrgSnapshot, feishuRemindLeaders } from './feishu';

const statusTone = {
  '已通过': 'green', '已入账': 'green', '已完成': 'green', '活跃': 'green', '正常': 'blue',
  '审核中': 'amber', '待审核': 'amber', '进行中': 'blue', '重要': 'red', '特别贡献': 'purple',
  '待修改': 'red', '填写中': 'gray', '未开始': 'gray', '暂未参与': 'gray', '低频': 'amber',
  '任务贡献': 'blue', '基础参与': 'green', '组织贡献': 'amber', '暂停': 'gray', '取消': 'gray'
};

const LanguageContext = React.createContext('zh');

const valueTranslations = {
  '已通过': 'Approved', '已入账': 'Credited', '已完成': 'Completed', '活跃': 'Active', '正常': 'Normal',
  '审核中': 'Under Review', '待审核': 'Pending Review', '进行中': 'In Progress', '重要': 'High', '特别贡献': 'Special Contribution',
  '待修改': 'Revision Needed', '填写中': 'Draft', '未开始': 'Not Started', '暂未参与': 'Not Participated', '低频': 'Low Frequency',
  '任务贡献': 'Task Contribution', '基础参与': 'Basic Participation', '组织贡献': 'Organizational Contribution', '社区贡献': 'Community Contribution',
  '暂停': 'Paused', '取消': 'Cancelled', '普通': 'Regular', '组长': 'Team Lead', '副组长': 'Deputy Lead', '成员': 'Member'
};

const displayValue = (value, language) => language === 'en' ? (valueTranslations[value] || value) : value;

const dictionaries = {
  zh: {
    workspace: '工作台', operations: '团队运营', management: '组织管理', dataPoints: '数据与积分',
    dashboard: '首页', myPoints: '我的积分', reports: '月度报告', tasks: '任务管理', teams: '团队管理', members: '成员管理',
    pointsManagement: '积分管理', analytics: '数据分析', settings: '系统设置',
    dashboardTitle: '年度驾驶舱', dashboardSubtitle: '总览组织运行状态与团队贡献',
    myPointsTitle: '我的积分', myPointsSubtitle: '每一份付出，都值得被看见',
    reportsTitle: '月度报告', reportsSubtitle: '记录团队每月的工作与成长',
    tasksTitle: '任务管理', tasksSubtitle: '让每一项工作清晰可追踪',
    events: '活动与签到', eventsTitle: '活动与签到', eventsSubtitle: '报名、扫码签到与现场执行，一页管完',
    teamsTitle: '团队管理', teamsSubtitle: '协作，让好想法发生',
    membersTitle: '成员管理', membersSubtitle: '认识每一位共同创造的人',
    pointsManagementTitle: '积分管理', pointsManagementSubtitle: '让贡献被量化、被认可',
    analyticsTitle: '数据分析', analyticsSubtitle: '从数据中理解组织运行状态',
    updatesTitle: '更新说明', updatesSubtitle: '每次上线做了什么，以及下一批想做什么',
    settingsTitle: '系统设置', settingsSubtitle: '管理年度、规则与偏好',
    hallAdminTitle: '纪念馆管理', hallAdminSubtitle: '维护历届主题、资料来源与公开授权', hallGroup: '十周年', hallHome: '纪念馆首页', hallAdminNav: '纪念馆管理',
    openmicGroup: '开放麦', openmicJudge: '评委台', openmicAdmin: '开放麦管理', openmicCheckin: '签到页',
    openmicJudgeTitle: '开放麦评委台', openmicJudgeSubtitle: '查看入选学生名单、签到状态与背景资料，在线完成评分',
    openmicAdminTitle: '开放麦管理', openmicAdminSubtitle: '管理活动、学生名单、评委与评分标准',
    year2026: '2026 年度', searchPlaceholder: '搜索成员、任务或团队…', newTask: '新建任务',
    switchRole: '切换演示角色', signOut: '退出登录',
    roleAdmin: '管理员', roleLeader: '团队组长', roleMember: '普通成员',
    notifications: '通知', markAllRead: '全部已读', viewAllNotifications: '查看全部通知',
    member: '成员', task: '任务', team: '团队', noResults: '没有找到相关内容',
    footerTagline: '让每一次贡献都被看见', exportData: '导出数据', exportReports: '导出月报', exportList: '导出名单',
    fillMonthlyReport: '填写本月月报', remindLeaders: '提醒未提交组长', importTasks: '导入任务', addMember: '添加成员',
    adjustPoints: '调整积分', ruleSettings: '积分规则设置', exportReport: '导出分析报告', saveChanges: '保存更改',
    goodMorning: '早上好', goodMorningSub: '继续让好想法发生。',
    reportingOpen: '11 月团队月报填报中', daysLeft: '距截止还有 6 天', submissionProgress: '提交进度', viewReports: '查看月报',
    annualPoints: '年度累计积分', activeMembers: '当前有效成员', monthlyTasks: '本月团队任务', monthlyActiveMembers: '本月活跃成员',
    teamOverview: '团队工作概览', teamOverviewSub: '各团队 11 月工作进展', viewAll: '查看全部', allTeams: '全部团队', pendingReview: '待审核', revisionNeeded: '待修改',
    reportProgress: '月报提交进度', submitted: '已提交', approved: '已通过', underReview: '审核中', notSubmitted: '未提交', manageAllReports: '管理全部月报',
    orgTrend: '组织工作趋势', orgTrendSub: '2026 年月度组织运行数据', workload: '工作量', activePeople: '活跃成员', annualLeaderboard: '年度贡献榜',
    leaderboardSub: '积分是记录，不是唯一评价', allRankings: '全部排名', myRank: '我的排名', viewMyPoints: '查看我的积分',
    recentActivity: '最近动态', recentActivitySub: '团队里正在发生的新鲜事', allActivity: '全部动态',
    all: '全部', reportCycle: '2026 年 11 月填报周期', reportPeriod: '填报时间：11月1日 — 11月15日 23:59', daysUntilDeadline: '距离截止',
    pendingReports: '待审核月报', approvedReports: '已通过', teamWorkload: '团队累计工作量', suggestedPoints: '本月建议积分',
    reportTeam: '团队月报', leader: '组长', submittedAt: '提交时间', taskCount: '任务数', workloadShort: '工作量', participatingMembers: '参与成员', status: '状态', actions: '操作',
    review: '去审核', view: '查看', continueEditing: '继续填写', startFilling: '开始填写',
    allTasks: '全部任务', searchTasks: '搜索任务名称、负责人…', taskName: '任务名称', assignedTeam: '所属团队', collaborators: '参与成员', dueDate: '截止日期', priority: '优先级', progress: '进度',
    createTask: '创建任务', cancel: '取消', close: '关闭', saveDraft: '保存草稿', previous: '上一步', next: '下一步', submitReport: '确认提交月报',
    teamDirectorySub: '4 个职能团队，共同让值得传播的想法发生。', manageTeamsMembers: '管理团队与成员', teamCount: '团队总数', teamMembers: '团队成员',
    memberDirectorySub: '建立组织统一成员档案，沉淀每一份长期贡献。', memberCount: '当前有效成员', participationRate: '本月成员参与率', alumniProfiles: '历届成员档案',
    allMembers: '全部成员', searchMembers: '搜索姓名或团队…', role: '职务', joinedAt: '加入时间', annualTasks: '本年度任务', points: '年度积分', participationStatus: '参与状态',
    exportContribution: '导出贡献记录', pointsStructure: '年度积分构成', pointsStructureSub: '每一类贡献都被清晰记录', myAnnualContribution: '我的年度贡献', myAnnualContributionSub: '2026 年参与概览',
    completedTasks: '完成任务', attendedActivities: '参与活动', crossTeamCollaboration: '跨组协作', specialContributions: '特别贡献', viewContributionReport: '查看个人年度贡献报告', pointsDetails: '积分明细', pointsDetailsSub: '所有积分均有明确来源与审核记录',
    pointsSource: '积分来源', pointsType: '积分类型', time: '时间', reviewStatus: '审核状态',
    annualDistributed: '年度累计发放', monthlyDistributed: '本月已发放', pointsPendingReview: '待审核积分', averageAnnualPoints: '人均年度积分',
    pointTransactions: '积分流水', pointsRules: '积分规则', leaderboard: '排行榜', contributionAction: '贡献行为', defaultPoints: '默认积分', scoringUnit: '计分单位', enabled: '是否启用',
    participationRateAnnual: '年度组织参与率', annualResults: '年度累计工作成果', teamComparison: '团队贡献对比', teamComparisonSub: '2026 年各团队数据表现', teamPoints: '团队积分',
    pointsDistribution: '积分贡献分布', pointsDistributionSub: '按积分类型统计', annualSummary: '年度组织摘要', annualSummarySub: '核心运营指标一览',
    generalSettings: '通用设置', notificationSettings: '通知设置', rolePermissions: '角色与权限', dataBackup: '数据与备份',
    organizationYear: '年度与组织信息', organizationYearSub: '设置当前工作年度和组织基础信息', featurePreferences: '功能偏好', featurePreferencesSub: '根据组织习惯调整平台行为', inAppNotifications: '站内通知', inAppNotificationsSub: '选择你希望接收的组织动态',
    languageSwitched: '界面语言已切换',
    signInTitle: '登录 Team Hub', signInSubtitle: '使用团队管理组统一开通的账号进入工作台。',
    signInEmail: '邮箱地址', signInPassword: '登录密码', signInSubmit: '登录 Team Hub', signInLoading: '正在验证…',
    signInError: '邮箱或密码不正确，请重试。', signInHelp: '无法登录？请联系团队管理组重置账号。',
    signInBrand: '让每一次参与，都被看见。', signInBrandSub: '年度团队运营 · 成员贡献记录 · 内部积分管理',
    signInRemember: '记住此设备', signInSecure: '账号由组织统一开通，登录后即可访问对应权限的工作台。',
    greetingTitle: '个性化问候语', greetingSub: '设置登录后首页的欢迎文案，所有成员账号自动生效',
    greetingOrgZh: '组织默认文案（中文）', greetingOrgEn: '组织默认文案（English）',
    greetingPersonal: '我的专属文案（可选）', greetingPersonalHint: '留空则使用组织默认文案',
    greetingPlaceholders: '可使用变量：{name} 成员姓名 · {time} 按时段的问候（早上好 / 下午好 / 晚上好）',
    greetingPreview: '实时预览', greetingSave: '保存问候语', greetingSaved: '问候语已保存，首页已更新',
    greetingReset: '恢复默认', greetingAutoNote: '新开通的账号无需额外配置，登录后会自动显示其姓名。',
    accountTitle: '账号与访问', accountSub: '当前登录账号及权限信息',
    accountEmail: '登录邮箱', accountRole: '系统角色', accountTeam: '所属团队',
    accountProvision: '成员账号由管理员在 Appwrite Auth 中开通；开通后成员使用邮箱与初始密码登录，即可自动访问对应权限的页面。',
    greetingDynamicSub: '每一次参与，都值得被记录。'
  },
  en: {
    workspace: 'Workspace', operations: 'Team Operations', management: 'Organization', dataPoints: 'Data & points',
    dashboard: 'Dashboard', myPoints: 'My Points', reports: 'Monthly Reports', tasks: 'Tasks', teams: 'Teams', members: 'Members',
    pointsManagement: 'Points', analytics: 'Analytics', settings: 'Settings',
    dashboardTitle: 'Annual Dashboard', dashboardSubtitle: 'A clear view of organizational health and team contributions',
    myPointsTitle: 'My Points', myPointsSubtitle: 'Every contribution deserves to be seen',
    reportsTitle: 'Monthly Reports', reportsSubtitle: 'A monthly record of team work and growth',
    tasksTitle: 'Tasks', tasksSubtitle: 'Track every collaboration from idea to delivery',
    events: 'Events', eventsTitle: 'Events & check-in', eventsSubtitle: 'Sign-ups, QR check-in and on-site execution',
    teamsTitle: 'Teams', teamsSubtitle: 'Collaboration is where good ideas happen',
    membersTitle: 'Members', membersSubtitle: 'Meet the people creating together',
    pointsManagementTitle: 'Points Management', pointsManagementSubtitle: 'Make contributions measurable and recognized',
    analyticsTitle: 'Analytics', analyticsSubtitle: 'Understand how the organization runs through data',
    updatesTitle: 'What’s new', updatesSubtitle: 'Every release, plus what we should build next',
    settingsTitle: 'Settings', settingsSubtitle: 'Manage year, rules, and preferences',
    hallAdminTitle: 'Hall of Honor Admin', hallAdminSubtitle: 'Maintain editions, sources and publication consent', hallGroup: 'Anniversary', hallHome: 'Hall of Honor', hallAdminNav: 'Hall Admin',
    openmicGroup: 'Open Mic', openmicJudge: 'Judge Console', openmicAdmin: 'Open Mic Admin', openmicCheckin: 'Check-in page',
    openmicJudgeTitle: 'Open Mic Judge Console', openmicJudgeSubtitle: 'Review selected students, check-in status and background, and score online',
    openmicAdminTitle: 'Open Mic Admin', openmicAdminSubtitle: 'Manage events, students, judges and scoring rubric',
    year2026: 'Year 2026', searchPlaceholder: 'Search members, tasks, or teams…', newTask: 'New Task',
    switchRole: 'Switch demo role', signOut: 'Sign out',
    roleAdmin: 'Admin', roleLeader: 'Team Lead', roleMember: 'Member',
    notifications: 'Notifications', markAllRead: 'Mark all read', viewAllNotifications: 'View all notifications',
    member: 'Member', task: 'Task', team: 'Team', noResults: 'No matching results',
    footerTagline: 'Every contribution deserves to be seen', exportData: 'Export Data', exportReports: 'Export Reports', exportList: 'Export List',
    fillMonthlyReport: 'Fill Monthly Report', remindLeaders: 'Remind Team Leads', importTasks: 'Import Tasks', addMember: 'Add Member',
    adjustPoints: 'Adjust Points', ruleSettings: 'Points Rules', exportReport: 'Export Report', saveChanges: 'Save Changes',
    goodMorning: 'Good morning, Zhixia.', goodMorningSub: 'Monday, November 9 · A new week to keep great ideas moving.',
    reportingOpen: 'November team reports are open', daysLeft: '6 days until deadline', submissionProgress: 'Submission Progress', viewReports: 'View Reports',
    annualPoints: 'Annual Points', activeMembers: 'Active Members', monthlyTasks: 'Monthly Tasks', monthlyActiveMembers: 'Active Members This Month',
    teamOverview: 'Team Overview', teamOverviewSub: 'November progress by team', viewAll: 'View All', allTeams: 'All Teams', pendingReview: 'Pending', revisionNeeded: 'Needs Revision',
    reportProgress: 'Report Submission', submitted: 'Submitted', approved: 'Approved', underReview: 'Under Review', notSubmitted: 'Not Submitted', manageAllReports: 'Manage All Reports',
    orgTrend: 'Organizational Trends', orgTrendSub: 'Monthly operating data for 2026', workload: 'Workload', activePeople: 'Active Members', annualLeaderboard: 'Annual Contributors',
    leaderboardSub: 'Points record contribution, not total value', allRankings: 'All Rankings', myRank: 'My Rank', viewMyPoints: 'View My Points',
    recentActivity: 'Recent Activity', recentActivitySub: 'What is happening across teams', allActivity: 'All Activity',
    all: 'All', reportCycle: 'November 2026 Reporting Cycle', reportPeriod: 'Reporting period: Nov 1 — Nov 15, 11:59 PM', daysUntilDeadline: 'Days Until Deadline',
    pendingReports: 'Pending Reports', approvedReports: 'Approved', teamWorkload: 'Team Workload', suggestedPoints: 'Suggested Points',
    reportTeam: 'Team Report', leader: 'Lead', submittedAt: 'Submitted At', taskCount: 'Tasks', workloadShort: 'Workload', participatingMembers: 'Members', status: 'Status', actions: 'Actions',
    review: 'Review', view: 'View', continueEditing: 'Continue', startFilling: 'Start',
    allTasks: 'All Tasks', searchTasks: 'Search task or owner…', taskName: 'Task', assignedTeam: 'Team', collaborators: 'Collaborators', dueDate: 'Due Date', priority: 'Priority', progress: 'Progress',
    createTask: 'Create Task', cancel: 'Cancel', close: 'Close', saveDraft: 'Save Draft', previous: 'Previous', next: 'Next', submitReport: 'Submit Report',
    teamDirectorySub: 'Four functional teams bringing ideas worth spreading to life.', manageTeamsMembers: 'Manage Teams & Members', teamCount: 'Total Teams', teamMembers: 'Team Members',
    memberDirectorySub: 'Build a unified member directory and preserve long-term contributions.', memberCount: 'Active Members', participationRate: 'Participation This Month', alumniProfiles: 'Alumni Profiles',
    allMembers: 'All Members', searchMembers: 'Search name or team…', role: 'Role', joinedAt: 'Joined', annualTasks: 'Tasks This Year', points: 'Annual Points', participationStatus: 'Status',
    exportContribution: 'Export Contribution', pointsStructure: 'Annual Points Breakdown', pointsStructureSub: 'Every type of contribution is clearly recorded', myAnnualContribution: 'My Annual Contribution', myAnnualContributionSub: '2026 participation overview',
    completedTasks: 'Tasks Completed', attendedActivities: 'Activities Attended', crossTeamCollaboration: 'Cross-team Work', specialContributions: 'Special Contributions', viewContributionReport: 'View Annual Contribution Report', pointsDetails: 'Points Details', pointsDetailsSub: 'Every point has a source and review record',
    pointsSource: 'Source', pointsType: 'Type', time: 'Time', reviewStatus: 'Review Status',
    annualDistributed: 'Distributed This Year', monthlyDistributed: 'Distributed This Month', pointsPendingReview: 'Points Pending Review', averageAnnualPoints: 'Average Annual Points',
    pointTransactions: 'Transactions', pointsRules: 'Points Rules', leaderboard: 'Leaderboard', contributionAction: 'Contribution Action', defaultPoints: 'Default Points', scoringUnit: 'Unit', enabled: 'Enabled',
    participationRateAnnual: 'Annual Participation Rate', annualResults: 'Annual Deliverables', teamComparison: 'Team Contribution Comparison', teamComparisonSub: '2026 performance by team', teamPoints: 'Team Points',
    pointsDistribution: 'Points Distribution', pointsDistributionSub: 'By contribution type', annualSummary: 'Annual Summary', annualSummarySub: 'Key organizational metrics',
    generalSettings: 'General', notificationSettings: 'Notifications', rolePermissions: 'Roles & Permissions', dataBackup: 'Data & Backup',
    organizationYear: 'Year & Organization', organizationYearSub: 'Set the working year and organization details', featurePreferences: 'Feature Preferences', featurePreferencesSub: 'Adjust platform behavior to fit your team', inAppNotifications: 'In-app Notifications', inAppNotificationsSub: 'Choose the organizational updates you receive',
    languageSwitched: 'Interface language updated',
    signInTitle: 'Sign in to Team Hub', signInSubtitle: 'Use the account issued by the team leads.',
    signInEmail: 'Email address', signInPassword: 'Password', signInSubmit: 'Sign in to Team Hub', signInLoading: 'Verifying…',
    signInError: 'Incorrect email or password. Please try again.', signInHelp: 'Trouble signing in? Ask the Team Management Group to reset your account.',
    signInBrand: 'Every contribution deserves to be seen.', signInBrandSub: 'Annual operations · Contribution records · Internal points',
    signInRemember: 'Remember this device', signInSecure: 'Accounts are provisioned by the organization. Your workspace opens with the right permissions after sign-in.',
    greetingTitle: 'Personalized Greeting', greetingSub: 'Customize the welcome message shown on the home page for all provisioned accounts',
    greetingOrgZh: 'Organization default (Chinese)', greetingOrgEn: 'Organization default (English)',
    greetingPersonal: 'My personal greeting (optional)', greetingPersonalHint: 'Leave blank to use the organization default',
    greetingPlaceholders: 'Variables: {name} member name · {time} time-of-day greeting',
    greetingPreview: 'Live preview', greetingSave: 'Save greeting', greetingSaved: 'Greeting saved and home page updated',
    greetingReset: 'Restore default', greetingAutoNote: 'Newly provisioned accounts need no setup — their name appears automatically.',
    accountTitle: 'Account & Access', accountSub: 'Current account and permissions',
    accountEmail: 'Email', accountRole: 'Role', accountTeam: 'Team',
    accountProvision: 'Member accounts are provisioned by an admin in Appwrite Auth. Once created, members sign in with their email and initial password and automatically see the pages their role allows.',
    greetingDynamicSub: 'Every contribution deserves to be recorded.'
  }
};

/** 年度大会倒计时：数字按本地日期差计算，当天显示「今天」，过期显示「已办」。 */
function EventCountdown({ isEn, date = new Date() }) {
  const eventDate = new Date(ANNUAL_EVENT.year, ANNUAL_EVENT.month - 1, ANNUAL_EVENT.day);
  const days = Math.round((eventDate - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / 86400000);
  const figure = days > 0 ? String(days) : days === 0 ? (isEn ? 'Today' : '今天') : (isEn ? 'Done' : '已办');
  const unit = days > 0 ? (isEn ? 'days' : '天') : '';
  return <div className="event-countdown" title={isEn ? `${days} days to the 10th annual conference` : `距第 10 届年度大会还有 ${days} 天`}>
    <div className="event-countdown-copy">
      <span className="event-countdown-kicker"><i className="cue" />{isEn ? 'TEDxZizhuPark 10th Annual Conference' : 'TEDxZizhuPark 第 10 届年度大会'}</span>
      <small>{isEn ? 'April 25, 2027' : '2027 年 4 月 25 日'}</small>
    </div>
    <div className="event-countdown-figure"><strong>{figure}</strong>{unit ? <small>{unit}</small> : null}</div>
  </div>;
}

/** 年度大会：首页倒计时以此为准（2027 年为第 10 届）。 */
const ANNUAL_EVENT = { date: '2027-04-25', month: 4, day: 25, year: 2027 };

/** 年度切换的可选项：当前只有 2026；新增赛季时在此追加。 */
const YEAR_OPTIONS = [2026];

/** 页面 ↔ 路径：每个界面都有独立 URL，可直接分享、刷新、前进后退。 */
const PAGE_PATHS = {
  dashboard: '/',
  myPoints: '/my-points',
  reports: '/reports',
  tasks: '/tasks',
  teams: '/teams',
  members: '/members',
  pointsManagement: '/points',
  analytics: '/analytics',
  events: '/events',
  updates: '/updates',
  settings: '/settings',
  hallAdmin: '/hall-admin',
  openmicJudge: '/openmic-judge',
  openmicAdmin: '/openmic-admin',
};

const PATH_TO_PAGE = Object.fromEntries(Object.entries(PAGE_PATHS).map(([page, path]) => [path, page]));

/** 从当前地址解析页面，未知路径返回 null（调用方会回落到首页并纠正 URL）。 */
function pageFromPath(pathname = window.location.pathname) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[clean] || null;
}

const ROLE_PAGES = {
  admin: ['dashboard', 'myPoints', 'reports', 'tasks', 'events', 'teams', 'members', 'pointsManagement', 'analytics', 'updates', 'settings', 'hallAdmin', 'openmicJudge', 'openmicAdmin'],
  leader: ['dashboard', 'myPoints', 'reports', 'tasks', 'events', 'teams', 'members', 'pointsManagement', 'analytics', 'updates', 'settings'],
  member: ['dashboard', 'myPoints', 'events', 'teams', 'updates', 'settings'],
};

const getPageMeta = t => ({
  dashboard: [t('dashboardTitle'), t('dashboardSubtitle')],
  myPoints: [t('myPointsTitle'), t('myPointsSubtitle')],
  reports: [t('reportsTitle'), t('reportsSubtitle')],
  tasks: [t('tasksTitle'), t('tasksSubtitle')],
  events: [t('eventsTitle'), t('eventsSubtitle')],
  teams: [t('teamsTitle'), t('teamsSubtitle')],
  members: [t('membersTitle'), t('membersSubtitle')],
  pointsManagement: [t('pointsManagementTitle'), t('pointsManagementSubtitle')],
  analytics: [t('analyticsTitle'), t('analyticsSubtitle')],
  updates: [t('updatesTitle'), t('updatesSubtitle')],
  settings: [t('settingsTitle'), t('settingsSubtitle')],
  hallAdmin: [t('hallAdminTitle'), t('hallAdminSubtitle')],
  openmicJudge: [t('openmicJudgeTitle'), t('openmicJudgeSubtitle')],
  openmicAdmin: [t('openmicAdminTitle'), t('openmicAdminSubtitle')],
});

const getNavGroups = t => [
  { label: t('workspace'), items: [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { id: 'myPoints', label: t('myPoints'), icon: Coins },
  ]},
  { label: t('operations'), items: [
    { id: 'reports', label: t('reports'), icon: FileText, badge: 3 },
    { id: 'tasks', label: t('tasks'), icon: CheckSquare },
    { id: 'events', label: t('events'), icon: CalendarDays },
  ]},
  { label: t('management'), items: [
    { id: 'teams', label: t('teams'), icon: UsersRound },
    { id: 'members', label: t('members'), icon: UserRound },
  ]},
  { label: t('dataPoints'), items: [
    { id: 'pointsManagement', label: t('pointsManagement'), icon: Award },
    { id: 'analytics', label: t('analytics'), icon: BarChart3 },
  ]},
];

function StatusBadge({ children, tone, dot = true }) {
  const language = useContext(LanguageContext);
  return <span className={`status-badge ${tone || statusTone[children] || 'gray'}`}>{dot && <i />}{displayValue(children, language)}</span>;
}

function Avatar({ name, src, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  const palette = ['#f3e3df', '#e5e9f4', '#e8eee7', '#f2eadc', '#ece5f2'];
  const color = palette[(name?.charCodeAt(0) || 0) % palette.length];
  return (
    <span className={`avatar avatar-${size} ${className}`} style={{ background: color }}>
      {src && !failed ? <img src={src} alt={name} onError={() => setFailed(true)} /> : (name || '?').slice(0, 1)}
    </span>
  );
}

/** 姓名归一化：去掉空格、间隔号、括号、连字符，便于匹配「付天一 / Bryan FU 付天一」这类写法差异。 */
const squashName = value => String(value || '').toLowerCase().replace(/[\s·.\-_()（）]/g, '');

/**
 * 把任务/流水里存的负责人字符串解析为成员档案。
 * 优先精确匹配，其次英文名，最后做归一化包含匹配（历史档案里常有同名旧记录，优先取有头像的在编成员）。
 */
function resolveMember(members = [], name = '') {
  const pool = (members || []).filter(Boolean);
  if (!name || !pool.length) return null;
  const exact = pool.find(m => m.name === name);
  if (exact) return exact;
  const target = squashName(name);
  if (!target) return null;
  const byEnglish = pool.find(m => squashName(m.english) && squashName(m.english) === target);
  if (byEnglish) return byEnglish;
  const partial = pool.filter(m => {
    const candidate = squashName(m.name);
    return candidate && (candidate === target || candidate.includes(target) || target.includes(candidate));
  });
  if (!partial.length) return null;
  return partial.find(m => m.avatar || m.avatar_240 || m.avatar_72) || partial[0];
}

function AvatarStack({ names, max = 3 }) {
  // 云端可空列（collaborators 未填时为 null）不能依赖默认参数，否则整页崩溃。
  const list = Array.isArray(names) ? names.filter(Boolean) : [];
  if (!list.length) return <span className="muted">—</span>;
  return <div className="avatar-stack">{list.slice(0, max).map((n, i) => <Avatar key={i} name={n} size="xs" />)}{list.length > max && <span className="avatar avatar-xs avatar-more">+{list.length - max}</span>}</div>;
}

function Button({ children, variant = 'primary', icon: Icon, className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{Icon && <Icon size={16} />}{children}</button>;
}

function PageTitle({ title, subtitle, actions }) {
  return <div className="page-title-row"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="page-actions">{actions}</div></div>;
}

function MiniStat({ label, value, suffix, note, trend }) {
  return <div className="metric-card">
    <div className="metric-top"><span>{label}</span></div>
    <div className="metric-value">{value}{suffix ? <small>{suffix}</small> : null}</div>
    {note || trend ? <div className="metric-note">{trend ? <span className={trend > 0 ? 'trend-up' : 'trend-down'}>{trend > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(trend)}%</span> : null}{note}</div> : null}
  </div>;
}

function EmptyState({ icon: Icon = Search, title, description, children }) {
  return <div className="empty-state"><span><Icon size={24} /></span><h3>{title}</h3><p>{description}</p>{children ? <div className="empty-state-actions">{children}</div> : null}</div>;
}

function Modal({ title, subtitle, children, onClose, size = 'md', footer }) {
  const dialogRef = useDialogA11y(onClose);
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby="app-modal-title" ref={dialogRef} tabIndex={-1}>
      <div className="modal-header"><div><h2 id="app-modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-button" onClick={onClose} aria-label="关闭弹窗 / Close dialog"><X size={20} /></button></div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  </div>;
}

function Field({ label, required, hint, children, full }) {
  return <label className={`field ${full ? 'field-full' : ''}`}><span className="field-label">{label}{required && <b>*</b>}{hint && <small>{hint}</small>}</span>{children}</label>;
}

function Toast({ message, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3200); return () => clearTimeout(t); }, [onClose]);
  return <div className="toast" role="status" aria-live="polite"><span aria-hidden="true"><Check size={16} /></span>{message}<button type="button" onClick={onClose} aria-label="关闭提示 / Dismiss"><X size={15} /></button></div>;
}

function ChartFallback() {
  return <div className="chart-loading" style={{ height: '100%', display: 'grid', placeItems: 'center' }}><span className="muted" style={{ fontSize: 12 }}>图表加载中…</span></div>;
}

function usePersistentState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage may be unavailable in private mode. */ }
  }, [key, value]);
  return [value, setValue];
}

/** 稳定的行签名：键排序后序列化，避免云端与本地字段顺序不同导致误判为「有变化」。 */
function rowSignature(row) {
  if (!row || typeof row !== 'object') return '';
  const keys = Object.keys(row).filter(k => !k.startsWith('$')).sort();
  return JSON.stringify(keys.map(k => [k, row[k]]));
}

function useCloudState(storageKey, table, seed) {
  const [items, setItems] = usePersistentState(storageKey, seed);
  // 记住「云端已有的行快照」，只把真正变化的行写回去。
  // 之前每次加载都会把整表（174 个成员）逐行 upsert，一次打开页面 200+ 请求，直接触发 Appwrite 429。
  const synced = useRef(new Map());
  // 只有云端读取成功才允许写回，避免离线时把陈旧本地缓存推回数据库。
  const [syncEnabled, setSyncEnabled] = useState(false);
  // ready 用于区分「还没读到」和「确实是 0 条」，页面据此显示加载态而不是假空态。
  const [ready, setReady] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // 供页面在回到前台 / 手动刷新时重新拉取，避免长期显示本地旧缓存。
  const reload = useCallback(() => setReloadKey(k => k + 1), []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const read = async attempt => {
        try {
          return await fetchTable(table);
        } catch (err) {
          if (attempt === 0) {
            await new Promise(r => setTimeout(r, 1200));
            return read(1);
          }
          throw err;
        }
      };
      try {
        let remote = await read(0);
        // 仅当本地定义了种子数据时才播种；空种子意味着「从空白开始」，
        // 此时必须用云端空结果覆盖浏览器里可能残留的旧缓存。
        if (!remote.length && seed.length) {
          await syncTable(table, seed);
          remote = await fetchTable(table);
        }
        if (!cancelled) {
          const next = remote.length ? remote : seed;
          synced.current = new Map(next.map(row => [String(row.id), rowSignature(row)]));
          setItems(next);
          setSyncEnabled(true);
          setReady(true);
        }
      } catch (err) {
        console.warn(`[Team Hub] ${table} 云端读取失败，保留本地缓存且不回写`, err);
        reportApiError('部分云端数据暂时无法读取，当前展示的是本地缓存；请检查网络后点击重试。', { table, kind: 'read' });
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [table, reloadKey]);
  // 顶栏“重试”按钮触发全局重同步：重新拉取全部云端表。
  useEffect(() => {
    const resync = () => setReloadKey(k => k + 1);
    window.addEventListener('teamhub:resync', resync);
    return () => window.removeEventListener('teamhub:resync', resync);
  }, []);
  useEffect(() => {
    if (!syncEnabled) return;
    // 只挑出与云端快照不同的行，单次编辑通常只有 1 行需要写。
    const changed = (items || []).filter(row => synced.current.get(String(row.id)) !== rowSignature(row));
    if (!changed.length) return;
    const timer = setTimeout(() => {
      syncTable(table, changed)
        .then(ok => { if (ok) changed.forEach(row => synced.current.set(String(row.id), rowSignature(row))); })
        .catch(() => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [items, syncEnabled, table]);
  return [items, setItems, ready, reload];
}

const DAY_PARTS = {
  zh: ['早上好', '下午好', '晚上好'],
  en: ['Good morning', 'Good afternoon', 'Good evening'],
};

function timeOfDayWord(language, date = new Date()) {
  const hour = date.getHours();
  const index = hour < 12 ? 0 : hour < 18 ? 1 : 2;
  return (DAY_PARTS[language] || DAY_PARTS.zh)[index];
}

function renderGreeting({ language = 'zh', template = '', name = '', date = new Date() }) {
  const time = timeOfDayWord(language, date);
  const fallback = language === 'en' ? `${time}, ${name}.` : `${time}，${name}。`;
  if (!template || !template.trim()) return fallback;
  let text = template.replace(/\{name\}/g, name).replace(/\{time\}/g, time);
  if (!/\{name\}/.test(template) && name) text += language === 'en' ? ` ${name}` : ` ${name}`;
  return text.trim();
}

/** 内置问候语：按日期轮换，同一天固定同一条。新增文案直接往数组里加。 */
const GREETING_LINES = {
  zh: [
    '今天状态怎么样',
    '今天想先推进哪一件',
    '慢一点也没关系，把重要的做完',
    '有卡住的地方随时说',
    '先看一眼进度，再决定从哪开始',
    '今天也留一点时间给好想法',
    '需要搭把手就在群里喊一声',
    '把手头这件事做扎实就好',
    '大会还早，节奏别乱',
    '今天也谢谢你在这里',
  ],
  en: [
    'How is today going',
    'What will you move first',
    'Slow is fine, finish what matters',
    'Say the word if you are blocked',
    'Check the progress, then pick a start',
    'Leave a little room for good ideas',
    'Ask in the group if you need a hand',
    'One thing done well is enough',
    'The conference is months out, keep a steady pace',
    'Thanks for being here today',
  ],
};

function dayOfYear(date = new Date()) {
  return Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
}

function dailyGreetingLine(language = 'zh', date = new Date()) {
  const list = GREETING_LINES[language] || GREETING_LINES.zh;
  return list[dayOfYear(date) % list.length];
}

function greetingSubtitle(language, date = new Date()) {
  const formatted = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'zh-CN', {
    month: 'long', day: 'numeric', weekday: 'long',
  }).format(date);
  return language === 'en'
    ? `${formatted} · Every contribution deserves to be recorded.`
    : `${formatted} · 每一次参与，都值得被记录。`;
}

/* ── 真实数据聚合（替代原先的示意曲线与写死数字） ─────────────────── */

/** 从记录的 month 字段或日期字符串推断月份（1-12），无法判断时返回 0。 */
function monthIndex(item) {
  const raw = item?.month;
  if (typeof raw === 'number' && raw >= 1 && raw <= 12) return raw;
  const hit = String(raw ?? '').match(/(\d{1,2})\s*月/);
  if (hit) { const n = Number(hit[1]); if (n >= 1 && n <= 12) return n; }
  const iso = txNormalizeDate(item?.date || item?.due || item?.submitted || '');
  const m = Number(String(iso).split('-')[1] || 0);
  return m >= 1 && m <= 12 ? m : 0;
}

const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 按真实任务 / 月报 / 积分流水聚合出 12 个月的组织运行数据。 */
function buildMonthlyTrend({ tasks = [], reports = [], transactions = [], isEn = false }) {
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const txMonth = transactions.filter(tx => monthIndex(tx) === m);
    const taskMonth = tasks.filter(t => monthIndex(t) === m);
    const reportMonth = reports.filter(r => monthIndex(r) === m);
    const actives = new Set();
    txMonth.forEach(tx => { if (tx.member) actives.add(tx.member); });
    taskMonth.forEach(t => { if (t.owner) actives.add(t.owner); (t.collaborators || []).forEach(n => actives.add(n)); });
    return {
      month: isEn ? MONTH_LABELS_EN[i] : `${m}月`,
      workload: Math.round(taskMonth.reduce((s, t) => s + (Number(t.hours) || 0), 0) + reportMonth.reduce((s, r) => s + (Number(r.hours) || 0), 0)),
      active: actives.size,
      points: txMonth.reduce((s, tx) => s + (Number(tx.points) || 0), 0),
    };
  });
}

/** 团队统计全部由成员 / 任务 / 月报 / 积分流水实时推导，不再读取静态列。 */
function enrichTeams({ teams = [], members = [], tasks = [], reports = [], transactions = [] }) {
  return teams.map(team => {
    const roster = members.filter(m => m.member_status === 'active' && m.team === team.name);
    const teamTasks = tasks.filter(t => t.team === team.name);
    const teamReports = reports.filter(r => r.team === team.name);
    const txPoints = transactions.filter(tx => tx.team === team.name).reduce((s, tx) => s + (Number(tx.points) || 0), 0);
    const memberPoints = roster.reduce((s, m) => s + (Number(m.points) || 0), 0);
    const workload = teamTasks.reduce((s, t) => s + (Number(t.hours) || 0), 0) + teamReports.reduce((s, r) => s + (Number(r.hours) || 0), 0);
    const leader = team.leader || roster.find(m => m.role === '组长')?.name || '';
    return {
      ...team,
      leader,
      members: roster.length,
      active: roster.filter(m => m.status === '正常').length,
      tasks: teamTasks.length,
      done: teamTasks.filter(t => t.status === '已完成').length,
      points: txPoints || memberPoints,
      workload,
      status: teamReports[0]?.status || '未开始',
      avatars: roster.slice(0, 6).map(m => m.name),
    };
  });
}

/** 站内通知：全部来自真实业务数据，无数据时为空数组（页面显示空态）。 */
function buildNotifications({ reports = [], transactions = [], members = [], tasks = [], isEn = false }) {
  const items = [];
  const pending = reports.filter(r => r.status === '审核中');
  if (pending.length) {
    items.push({ icon: FileText, title: isEn ? 'Reports pending review' : '月报待审核', detail: isEn ? `${pending.length} report(s) awaiting review` : `${pending.slice(0, 2).map(r => r.team).join('、')}${pending.length > 2 ? ' 等' : ''} ${pending.length} 份月报待审核`, time: pending[0].submitted || '' });
  }
  const revision = reports.filter(r => r.status === '待修改');
  if (revision.length) {
    items.push({ icon: CircleAlert, title: isEn ? 'Reports returned' : '月报被退回', detail: isEn ? `${revision.length} report(s) need revision` : `${revision.map(r => r.team).join('、')} 需要修改后重新提交`, time: '' });
  }
  const latestTx = [...transactions].sort((a, b) => txNormalizeDate(b.date).localeCompare(txNormalizeDate(a.date)))[0];
  if (latestTx) {
    items.push({ icon: Coins, title: latestTx.points >= 0 ? (isEn ? 'Points credited' : '积分已到账') : (isEn ? 'Points adjusted' : '积分已调整'), detail: `${latestTx.member} · ${latestTx.source} ${latestTx.points > 0 ? '+' : ''}${latestTx.points}`, time: latestTx.date || '' });
  }
  const pendingLeave = members.filter(m => m.sync_state === 'pending_leave');
  if (pendingLeave.length) {
    items.push({ icon: ShieldCheck, title: isEn ? 'Pending leave confirmation' : '待确认离开', detail: isEn ? `${pendingLeave.length} member(s) removed from Feishu directory` : `${pendingLeave.slice(0, 3).map(m => m.name).join('、')} 已不在飞书通讯录，档案与积分仍保留`, time: '' });
  }
  const openTasks = tasks.filter(t => t.status === '待审核');
  if (openTasks.length) {
    items.push({ icon: CheckSquare, title: isEn ? 'Tasks awaiting review' : '任务待审核', detail: isEn ? `${openTasks.length} task(s) submitted` : `${openTasks.length} 项任务已提交，等待确认`, time: '' });
  }
  return items.slice(0, 5);
}

function LoginPage({ onLogin, language, setLanguage }) {
  const t = key => dictionaries[language]?.[key] ?? dictionaries.zh[key] ?? key;
  const isEn = language === 'en';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const feishuNotice = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('feishu') === 'error') return params.get('message') || (isEn ? 'Feishu sign-in was not completed.' : '飞书登录未通过，请联系团队管理组。');
    } catch { /* ignore */ }
    return '';
  })();
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  // 进入登录页时的服务状态风险提示（数据库迁移期间，登录后部分功能暂不可用）。
  const [riskOpen, setRiskOpen] = useState(true);
  // media === null 表示接口还没返回，此时先不渲染任何登录版式（避免经典版先闪现再切瀑布流），
  // 而是用与最终版式一致的骨架占位；接口返回后一次性定稿。
  const [media, setMedia] = useState(null);
  const [mediaReady, setMediaReady] = useState(false);

  // 登录页样式与十周年影像都来自公开接口；无照片或样式为 classic 时退回经典两栏版。
  useEffect(() => {
    let alive = true;
    const settle = data => { if (alive) { setMedia(data); setMediaReady(true); } };
    const timer = setTimeout(() => settle({ style: 'classic', photos: [] }), 6000); // 6s 兜底，绝不无限等
    fetch('/api/hall/media')
      .then(res => res.json())
      .then(data => { clearTimeout(timer); settle(data && data.ok ? data : { style: 'classic', photos: [] }); })
      .catch(() => { clearTimeout(timer); settle({ style: 'classic', photos: [] }); });
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  const consentError = isEn
    ? 'Please read and agree to the Terms of Use and Privacy Policy before signing in.'
    : '请先阅读并勾选同意《使用协议》和《隐私权保护协议》，再进入系统。';

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    if (!agreed) { setError(consentError); return; }
    setBusy(true); setError('');
    try {
      const user = await signIn(email, password);
      if (!user) throw new Error('session missing');
      onLogin(user);
    } catch {
      setError(t('signInError'));
      setBusy(false);
    }
  };

  const formBody = <>
    <h2>{t('signInTitle')}</h2>
    <p className="login-form-sub">{t('signInSubtitle')}</p>
    <label className="login-field"><span>{t('signInEmail')}</span><input type="email" required autoComplete="username" placeholder="name@tedxzizhupark.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label className="login-field"><span>{t('signInPassword')}</span><input type="password" required autoComplete="current-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} /></label>
    <div className="login-consent">
      <input id="login-consent" type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); if (e.target.checked) setError(''); }} />
      <label htmlFor="login-consent">{isEn ? 'I have read and agree to the' : '我已阅读并同意'}</label>
      <button type="button" className="login-legal-link" onClick={() => setLegalDoc('terms')}>{isEn ? 'Terms of Use' : '《使用协议》'}</button>
      <span>{isEn ? 'and' : '和'}</span>
      <button type="button" className="login-legal-link" onClick={() => setLegalDoc('privacy')}>{isEn ? 'Privacy Policy' : '《隐私权保护协议》'}</button>
    </div>
    {(error || feishuNotice) && <div className="login-error" role="alert" aria-live="assertive"><CircleAlert size={16} aria-hidden="true" /><span>{error || feishuNotice}</span></div>}
    <button className="login-submit" type="submit" disabled={busy}>{busy ? t('signInLoading') : t('signInSubmit')}<ArrowUpRight size={17} /></button>
    <div className="login-divider"><span>{isEn ? 'or' : '或'}</span></div>
    <a className="login-feishu" href="/api/feishu/oauth/start" onClick={event => { if (!agreed) { event.preventDefault(); setError(consentError); } }}>
      <img className="feishu-mark" src="/assets/feishu-mark.png" alt="" width="20" height="20" />
      <span>{isEn ? 'Sign in with Feishu' : '使用飞书登录'}</span>
      <ArrowUpRight size={15} />
    </a>
    <p className="login-secure"><LockKeyhole size={14} /><span>{t('signInSecure')}</span></p>
    <p className="login-help">{t('signInHelp')}</p>
    <p className="login-help-links">
      <a className="login-help-link" href="/help">{isEn ? 'Help Center · System Status →' : '帮助中心 · 运行情况 →'}</a>
    </p>
    <HelpStatusBoard isEn={isEn} compact />
  </>;

  const legalFooter = <div className="login-legal-footer">
    <button type="button" onClick={() => setLegalDoc('terms')}>{isEn ? 'Terms of Use' : '使用协议'}</button>
    <span>·</span>
    <button type="button" onClick={() => setLegalDoc('privacy')}>{isEn ? 'Privacy Policy' : '隐私权保护协议'}</button>
  </div>;
  const legalModal = legalDoc ? <LegalDocModal doc={legalDoc} onClose={() => setLegalDoc(null)} /> : null;

  const storyPhotos = (media?.photos || []).slice(0, 25);
  const forceClassic = (() => {
    try { return new URLSearchParams(window.location.search).get('login') === 'classic'; } catch { return false; }
  })();
  const useWaterfall = !forceClassic && media?.style === 'waterfall' && storyPhotos.length >= 3;

  // 接口还没返回：渲染与最终版式同构的骨架（无照片、无动画），接口回来后无缝定稿，
  // 从视觉上消除「先经典版、再切瀑布流」的闪烁。
  if (!mediaReady) {
    return <div className="login-wf login-wf-loading">
      <div className="login-wf-veil" aria-hidden="true" />
      <header className="login-wf-head">
        <img className="login-wf-logo" src="/assets/logo-white.png" alt="TEDxZizhuPark" />
        <span className="login-wf-lang-skeleton" />
      </header>
      <main className="login-wf-main">
        <div className="login-wf-copy">
          <h1 className="login-wf-skeleton-h1">Ideas change<br />everything<span>.</span></h1>
        </div>
        <div className="login-wf-card">
          <div className="login-wf-skeleton-form">
            <i /><i /><i /><i />
          </div>
        </div>
      </main>
      <footer className="login-wf-foot"><span>2026 · TEDxZizhuPark · Team Hub</span><span>Ideas worth spreading</span></footer>
    </div>;
  }

  if (useWaterfall) {
    const ratios = ['4 / 5', '1 / 1', '3 / 4', '4 / 3', '5 / 4'];
    const durations = [92, 116, 84, 104, 96, 108];
    // 固定六列（窄屏用 CSS 隐藏多余列）；每列对照片做轮转排列，
    // 这样照片很少时也不会塌成两三列把砖块撑得很大。
    const columns = Array.from({ length: 6 }, (_, c) => {
      const rotated = storyPhotos.map((_, k) => storyPhotos[(c + k) % storyPhotos.length]);
      const tiles = [];
      while (tiles.length < 8) tiles.push(...rotated);
      return tiles;
    });
    return <div className="login-wf">
      <div className="login-wf-bg" aria-hidden="true">
        {columns.map((col, c) => <div key={c} className={`login-wf-col ${c % 2 ? 'rev' : ''}`} style={{ '--wf-dur': `${durations[c % durations.length]}s`, '--wf-delay': `-${c * 9}s` }}>
          {[...col, ...col].map((photo, i) => <figure className="login-wf-tile" key={`${photo.id}-${i}`} style={{ aspectRatio: ratios[(c + i) % ratios.length] }}>
            <img src={photo.thumb || photo.url} alt={photo.title || ''} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" />
          </figure>)}
        </div>)}
      </div>
      <div className="login-wf-veil" aria-hidden="true" />
      <header className="login-wf-head">
        <img className="login-wf-logo" src="/assets/logo-white.png" alt="TEDxZizhuPark" />
        <button className="language-button login-wf-lang" onClick={() => setLanguage(isEn ? 'zh' : 'en')}><Globe2 size={16} /><span>{isEn ? '中文' : 'English'}</span><ChevronDown size={13} /></button>
      </header>
      <main className="login-wf-main">
        <div className="login-wf-copy">
          <h1>Ideas change<br />everything<span>.</span></h1>
        </div>
        <div className="login-wf-card">
          <form className="login-form" onSubmit={submit}>{formBody}</form>
          <div className="login-panel-footer">© 2026 TEDxZizhuPark · Ideas change everything.</div>
          {legalFooter}
        </div>
      </main>
      <footer className="login-wf-foot">
        <span>2026 · TEDxZizhuPark · Team Hub</span>
        <span>Ideas worth spreading</span>
      </footer>
      {legalModal}
      {riskOpen && <RiskNoticeModal isEn={isEn} onClose={() => setRiskOpen(false)} />}
    </div>;
  }

  return <div className="login-page">
    <section className="login-brand">
      <div className="login-brand-top"><img src="/assets/logo-white.png" alt="TEDxZizhuPark" /></div>
      <div className="login-brand-copy">
        <h1>Ideas change<br />everything<span>.</span></h1>
        <p>{t('signInBrand')}</p>
        <small>{t('signInBrandSub')}</small>
      </div>
      <div className="login-brand-footer">2026 · TEDxZizhuPark · Ideas worth spreading</div>
      <span className="login-brand-x">x</span>
    </section>
    <section className="login-panel">
      <div className="login-panel-top"><button className="language-button" onClick={() => setLanguage(isEn ? 'zh' : 'en')}><Globe2 size={16} /><span>{isEn ? '中文' : 'English'}</span><ChevronDown size={13} /></button><A11yButton isEn={isEn} /></div>
      <form className="login-form" onSubmit={submit}>{formBody}</form>
      <div className="login-panel-footer">© 2026 TEDxZizhuPark · Ideas change everything.</div>
      {legalFooter}
    </section>
    {legalModal}
    {riskOpen && <RiskNoticeModal isEn={isEn} onClose={() => setRiskOpen(false)} />}
  </div>;
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [language, setLanguage] = usePersistentState('tedx-hub-v2-language', 'zh');
  useEffect(() => { document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN'; }, [language]);
  useEffect(() => {
    let alive = true;
    // 优先使用飞书 OAuth 会话（服务端 HttpOnly Cookie），其次回退到 Appwrite 邮箱会话。
    const fallback = () => getCurrentUser().then(user => { if (alive) setSession(user || null); }).catch(() => { if (alive) setSession(null); });
    getFeishuSession()
      .then(res => {
        if (!alive) return;
        if (res && res.session) {
          const s = res.session;
          // 数据读写直连 Appwrite，必须先把服务端下发的会话密钥挂到 SDK 上，
          // 否则表权限收紧后会以匿名身份请求而被拒绝。
          setAppwriteSession(s.appwriteSession);
          setSession({
            id: s.id,
            name: s.name,
            email: s.email,
            avatar: s.avatar || '',
            provider: s.provider || 'feishu',
            prefs: {
              role: s.role || 'member',
              team: s.team || '',
              displayName: s.name || '',
              greeting: '',
              greetingEn: '',
            },
          });
          return;
        }
        return fallback();
      })
      .catch(() => fallback());
    return () => { alive = false; };
  }, []);
  const handleLogout = async () => { await Promise.all([signOut().catch(() => null), logoutFeishu().catch(() => null)]); setSession(null); };
  // 无障碍设置页独立路由，登录前后都可直接访问。
  if (window.location.pathname.startsWith('/accessibility')) {
    return <AccessibilityPage language={language} setLanguage={setLanguage} />;
  }
  // 帮助中心（运行情况）独立路由，登录前后都可直接访问；当前仅含运行情况模块。
  if (window.location.pathname.startsWith('/help')) {
    return <HelpCenterPage language={language} setLanguage={setLanguage} />;
  }
  // 公开十周年纪念馆独立路由，无需登录。
  if (window.location.pathname.startsWith('/hall-of-honor')) {
    return <HallOfHonor onExit={() => { window.history.pushState({}, '', '/'); window.location.reload(); }} />;
  }
  // 开放麦参与者自助签到端：公开路由，无需登录，多端适配。
  if (window.location.pathname.startsWith('/openmic/checkin')) {
    return <OpenMicCheckinPage />;
  }
  if (session === undefined) {
    // 加载屏跟随「接下来会看到什么」：有登录 Cookie 的人看到浅色工作台底，
    // 未登录的人看到与登录页一致的深色底，避免刷新时闪一下就换色。
    const likelySignedIn = /(?:^|;\s*)(th_session|th_aws)=/.test(document.cookie);
    return likelySignedIn
      ? <div className="boot-screen"><img src="/assets/logo-black.png" alt="TEDxZizhuPark" /><span>Loading Team Hub…</span></div>
      : <div className="boot-screen boot-screen-dark"><img src="/assets/logo-white.png" alt="TEDxZizhuPark" /><span>Loading Team Hub…</span></div>;
  }
  if (!session) return <LoginPage onLogin={setSession} language={language} setLanguage={setLanguage} />;
  // 开放麦外部评委（不在成员库，按评委名单匹配飞书账号）：独立评委台外壳。
  if (session.prefs?.role === 'judge') {
    return <OpenMicJudgeShell session={session} onLogout={handleLogout} language={language} setLanguage={setLanguage} />;
  }
  // 扫码签到落地页：需登录，登录后直接回到该页
  const checkinMatch = /^\/checkin\/([^/?#]+)/.exec(window.location.pathname);
  if (checkinMatch) {
    return <CheckInPage eventId={decodeURIComponent(checkinMatch[1])} session={session} isEn={language === 'en'} onDone={() => { window.history.replaceState({}, '', '/'); window.location.reload(); }} />;
  }
  return <MainApp session={session} onLogout={handleLogout} onSessionUpdate={setSession} language={language} setLanguage={setLanguage} />;
}

function MainApp({ session, onLogout, onSessionUpdate, language, setLanguage }) {
  const [activePage, setActivePage] = useState(() => {
    // 兼容旧书签（/my-points 等）首次打开直接落到对应视图。
    const fromPath = pageFromPath(window.location.pathname);
    if (fromPath) return fromPath;
    const fallback = (() => { try { return window.localStorage.getItem('tedx-hub-last-page') || 'dashboard'; } catch { return 'dashboard'; } })();
    // 未知路径（例如手写错的 /points-management）纠正到真实地址，避免「地址是一个页面、内容是另一个页面」。
    if (window.location.pathname !== '/') {
      try { window.history.replaceState({}, '', PAGE_PATHS[fallback] || '/'); } catch { /* ignore */ }
    }
    return fallback;
  });
  const [activeYear, setActiveYear] = usePersistentState('tedx-hub-v2-year', 2026);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tasks, setTasks] = useCloudState('tedx-hub-v2-tasks', 'tasks', initialTasks);
  const [reports, setReports] = useCloudState('tedx-hub-v2-reports', 'reports', initialReports);
  const [members, setMembers] = useCloudState('tedx-hub-v2-members', 'members', initialMembers);
  const [teams, setTeams] = useCloudState('tedx-hub-v2-teams', 'teams', initialTeams);
  const [transactions, setTransactions, transactionsReady] = useCloudState('tedx-hub-v2-transactions', 'points_transactions', pointTransactions);
  const [reserves, setReserves] = useCloudState('tedx-hub-v2-reserves', 'reserve_volunteers', reserveVolunteers);
  const [pointRules, setPointRules] = useState([]);
  useEffect(() => { let alive = true; fetchTable('points_rules').then(rows => { if (alive) setPointRules(rows || []); }).catch(() => {}); return () => { alive = false; }; }, []);
  const [inbox, setInbox, , reloadInbox] = useCloudState('tedx-hub-v2-inbox', 'inbox_messages', []);
  const [appeals, setAppeals, , reloadAppeals] = useCloudState('tedx-hub-v2-appeals', 'point_appeals', []);
  const [events, setEvents, , reloadEvents] = useCloudState('tedx-hub-v2-events', 'events', []);
  const [signups, setSignups, , reloadSignups] = useCloudState('tedx-hub-v2-event-signups', 'event_signups', []);
  // 开放麦权限：服务端按飞书邮箱 / 关联成员 / open_id 匹配评委名单，前端只负责入口显隐。
  const [openmicAccess, setOpenmicAccess] = useState({ loaded: false, canJudge: false, canAdmin: false });
  useEffect(() => {
    let alive = true;
    fetch('/api/openmic/me', { credentials: 'same-origin' })
      .then(r => r.json())
      .then(res => {
        if (!alive) return;
        setOpenmicAccess({ loaded: true, canJudge: Boolean(res?.canJudge), canAdmin: Boolean(res?.canAdmin) });
      })
      .catch(() => { if (alive) setOpenmicAccess({ loaded: true, canJudge: false, canAdmin: false }); });
    return () => { alive = false; };
  }, []);

  // 回到页面时刷新活动与报名，避免看到已删除的旧数据（15 秒内不重复拉取）。
  useEffect(() => {
    let last = 0;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - last < 15000) return;
      last = now;
      reloadEvents();
      reloadSignups();
      reloadInbox();
      reloadAppeals();
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [reloadEvents, reloadSignups, reloadInbox, reloadAppeals]);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [apiError, setApiError] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const off = subscribeApiEvents(evt => {
      if (evt.type === 'error') setApiError({ message: evt.message, at: Date.now() });
      else if (evt.type === 'sync') setSyncing(Boolean(evt.active));
    });
    const handleOnline = () => {
      setOnline(true);
      setApiError(null);
      window.dispatchEvent(new Event('teamhub:resync'));
      reloadEvents(); reloadSignups(); reloadInbox(); reloadAppeals();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      off();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const retrySync = () => {
    setApiError(null);
    window.dispatchEvent(new Event('teamhub:resync'));
    reloadEvents(); reloadSignups(); reloadInbox(); reloadAppeals();
    setToast(isEn ? 'Re-syncing data…' : '正在重新同步云端数据…');
  };
  const [search, setSearch] = useState('');
  const [searchFocus, setSearchFocus] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [guide, setGuide] = useState(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [orgSettings, setOrgSettings] = useState({ zh: '', en: '' });
  const role = session?.prefs?.role || 'member';
  const toggleSidebarCollapsed = () => setSidebarCollapsed(prev => { const next = !prev; writeSidebarCollapsed(next); return next; });
  // 侧栏「开启新手指导」或页面内引导按钮触发
  useEffect(() => {
    const open = e => setGuide({ topic: e.detail?.topic || '' });
    window.addEventListener(GUIDE_EVENT, open);
    return () => window.removeEventListener(GUIDE_EVENT, open);
  }, []);
  // 首次登录自动弹出一次角色化新手指导（同一账号只弹一次）
  useEffect(() => {
    if (!session || role === 'judge') return;
    try {
      const key = guideSeenKey(session);
      if (!window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, '1');
        setGuide({ firstTime: true });
      }
    } catch { /* ignore */ }
  }, [session?.email]);
  const isEn = language === 'en';

  const t = key => dictionaries[language]?.[key] ?? dictionaries.zh[key] ?? key;
  const displayName = session?.prefs?.displayName || session?.name || '';
  const personalTemplate = isEn
    ? (session?.prefs?.greetingEn || session?.prefs?.greeting || '')
    : (session?.prefs?.greeting || '');
  const greetingTemplate = personalTemplate || orgSettings[language] || '';
  const greetingText = renderGreeting({ language, template: greetingTemplate, name: displayName });
  // 每次进入都配一句内置问候（10 条按日期轮换），与上面的时段问候组成完整一句。
  const greetingLine = dailyGreetingLine(language, new Date());
  useEffect(() => {
    let alive = true;
    fetchSettings().then(values => { if (alive) setOrgSettings(values); });
    return () => { alive = false; };
  }, []);
  const pageMeta = getPageMeta(t);
  // 普通成员/组长看到的是个人工作台，不展示「年度驾驶舱」这个名字。
  const pageMetaForRole = role === 'admin' ? pageMeta : { ...pageMeta, dashboard: [isEn ? 'My desk' : '我的工作台', ''] };

  // 单界面上线后 URL 不再区分页面：记住最后停留的页，下次进来直接回到这里。
  useEffect(() => {
    try { window.localStorage.setItem('tedx-hub-last-page', activePage); } catch { /* 隐私模式忽略 */ }
  }, [activePage]);
  useEffect(() => {
    const label = (pageMetaForRole[activePage] || [])[0];
    document.title = label ? `${label} · TEDxZizhuPark Team Hub` : 'TEDxZizhuPark Team Hub';
  }, [activePage, language]);

  // 登录成功后清掉 ?feishu=ok 之类的回调参数，地址栏保持干净
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.search) return;
    url.search = '';
    window.history.replaceState({}, '', `${url.pathname}${url.hash}`);
  }, []);
  // 全部展示用数据都由数据库真实记录推导，避免出现写死的示意数字。
  const activeMembers = useMemo(() => members.filter(m => m.member_status === 'active'), [members]);
  // 当前登录者对应的成员档案：左下角个人卡片要显示飞书头像，而不是字母占位。
  const myMember = useMemo(() => {
    if (!session) return null;
    const byId = session.id ? members.find(m => m.id === session.id) : null;
    if (byId) return byId;
    const email = String(session.email || '').toLowerCase();
    if (email) {
      const hit = members.find(m => m.email && String(m.email).toLowerCase() === email);
      if (hit) return hit;
    }
    // 只在在编成员里按姓名匹配，并优先选有飞书头像的记录（历史档案常有重名/旧记录）。
    const pool = members.filter(m => m.member_status === 'active');
    const pick = list => list.find(m => m.avatar || m.avatar_240 || m.avatar_72) || list[0] || null;
    const name = session.prefs?.displayName || session.name || '';
    const exact = pool.filter(m => m.name === name);
    if (exact.length) return pick(exact);
    // 兜底：中文名 / 英文名书写不一致时做归一化前缀匹配（至少 3 个字符，避免误配）。
    const squash = value => String(value || '').toLowerCase().replace(/[\s·.\-_()（）]/g, '');
    const target = squash(name);
    if (target.length < 3) return null;
    return pick(pool.filter(m => {
      const candidate = squash(m.name);
      if (!candidate) return false;
      return candidate === target || candidate.startsWith(target) || target.startsWith(candidate);
    }));
  }, [members, session]);
  const userAvatar = myMember?.avatar || myMember?.avatar_240 || myMember?.avatar_72 || session?.avatar || session?.prefs?.avatar || '';
  const teamView = useMemo(() => enrichTeams({ teams, members, tasks, reports, transactions }), [teams, members, tasks, reports, transactions]);
  const monthlyTrend = useMemo(() => buildMonthlyTrend({ tasks, reports, transactions, isEn }), [tasks, reports, transactions, isEn]);
  const notifications = useMemo(() => buildNotifications({ reports, transactions, members, tasks, isEn }), [reports, transactions, members, tasks, isEn]);

  const inboxName = myMember?.name || session?.prefs?.displayName || session?.name || '';
  const myInbox = useMemo(() => (inbox || [])
    .filter(m => m.member === inboxName)
    .sort((a, b) => String(b.created || '').localeCompare(String(a.created || ''))), [inbox, inboxName]);
  const unreadCount = myInbox.filter(m => !m.is_read).length;
  const markInboxRead = async msg => {
    if (msg.is_read) return;
    setInbox(prev => prev.map(m => (m.id === msg.id ? { ...m, is_read: true } : m)));
    try { await saveRow('inbox_messages', { ...msg, is_read: true }); } catch { /* ignore */ }
  };
  const markAllInboxRead = async () => {
    const unread = myInbox.filter(m => !m.is_read);
    if (!unread.length) return;
    setInbox(prev => prev.map(m => (m.member === inboxName ? { ...m, is_read: true } : m)));
    await Promise.allSettled(unread.map(m => saveRow('inbox_messages', { ...m, is_read: true })));
  };
  const reloadCloud = async () => {
    try {
      const [freshMembers, freshTeams] = await Promise.all([fetchTable('members'), fetchTable('teams')]);
      if (freshMembers.length) setMembers(freshMembers);
      if (freshTeams.length) setTeams(freshTeams);
    } catch (err) {
      console.warn('[Team Hub] 重新读取云端数据失败', err);
    }
  };

  // 成员积分以积分流水为准（任务完成自动入账后立即反映在排行榜与档案里）。
  const activeMembersWithPoints = useMemo(() => {
    const totals = new Map();
    transactions.forEach(tx => {
      if (!tx.member) return;
      totals.set(tx.member, (totals.get(tx.member) || 0) + (Number(tx.points) || 0));
    });
    return activeMembers.map(m => ({ ...m, points: totals.get(m.name) ?? 0 }));
  }, [activeMembers, transactions]);

  /**
   * 飞书通知统一出口：失败或未发送时明确提示，避免"以为发了其实没发"。
   * 服务端即便失败也返回 200（避免影响业务），所以这里要看 status。
   */
  const pushFeishu = async (eventType, payload) => {
    const res = await notifyFeishu(eventType, payload);
    const state = res?.status;
    if (!res || res.ok === false || state === 'failed' || state === 'skipped') {
      const reason = res?.reason || res?.error || state || (isEn ? 'unknown' : '未知原因');
      notify(isEn ? `Feishu notice not delivered: ${reason}` : `飞书通知未送达：${reason}`);
    }
    return res;
  };

  /** 任务积分入账：按任务 id 生成唯一流水，重复调用不会重复记账。 */
  const submitAppeal = async payload => {
    try {
      await saveRow('point_appeals', payload);
      setAppeals(prev => [payload, ...prev]);
      notifyPerson({
        member: APPEAL_HANDLER, type: 'appeal',
        title: `${payload.member} 提交了积分申诉`,
        body: `${payload.tx_source}（${payload.points > 0 ? '+' : ''}${payload.points} 分）· ${payload.reason}`,
        link: '/pointsManagement',
        fields: [['成员', payload.member], ['流水', payload.tx_source], ['积分', payload.points], ['说明', payload.reason]],
      });
      logAudit(session, '提交积分申诉', payload.member, payload.tx_source);
      notify(`申诉已提交，处理人：${APPEAL_HANDLER}`);
      return true;
    } catch (err) {
      console.warn('[appeal] 提交失败', err);
      notify(`申诉提交失败：${String(err?.message || err).slice(0, 60)}`);
      return false;
    }
  };

  const resolveAppeal = async (appeal, status, reply) => {
    const patch = { ...appeal, status, reply: reply || '', handler: APPEAL_HANDLER, updated: new Date().toISOString().replace('T', ' ').slice(0, 16) };
    try {
      await saveRow('point_appeals', patch);
      setAppeals(prev => prev.map(a => (a.id === appeal.id ? patch : a)));
      notifyPerson({
        member: appeal.member, type: 'appeal',
        title: `积分申诉${status}`,
        body: reply ? `处理人 ${APPEAL_HANDLER}：${reply}` : `处理人：${APPEAL_HANDLER}`,
        link: '/myPoints',
        fields: [['流水', appeal.tx_source], ['积分', appeal.points], ['结果', status], ['回复', reply || '—']],
      });
      logAudit(session, '处理积分申诉', appeal.member, `${status}${reply ? ` · ${reply}` : ''}`);
      notify(`申诉处理完成：${status}`);
    } catch {
      notify('处理失败，请重试');
    }
  };

  const creditTaskPoints = (task, { silent = false } = {}) => {
    if (!task?.id) return false;
    // 负责人 + 团队成员，去重后每人各记一份积分。
    const crew = [];
    [...new Set([task.owner, ...(task.collaborators || [])].filter(Boolean))].forEach(name => {
      const found = resolveMember(activeMembers, name) || resolveMember(members, name);
      crew.push({ name: found?.name || name, member: found });
    });
    if (!crew.length) return false;
    const manual = Number(task?.points) || 0;
    const auto = manual > 0 ? null : computeRulePoints(pointRules, task, TASK_ACTION);
    const points = manual > 0 ? manual : auto?.points || 0;
    if (points <= 0) return false;
    const status = manual > 0 ? '已入账' : '待审核';
    const now = new Date();
    const rows = [];
    crew.forEach((person, index) => {
      // 负责人沿用历史 id，保持与既有流水兼容；其他人按序号后缀。
      const txId = index === 0 ? `tx_task_${task.id}` : `tx_task_${task.id}_${index}`;
      if (transactions.some(tx => tx.id === txId)) return;
      rows.push({
        id: txId,
        txid: txId,
        member: person.name,
        team: task.team || person.member?.team || '',
        type: manual > 0 ? '任务贡献' : (auto?.rule?.type || '任务贡献'),
        source: `任务完成：${task.title || ''}`,
        date: `${now.getMonth() + 1}月${now.getDate()}日`,
        status,
        points,
        reason: manual > 0 ? `任务「${task.title || ''}」完成入账` : `按规则「${auto?.rule?.action || ''}」自动计算，待审核`,
        rule_id: auto?.rule?.id || '',
        report_id: String(task.id),
        year: now.getFullYear(),
        month: now.getMonth() + 1,
      });
    });
    if (!rows.length) return false;
    setTransactions(prev => [...rows.filter(r => !prev.some(tx => tx.id === r.id)), ...prev]);

    rows.forEach(row => {
      const person = crew.find(c => c.name === row.member);
      notifyPerson({
        member: row.member,
        email: person?.member?.email || '',
        type: 'points',
        title: status === '待审核' ? `新增 ${points} 分待审核` : `获得 ${points} 积分`,
        body: `任务「${task.title || ''}」${crew.length > 1 ? `（${crew.length} 人协作）` : ''}${status === '待审核' ? '已生成积分记录，等待管理员确认' : '已完成，积分已入账'}`,
        link: '/myPoints',
        fields: [['任务', task.title || '—'], ['积分', `+${points}`], ['状态', status]],
      });
    });

    if (!silent) {
      notify(status === '待审核'
        ? `已按规则为 ${rows.length} 位成员各生成 ${points} 分待审核记录`
        : `已为 ${rows.map(r => r.member).join('、')} 各记入 ${points} 分`);
    }
    pushFeishu('points.created', {
      title: '任务积分入账',
      summary: `任务「${task.title || ''}」已完成，${rows.length} 位成员各记 ${points} 分。`,
      fields: [['成员', rows.map(r => r.member).join('、')], ['所属团队', task.team || '—'], ['积分变化', `每人 +${points}`], ['来源', `任务完成：${task.title || ''}`]],
    });
    return status;
  };
  const canOpenMicAdmin = role === 'admin' || openmicAccess.canAdmin;
  const canOpenMicJudge = role === 'admin' || openmicAccess.canJudge;
  const allowedPages = useMemo(() => {
    const base = ROLE_PAGES[role] || ROLE_PAGES.member;
    const next = new Set(base);
    if (canOpenMicJudge) next.add('openmicJudge');
    if (canOpenMicAdmin) next.add('openmicAdmin');
    return [...next];
  }, [role, canOpenMicJudge, canOpenMicAdmin]);
  const navGroups = getNavGroups(t).map(group => ({ ...group, items: group.items.filter(item => allowedPages.includes(item.id)) })).filter(group => group.items.length);
  if (role === 'admin' || role === 'leader') {
    navGroups.push({ label: t('hallGroup'), items: [
      { id: 'hall', label: t('hallHome'), icon: Sparkles, external: '/hall-of-honor' },
      ...(role === 'admin' ? [{ id: 'hallAdmin', label: t('hallAdminNav'), icon: ShieldCheck }] : []),
    ] });
  }
  if (canOpenMicJudge || canOpenMicAdmin) {
    const omItems = [];
    if (canOpenMicJudge) omItems.push({ id: 'openmicJudge', label: t('openmicJudge'), icon: Mic });
    if (canOpenMicAdmin) omItems.push({ id: 'openmicAdmin', label: t('openmicAdmin'), icon: SlidersHorizontal });
    omItems.push({ id: 'openmicCheckin', label: t('openmicCheckin'), icon: QrCode, external: '/openmic/checkin' });
    navGroups.push({ label: t('openmicGroup'), items: omItems });
  }
  useEffect(() => {
    // 权限接口尚未返回时，先不把开放麦页面重定向掉（评委可能把评委台设为上次停留页）。
    if (!openmicAccess.loaded && (activePage === 'openmicJudge' || activePage === 'openmicAdmin')) return;
    if (allowedPages.includes(activePage)) return;
    window.history.replaceState({}, '', '/');
    setActivePage('dashboard');
  }, [role, activePage, allowedPages, openmicAccess.loaded]);

  // 单界面：左侧导航直接切换视图，不改 URL、不产生历史记录。
  // 浏览器返回键因此只用于关闭抽屉/弹窗（见下方 overlayOpen 处理）。

  // 移动端：抽屉或弹窗打开时压入一条同 URL 的历史记录，
  // 让系统返回键 / 侧滑返回先关掉浮层，而不是直接退到上一页。
  const overlayOpen = sidebarOpen || Boolean(modal) || Boolean(guide);
  useEffect(() => {
    if (!overlayOpen) return;
    window.history.pushState({ overlay: true }, '');
    const closeOverlay = () => { setSidebarOpen(false); setModal(null); setGuide(null); };
    window.addEventListener('popstate', closeOverlay);
    return () => window.removeEventListener('popstate', closeOverlay);
  }, [overlayOpen]);

  // 移动端：抽屉或全屏弹窗打开时锁住页面滚动，避免背景跟着滑动（iOS 尤其明显）。
  useEffect(() => {
    const locked = sidebarOpen || Boolean(modal) || Boolean(guide);
    document.body.classList.toggle('scroll-locked', locked);
    return () => document.body.classList.remove('scroll-locked');
  }, [sidebarOpen, modal, guide]);

  const navigate = page => {
    setActivePage(page);
    setSidebarOpen(false); setSearch(''); setSearchFocus(false);
    setLanguageOpen(false); setNotificationsOpen(false); setProfileOpen(false);
    window.scrollTo(0, 0);
  };
  const notify = message => setToast(message);
  const closeModal = () => setModal(null);

  const exportCsv = (kind = '团队数据') => {
    let rows;
    if (kind === '积分流水' || kind === '个人积分流水') {
      rows = [['成员', '团队', '积分类型', '来源', '积分', '记录时间', '状态'], ...transactions.map(x => [x.member, x.team, x.type, x.source, x.points, x.date, x.status])];
    } else if (kind === '成员名单') {
      rows = [['姓名', '英文名', '邮箱', '所属团队', '职务', '状态', '年度积分', '本月新增', '完成任务'], ...members.map(m => [m.name, m.english, m.email, m.team, m.role, m.status, m.points, m.monthPoints, m.tasks])];
    } else if (kind === '月度团队报告' || kind === '月度报告') {
      rows = [['团队', '组长', '月份', '提交时间', '任务数', '工作量(h)', '参与成员', '建议积分', '状态'], ...reports.map(r => [r.team, r.leader, r.month, r.submitted, r.tasks, r.hours, r.active, r.points, r.status])];
    } else if (kind === '后备现场志愿者' || kind === 'Reserve Volunteers') {
      rows = [['姓名', '英文名', '邮箱', '电话', '曾属团队', '参与年度', '可支援状态', '专长', '备注'], ...reserves.map(r => [r.name, r.english, r.email, r.phone, r.previous_team, r.years, r.availability, r.skills, r.note])];
    } else if (kind === '任务清单') {
      rows = [['任务名称', '所属项目', '所属团队', '负责人', '类型', '截止日期', '优先级', '进度', '状态'], ...tasks.map(x => [x.title, x.project, x.team, x.owner, x.type, x.due, x.priority, `${x.progress}%`, x.status])];
    } else {
      rows = [['团队', '组长', '成员数', '本月任务', '已完成', '工作量(h)', '活跃成员', '年度积分', '月报状态'], ...teams.map(x => [x.name, x.leader, x.members, x.tasks, x.done, x.workload, x.active, x.points, x.status])];
    }
    const cell = value => {
      const text = String(value ?? '');
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `TEDxZizhuPark_${kind}_2026.csv`; a.click(); URL.revokeObjectURL(url);
    try { window.localStorage.setItem('tedx-hub-last-export', new Date().toISOString()); } catch { /* ignore */ }
    notify(`${kind}已导出为 CSV 文件`);
  };

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return [
      ...members.filter(m => `${m.name}${m.team}`.toLowerCase().includes(q)).map(m => ({ type: t('member'), title: m.name, subtitle: `${m.team} · ${displayValue(m.role, language)}`, action: () => setModal({ type: 'memberDetail', data: m }) })),
      ...tasks.filter(t => `${t.title}${t.team}`.toLowerCase().includes(q)).map(t => ({ type: t('task'), title: t.title, subtitle: `${t.team} · ${displayValue(t.status, language)}`, action: () => navigate('tasks') })),
      ...teams.filter(t => t.name.toLowerCase().includes(q)).map(team => ({ type: t('team'), title: team.name, subtitle: isEn ? `${team.members} members · Lead ${team.leader}` : `${team.members} 位成员 · 组长 ${team.leader}`, action: () => navigate('teams') })),
    ].slice(0, 6);
  }, [search, members, tasks, teams, language, t, isEn]);

  const approveReport = async report => {
    setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: '已通过' } : r));
    // 审核通过 → 按月报里登记的建议积分，逐位成员生成积分流水（同一月报不重复入账）
    let creditedCount = 0;
    let creditedPoints = 0;
    try {
      const rows = await fetchTable('monthly_member_records');
      const now = new Date();
      const pending = rows
        .filter(row => String(row.report_id) === String(report.id) && Number(row.suggested_points) > 0)
        .map((row, i) => ({
          id: `tx_report_${report.id}_${i}`,
          txid: `tx_report_${report.id}_${i}`,
          member: row.member,
          team: report.team || '',
          type: '任务贡献',
          source: `${report.team || ''} ${report.month || ''} 月报`,
          date: `${now.getMonth() + 1}月${now.getDate()}日`,
          status: '已入账',
          points: Number(row.suggested_points) || 0,
          reason: '月报审核通过自动入账',
          report_id: String(report.id),
          year: now.getFullYear(),
          month: now.getMonth() + 1,
        }))
        .filter(tx => !transactions.some(exist => exist.id === tx.id));
      if (pending.length) {
        setTransactions(prev => [...pending, ...prev]);
        creditedCount = pending.length;
        creditedPoints = pending.reduce((sum, tx) => sum + tx.points, 0);
      }
    } catch (err) {
      console.warn('[Team Hub] 月报积分入账失败', err);
    }
    closeModal();
    notify(creditedCount
      ? `${report.team}月报已通过审核，${creditedCount} 位成员共 ${creditedPoints} 分已入账`
      : `${report.team}月报已审核通过（本月报没有登记成员建议积分）`);
    notifyFeishu('workload.approved', {
      title: '月报审核通过',
      summary: creditedCount
        ? `${report.team} 的 ${report.month || ''} 月报已通过审核，${creditedCount} 位成员共 ${creditedPoints} 分已入账。`
        : `${report.team} 的 ${report.month || ''} 月报已通过审核。`,
      fields: [['团队', report.team || '—'], ['月份', report.month || '—'], ['任务数', report.tasks ?? 0], ['工作量', `${report.hours ?? 0} h`], ['积分入账', `${creditedCount} 人 / ${creditedPoints} 分`], ['审核人', displayName]],
    });
  };
  const returnReport = (report, comment = '') => {
    setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: '待修改' } : r));
    closeModal();
    notify(`已退回 ${report.team}月报，修改意见已通过飞书发送给组长`);
    notifyFeishu('workload.returned', {
      title: '月报被退回',
      summary: `${report.team} 的 ${report.month || ''} 月报需要修改后重新提交。${comment ? `\n\n**修改意见**：${comment}` : ''}`,
      fields: [['团队', report.team || '—'], ['月份', report.month || '—'], ['审核人', displayName], ['状态', '待修改']],
    });
  };

  const shared = { navigate, notify, setModal, exportCsv, t, language, isEn };
  let content;
  switch (activePage) {
    case 'reports': content = <ReportsPage reports={reports} setReports={setReports} teams={teamView} myTeam={myMember?.team || ''} {...shared} />; break;
    case 'tasks': content = <TasksPage tasks={tasks} setTasks={setTasks} teams={teams} members={activeMembers} creditPoints={creditTaskPoints} {...shared} />; break;
    case 'teams': content = <TeamsPage teams={teamView} members={activeMembers} {...shared} />; break;
    case 'members': content = <MembersPage members={members} setMembers={setMembers} teams={teams} reserves={reserves} setReserves={setReserves} transactions={transactions} tasks={tasks} reports={reports} signups={signups} {...shared} />; break;
    case 'events': content = <EventsPage events={events} setEvents={setEvents} signups={signups} setSignups={setSignups} reload={reloadSignups} members={activeMembers} myMember={myMember} role={role} session={session} isEn={isEn} notify={notify} logAudit={(action, target, detail) => logAudit(session, action, target, detail)} />; break;
    case 'updates': content = <UpdatesPage members={members} isEn={isEn} t={t} />; break;
    case 'myPoints': content = <MyPointsPage transactions={transactions} tasks={tasks} teams={teams} member={myMember} ready={transactionsReady} appeals={appeals} onAppeal={submitAppeal} reports={reports} signups={signups} {...shared} />; break;
    case 'pointsManagement': content = <PointsManagement transactions={transactions} setTransactions={setTransactions} members={activeMembersWithPoints} isAdmin={role === 'admin'} appeals={appeals} onResolveAppeal={resolveAppeal} {...shared} />; break;
    case 'analytics': content = <AnalyticsPage teams={teamView} monthlyTrend={monthlyTrend} transactions={transactions} tasks={tasks} members={activeMembers} {...shared} />; break;
    case 'hallAdmin': content = <HallAdmin notify={notify} lang={language} session={session} />; break;
    case 'openmicJudge': content = canOpenMicJudge
      ? <OpenMicJudgePage isEn={isEn} notify={notify} session={session} />
      : <div className="card om-loading"><span>{isEn ? 'Checking Open Mic access…' : '正在校验开放麦权限…'}</span></div>; break;
    case 'openmicAdmin': content = <OpenMicAdminPage isEn={isEn} notify={notify} session={session} />; break;
    case 'settings': content = <SettingsPage {...shared} notifications={notifications} myTeam={myMember?.team || ''} session={session} role={role} orgSettings={orgSettings} onOrgSettings={setOrgSettings} onSessionUpdate={onSessionUpdate} language={language} teams={teamView} members={members} tasks={tasks} reports={reports} transactions={transactions} reserves={reserves} />; break;
    case 'dashboard': content = role === 'admin'
      ? <Dashboard teams={teamView} reports={reports} tasks={tasks} members={activeMembersWithPoints} transactions={transactions} monthlyTrend={monthlyTrend} greeting={greetingText} greetingLine={greetingLine} {...shared} />
      : <PersonalDashboard member={myMember} members={activeMembersWithPoints} tasks={tasks} reports={reports} transactions={transactions} role={role} greeting={greetingText} greetingLine={greetingLine} {...shared} />;
      break;
    default: content = <Dashboard teams={teamView} reports={reports} tasks={tasks} members={activeMembersWithPoints} transactions={transactions} monthlyTrend={monthlyTrend} greeting={greetingText} greetingLine={greetingLine} {...shared} />;
  }

  return <LanguageContext.Provider value={language}><div className={`app-shell ${sidebarCollapsed ? 'has-collapsed-sidebar' : ''}`}>
    <a className="skip-link" href="#main-content">{isEn ? 'Skip to main content' : '跳到主要内容'}</a>
    {sidebarOpen && <div className="sidebar-scrim" aria-hidden="true" onClick={() => setSidebarOpen(false)} />}
    <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${sidebarOpen ? 'open' : ''}`} aria-label={isEn ? 'Main navigation' : '主导航'}>
      <div className="sidebar-head">
        <button type="button" className="brand" aria-label={isEn ? 'Go to dashboard' : '返回工作台首页'} onClick={() => navigate('dashboard')}>
          <img className="brand-lockup" src="/assets/brand-lockup.svg" alt="TEDxZizhuPark Team Hub" />
          <span className="brand-mini" aria-hidden="true">x</span>
        </button>
        <button type="button" className="sidebar-toggle" aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? (isEn ? 'Expand sidebar' : '展开侧栏') : (isEn ? 'Collapse sidebar' : '收起侧栏')} title={sidebarCollapsed ? (isEn ? 'Expand sidebar' : '展开侧栏') : (isEn ? 'Collapse sidebar' : '收起侧栏')} onClick={toggleSidebarCollapsed}>
          {sidebarCollapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
        </button>
      </div>
      <label className="year-switch">
        <CalendarDays size={14} />
        <select value={activeYear} onChange={e => setActiveYear(Number(e.target.value))} aria-label={isEn ? 'Season' : '年度'}>
          {YEAR_OPTIONS.map(year => <option key={year} value={year}>{isEn ? `${year} season` : `${year} 年度`}</option>)}
        </select>
        <ChevronDown size={13} />
      </label>
      <nav className="side-nav" aria-label={isEn ? 'Primary' : '功能导航'}>
        {navGroups.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(item => {
          const Icon = item.icon;
          const pendingReports = reports.filter(r => r.status === '审核中' || r.status === '待修改').length;
          return <button key={item.id} type="button" aria-current={activePage === item.id ? 'page' : undefined} title={sidebarCollapsed ? item.label : undefined} aria-label={sidebarCollapsed ? item.label : undefined} className={`nav-item ${activePage === item.id ? 'active' : ''}`} onClick={() => item.external ? window.open(item.external, '_blank', 'noopener') : navigate(item.id)}><Icon size={16} strokeWidth={1.6} aria-hidden="true" /><span>{item.label}</span>{item.badge && pendingReports > 0 && <em aria-label={isEn ? `${pendingReports} pending` : `${pendingReports} 项待处理`}>{pendingReports}</em>}</button>;
        })}</div>)}
      </nav>
      <div className="sidebar-bottom">
        <button type="button" aria-current={activePage === 'updates' ? 'page' : undefined} title={sidebarCollapsed ? t('updatesTitle') : undefined} aria-label={sidebarCollapsed ? t('updatesTitle') : undefined} className={`nav-item ${activePage === 'updates' ? 'active' : ''}`} onClick={() => navigate('updates')}><History size={16} strokeWidth={1.6} aria-hidden="true" /><span>{t('updatesTitle')}</span></button>
        <button type="button" aria-current={activePage === 'settings' ? 'page' : undefined} title={sidebarCollapsed ? t('settings') : undefined} aria-label={sidebarCollapsed ? t('settings') : undefined} className={`nav-item ${activePage === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}><Settings size={16} strokeWidth={1.6} aria-hidden="true" /><span>{t('settings')}</span></button>
        <GuideButton isEn={isEn} onClick={() => setGuide({})} />
        <div className="profile-wrap">
          <button type="button" className="profile" aria-haspopup="menu" aria-expanded={profileOpen} aria-label={isEn ? `Account menu: ${displayName}` : `账号菜单：${displayName}`} onClick={() => setProfileOpen(!profileOpen)}><Avatar name={displayName} src={userAvatar} /><div><strong>{displayName}</strong><span>{roleLabel(role, isEn)}</span></div><MoreHorizontal size={18} aria-hidden="true" /></button>
          {profileOpen && <div className="profile-menu" role="menu"><div className="profile-menu-title">{session.email}</div><div className="profile-menu-role">{roleLabel(role, isEn)}{session.prefs.team ? ` · ${session.prefs.team}` : ''}</div><hr /><button type="button" role="menuitem" onClick={async () => { setProfileOpen(false); await onLogout(); }}><LogOut size={15} aria-hidden="true" /><span>{t('signOut')}</span></button></div>}
        </div>
      </div>
    </aside>

    <div className="main-shell">
      {syncing && <div className="sync-bar" role="progressbar" aria-label={isEn ? 'Syncing data' : '正在同步数据'}><i /></div>}
      <header className="topbar">
        <div className="topbar-left">{sidebarCollapsed && <button type="button" className="icon-button sidebar-expand-btn" aria-label={isEn ? 'Expand sidebar' : '展开侧栏'} title={isEn ? 'Expand sidebar' : '展开侧栏'} onClick={toggleSidebarCollapsed}><PanelLeftOpen size={18} aria-hidden="true" /></button>}<button type="button" className="mobile-menu icon-button" aria-label={isEn ? 'Open navigation' : '打开导航菜单'} onClick={() => setSidebarOpen(true)}><Menu size={21} /></button><span className="breadcrumb-root">TEDx 紫竹</span><ChevronRight size={14} aria-hidden="true" /><strong>{(pageMetaForRole[activePage] || pageMeta[activePage] || ['', ''])[0]}</strong></div>
        <div className="topbar-right">
          <div className="global-search"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} onFocus={() => setSearchFocus(true)} placeholder={t('searchPlaceholder')} /><kbd>⌘ K</kbd>{searchFocus && search && <div className="search-results">{searchResults.length ? searchResults.map((r, i) => <button key={i} onClick={() => { r.action(); setSearch(''); setSearchFocus(false); }}><span>{r.type}</span><div><strong>{r.title}</strong><small>{r.subtitle}</small></div><ChevronRight size={15} /></button>) : <div className="search-empty">{isEn ? `No results for “${search}”` : `没有找到“${search}”相关内容`}</div>}</div>}</div>
          <div className="language-switcher"><button type="button" className="language-button" aria-haspopup="menu" aria-expanded={languageOpen} aria-label={isEn ? 'Switch language, current English' : '切换语言，当前中文'} onClick={() => { setLanguageOpen(!languageOpen); setNotificationsOpen(false); }}><Globe2 size={16} aria-hidden="true" /><span>{isEn ? 'English' : '中文'}</span><ChevronDown size={13} aria-hidden="true" /></button>{languageOpen && <div className="language-menu" role="menu">{[['zh', '中文', '简体中文'], ['en', 'English', 'English interface']].map(([key, label, hint]) => <button type="button" role="menuitemradio" aria-checked={language === key} key={key} onClick={() => { setLanguage(key); setLanguageOpen(false); notify(key === 'en' ? 'Interface language updated' : '界面语言已切换'); }}><div><strong>{label}</strong><small>{hint}</small></div>{language === key && <Check size={15} />}</button>)}</div>}</div>
          <A11yButton isEn={isEn} from={PAGE_PATHS[activePage] || '/'} />
          <div className="notification-wrap">
            <button type="button" className="icon-button notification-button" aria-label={unreadCount > 0 ? (isEn ? `Notifications, ${unreadCount} unread` : `通知，${unreadCount} 条未读`) : (isEn ? 'Notifications' : '通知')} aria-haspopup="true" aria-expanded={notificationsOpen} onClick={() => { setNotificationsOpen(!notificationsOpen); setLanguageOpen(false); }}>
              <Bell size={19} aria-hidden="true" />
              {unreadCount > 0 && <i className="notification-dot" aria-hidden="true">{unreadCount > 9 ? '9+' : unreadCount}</i>}
            </button>
            {notificationsOpen && <div className="notifications-panel">
              <div className="notifications-title">
                <strong>{t('notifications')}{unreadCount > 0 ? ` · ${unreadCount}` : ''}</strong>
                <button onClick={markAllInboxRead} disabled={!unreadCount}>{t('markAllRead')}</button>
              </div>
              {myInbox.length ? <div className="notification-list">{myInbox.slice(0, 12).map(msg => <button
                className={`notification-item ${msg.is_read ? '' : 'unread'}`}
                key={msg.id}
                onClick={() => {
                  markInboxRead(msg);
                  const target = String(msg.link || '').replace(/^\/+/, '');
                  if (target) { navigate(target); setNotificationsOpen(false); }
                }}
              >
                <span className="notification-icon">{msg.type === 'points' ? <Coins size={17} /> : msg.type === 'event' ? <CalendarDays size={17} /> : msg.type === 'task' ? <CheckSquare size={17} /> : msg.type === 'appeal' ? <MessageSquare size={17} /> : <Bell size={17} />}</span>
                <div className="notification-body">
                  <strong>{msg.title}</strong>
                  {msg.body ? <p>{msg.body}</p> : null}
                  <small>{msg.created}</small>
                </div>
                {msg.is_read ? null : <i className="inbox-unread-dot" />}
              </button>)}</div> : <div className="search-empty">{isEn ? 'No notifications — all caught up.' : '暂无通知，一切正常。'}</div>}
              <button className="all-notifications" onClick={() => { setNotificationsOpen(false); notify(isEn ? 'You are all caught up' : '已展示全部站内通知'); }}>{t('viewAllNotifications')}<ChevronRight size={14} /></button>
            </div>}
          </div>
          <Button icon={Plus} onClick={() => setModal({ type: 'newTask' })}>{t('newTask')}</Button>
        </div>
      </header>
      {!online && <div className="app-banner offline" role="alert"><WifiOff size={16} aria-hidden="true" /><span>{isEn ? 'You are offline. Changes may not be saved until the connection returns.' : '网络已断开，修改可能无法保存；恢复联网后会自动重新同步。'}</span></div>}
      {online && apiError && <div className="app-banner error" role="alert"><CircleAlert size={16} aria-hidden="true" /><span>{apiError.message}</span><button type="button" className="app-banner-action" onClick={retrySync}>{isEn ? 'Retry' : '重试'}</button><button type="button" className="app-banner-close" aria-label={isEn ? 'Dismiss' : '关闭提示'} onClick={() => setApiError(null)}><X size={15} /></button></div>}
      <main className="main-content" id="main-content" tabIndex={-1} onClick={() => { if (searchFocus) setSearchFocus(false); }}>{content}</main>
      <footer className="app-footer"><span>TEDxZizhuPark Team Hub · {t('footerTagline')}</span><span>Ideas change everything.</span></footer>
    </div>

    {modal?.type === 'newTask' && <TaskForm teams={teams} members={activeMembers} defaultTeam={myMember?.team || ''} defaultOwner={myMember?.name || ''} isEn={isEn} onClose={closeModal} onSave={task => {
      const crew = [...new Set([task.owner, ...(task.collaborators || [])].filter(Boolean))];
      const created = { ...task, id: Date.now(), progress: task.status === '已完成' ? 100 : 0, collaborators: crew };
      setTasks(prev => [created, ...prev]);
      const credited = created.status === '已完成' ? creditTaskPoints(created, { silent: true }) : false;
    const creditedLabel = credited === '待审核' ? ` · ${created.points} 分待审核` : (credited ? ` · ${created.points} pts credited to ${created.owner}` : '');
      closeModal();
      notify(isEn
        ? `Task created${creditedLabel}`
        : `新任务已创建${credited === '待审核' ? `，${created.points} 分待审核` : (credited ? `，${created.points} 分已记入 ${created.owner}` : '并通知负责人')}`);
      notifyFeishu('event.created', { title: '新建活动/任务', summary: 'Team Hub 中创建了新的活动或任务。', fields: [['任务', task.title || '—'], ['所属团队', task.team || '—'], ['负责人', task.owner || '—'], ['截止日期', task.due || '—']] });
      // 站内通知 + 负责人飞书单聊（未绑定飞书时服务端自动跳过，不影响创建）
      (created.collaborators || []).forEach(name => notifyPerson({
        member: name, type: 'task',
        title: name === created.owner ? '你有一个新任务' : '你被加入了一个任务',
        body: `${created.title}${created.due ? ` · 截止 ${created.due}` : ''}`,
        link: '/tasks',
        fields: [['任务', created.title || '—'], ['团队', created.team || '—'], ['负责人', created.owner || '—'], ['截止', created.due || '—'], ['优先级', created.priority || '普通']],
      }));
    }} />}
    {modal?.type === 'taskDetail' && (() => {
      const liveTask = tasks.find(item => item.id === modal.data.id) || modal.data;
      return <TaskDetail
        task={liveTask}
        teams={teams}
        members={activeMembers}
        transactions={transactions}
        isEn={isEn}
        creditPoints={creditTaskPoints}
        notify={notify}
        onClose={closeModal}
        onSave={(patch, { credit } = {}) => {
          const next = {
            ...liveTask,
            ...patch,
            progress: patch.status === '已完成' ? 100 : (patch.status === '未开始' ? 0 : (liveTask.progress || 0)),
            collaborators: [...new Set([patch.owner || liveTask.owner, ...((patch.collaborators ?? liveTask.collaborators) || [])].filter(Boolean))],
          };
          setTasks(prev => prev.map(item => item.id === liveTask.id ? next : item));
          const credited = credit ? creditTaskPoints(next, { silent: true }) : false;
          notify(isEn
            ? `Task updated${credited ? ` · ${next.points} pts credited` : ''}`
            : `任务已更新${credited ? `，${next.points} 分已入账` : ''}`);
        }}
        onDelete={task => {
          removeRow('tasks', task.id);
          setTasks(prev => prev.filter(item => item.id !== task.id));
          closeModal();
          notify(isEn ? 'Task deleted' : '任务已删除');
        }}
      />;
    })()}
    {modal?.type === 'reportReview' && <ReportReview report={modal.data} tasks={tasks} isEn={isEn} onClose={closeModal} onApprove={() => approveReport(modal.data)} onReturn={comment => returnReport(modal.data, comment)} />}
    {modal?.type === 'reportEditor' && <ReportEditor
      report={modal.data}
      teams={teams}
      members={activeMembers}
      tasks={tasks}
      defaultTeam={myMember?.team || ''}
      isEn={isEn}
      onClose={closeModal}
      onSave={(data, submit, extra = {}) => {
        const reportId = modal.data?.id || `rp_${Date.now()}`;
        const existing = reports.find(item => item.id === reportId);
        const next = {
          ...(existing || {}),
          ...data,
          id: reportId,
          leader: myMember?.name || existing?.leader || '',
          submitted: submit ? new Date().toLocaleDateString('zh-CN') : (existing?.submitted || ''),
          year: new Date().getFullYear(),
          status: submit ? '审核中' : '填写中',
        };
        setReports(prev => (existing ? prev.map(item => (item.id === reportId ? next : item)) : [next, ...prev]));
        // 月报里新增的任务写回任务表，任务页立刻可见
        if (extra.tasks?.length) {
          setTasks(prev => [...extra.tasks.map((task, i) => ({ ...task, id: Date.now() + i })), ...prev]);
        }
        // 成员参与记录落到 monthly_member_records，供审核与追溯
        if (extra.records?.length) {
          syncTable('monthly_member_records', extra.records.map((record, i) => ({
            id: `mmr_${reportId}_${i}`,
            report_id: reportId,
            member: record.name,
            participation: record.status,
            event_count: Number(record.events) || 0,
            suggested_points: Number(record.points) || 0,
            follow_up: record.followUp ? '需要跟进' : '',
          }))).catch(() => {});
        }
        closeModal();
        notify(submit ? '月报已提交，等待管理员审核' : '月报草稿已保存');
        if (submit) notifyFeishu('workload.submitted', { title: '月度工作量已提交', summary: '组长提交了本月团队月报，等待审核。', fields: [['团队', next.team || '—'], ['月份', next.month || '—'], ['任务数', next.tasks ?? 0], ['参与成员', next.active ?? 0], ['状态', '待审核']] });
      }}
    />}
    {modal?.type === 'memberDetail' && (() => {
      // 始终渲染最新的成员对象：编辑或飞书同步后，档案弹窗立即反映新数据。
      const liveMember = members.find(m => m.id === modal.data.id) || modal.data;
      return <MemberDetail
        member={liveMember}
        transactions={transactions}
        tasks={tasks}
        teams={teams}
        isAdmin={role === 'admin'}
        onClose={closeModal}
        exportCsv={exportCsv}
        notify={notify}
        isEn={isEn}
        language={language}
        onUpdate={patch => setMembers(prev => prev.map(m => m.id === modal.data.id ? { ...m, ...patch } : m))}
        onReload={async () => { await reloadCloud(); closeModal(); }}
      />;
    })()}
    {modal?.type === 'newMember' && <MemberForm teams={teams} defaultTeam={myMember?.team || ''} onClose={closeModal} onSave={member => { setMembers(prev => [...prev, { ...member, id: Date.now(), points: 0, monthPoints: 0, tasks: 0, events: 0, status: '正常', member_status: 'active' }]); closeModal(); notify(`已邀请 ${member.name} 加入 Team Hub`); }} />}
    {modal?.type === 'reserveForm' && <ReserveForm teams={teams} isEn={isEn} onClose={closeModal} onSave={form => { setReserves(prev => [{ ...form, id: Date.now(), created: new Date().toLocaleDateString('zh-CN') }, ...prev]); closeModal(); notify(isEn ? 'Added to the reserve volunteer roster' : '已加入后备现场志愿者档案'); }} />}
    {modal?.type === 'pointsAdjust' && role === 'admin' && <PointsAdjust members={activeMembersWithPoints} onClose={closeModal} onSave={tx => {
      const record = { ...tx, id: `PT${Date.now()}`, date: '刚刚' };
      setTransactions(prev => [record, ...prev]);
      logAudit(session, '积分调整', record.member, `${record.points > 0 ? '+' : ''}${record.points} 分 · ${record.source || ''} · ${record.status}`);
      closeModal();
      if (record.status === '待审核') {
        notify('积分流水已提交，等待审核入账');
        return;
      }
      notify('积分调整已入账，操作已记入审计日志');
      pushFeishu('points.created', { title: '积分变动通知', summary: 'Team Hub 中记录了一条已入账的积分流水。', fields: [['成员', record.member || '—'], ['所属团队', record.team || '—'], ['积分变化', `${record.points > 0 ? '+' : ''}${record.points ?? 0}`], ['来源', record.source || '—'], ['原因', record.reason || '—'], ['操作人', displayName]] });
    }} />}
    {modal?.type === 'teamDetail' && (() => {
      const liveTeam = teamView.find(t => t.id === modal.data.id) || modal.data;
      return <TeamDetail team={liveTeam} onClose={closeModal} navigate={navigate} reports={reports} tasks={tasks} members={activeMembers} isEn={isEn} />;
    })()}
    {guide && <OnboardingGuide role={role} isEn={isEn} initialKey={guide.topic || ''} onClose={() => setGuide(null)} onNavigate={page => { setGuide(null); navigate(page); }} />}
    {toast && <Toast message={toast} onClose={() => setToast('')} />}
  </div></LanguageContext.Provider>;
}

function Dashboard({ teams, reports, tasks, members, transactions, monthlyTrend = [], navigate, setModal, exportCsv, t, isEn, greeting, greetingLine = '' }) {
  const [chartMetric, setChartMetric] = useState('workload');
  const [teamFilter, setTeamFilter] = useState('全部团队');
  const shownTeams = teamFilter === '全部团队' ? teams : teams.filter(team => team.status === teamFilter);
  const teamCount = teams.length;
  const submitted = reports.filter(report => !['未开始', '填写中'].includes(report.status)).length;
  const approved = reports.filter(report => report.status === '已通过').length;
  const underReview = reports.filter(report => report.status === '审核中').length;
  const revision = reports.filter(report => report.status === '待修改').length;
  const notSubmitted = Math.max(0, teamCount - reports.length);
  const progress = teamCount ? Math.round(submitted / teamCount * 100) : 0;
  const totalPoints = transactions.reduce((sum, item) => sum + (Number(item.points) || 0), 0);
  const doneTasks = tasks.filter(item => item.status === '已完成').length;
  const ranked = [...members].sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0)).slice(0, 5);
  const leadName = team => team.leader || (isEn ? 'To be assigned' : '待指定');
  const recent = tasks.slice(0, 3);
  const completion = team => team.tasks ? Math.round((Number(team.done) || 0) / team.tasks * 100) : 0;
  // 趋势图与概览数字直接来自真实记录（任务工时 / 月报工时 / 积分流水）。
  const trendData = monthlyTrend;
  const metricTotal = trendData.reduce((sum, item) => sum + (Number(item[chartMetric]) || 0), 0);
  const activeMonths = trendData.filter(item => Number(item[chartMetric]) > 0).length;
  const monthlyAverage = activeMonths ? Math.round(metricTotal / activeMonths) : 0;
  const nowMonth = new Date().getMonth() + 1;
  const monthActiveCount = new Set(transactions.filter(tx => monthIndex(tx) === nowMonth).map(tx => tx.member).filter(Boolean)).size;
  const hasTrendData = metricTotal > 0;
  const nowDate = new Date();
  const monthLabelFull = isEn
    ? nowDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : `${nowDate.getFullYear()} 年 ${nowDate.getMonth() + 1} 月`;
  const daysToDeadline = Math.max(0, Math.ceil((new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 1) - nowDate) / 86400000));
  const reportCycleLabel = isEn ? `${nowDate.toLocaleDateString('en-US', { month: 'long' })} team reports are open` : `${nowDate.getMonth() + 1} 月团队月报填报中`;
  const daysLeftLabel = isEn ? `${daysToDeadline} days until deadline` : `距截止还有 ${daysToDeadline} 天`;
  const cleanGreeting = String(greeting || '').replace(/[。.!！\s]+$/, '');
  const weekdayLabel = isEn ? nowDate.toLocaleDateString('en-US', { weekday: 'short' }) : `周${'日一二三四五六'[nowDate.getDay()]}`;
  const dateLabel = `${nowDate.getMonth() + 1} 月 ${nowDate.getDate()} 日 ${weekdayLabel}`;
  // 新管理员首次进入且组织数据为空：展示角色化空状态引导，而不是一屏全 0 的仪表盘。
  const completelyEmpty = !teamCount && !members.length && !tasks.length && !reports.length && !transactions.length;
  if (completelyEmpty) {
    return <div className="page dashboard-page">
      <PageTitle title={cleanGreeting} subtitle={[greetingLine, dateLabel].filter(Boolean).join(' · ')} />
      <RoleEmptyGuide guideKey="admin" isEn={isEn} onNavigate={navigate} />
    </div>;
  }

  return <div className="page dashboard-page">
    <PageTitle title={cleanGreeting} subtitle={[greetingLine, dateLabel].filter(Boolean).join(' · ')} actions={<><EventCountdown isEn={isEn} date={nowDate} /><Button variant="secondary" icon={Download} onClick={() => exportCsv(isEn ? 'Annual Team Data' : '年度团队数据')}>{t('exportData')}</Button></>} />

    <section className="deadline-banner">
      <div className="deadline-copy"><div><strong>{reportCycleLabel}</strong><span className="cue-meta"><i className="cue" />{daysLeftLabel}</span></div><p>{isEn ? `${submitted} of ${teamCount} reports submitted. ${notSubmitted} teams have not started yet.` : `已提交 ${submitted} / ${teamCount} 份月报，还有 ${notSubmitted} 个团队尚未完成填报。`}</p></div>
      <div className="deadline-progress"><div><span>{t('submissionProgress')}</span><strong>{progress}%</strong></div><div className="progress-track"><i style={{ width: `${progress}%` }} /></div></div>
      <Button variant="secondary" onClick={() => navigate('reports')}>{t('viewReports')}<ChevronRight size={15} /></Button>
    </section>

    <section className="metrics-grid">
      <MiniStat label={t('annualPoints')} value={totalPoints.toLocaleString()} suffix={isEn ? 'pts' : '分'} icon={Coins} note={isEn ? 'From credited transactions' : '来自已入账积分流水'} />
      <MiniStat label={t('activeMembers')} value={String(members.length)} suffix={isEn ? 'people' : '人'} icon={UsersRound} tone="blue" note={isEn ? 'Active curation team members' : '当前在编策展成员'} />
      <MiniStat label={t('monthlyTasks')} value={String(tasks.length)} suffix={isEn ? 'tasks' : '项'} icon={CheckSquare} tone="amber" note={isEn ? `${doneTasks} completed` : `已完成 ${doneTasks} 项`} />
      <MiniStat label={t('monthlyActiveMembers')} value={String(monthActiveCount)} suffix={isEn ? 'people' : '人'} icon={Activity} tone="green" note={isEn ? 'Members with points this month' : '本月产生积分记录的成员'} />
    </section>

    <section className="dashboard-main-grid">
      <div className="card team-overview-card">
        <div className="card-header"><div><h2>{t('teamOverview')}</h2><p>{t('teamOverviewSub')}</p></div><button className="text-button" onClick={() => navigate('teams')}>{t('viewAll')}<ChevronRight size={14} /></button></div>
        <div className="card-tabs"><button className={teamFilter === '全部团队' ? 'active' : ''} onClick={() => setTeamFilter('全部团队')}>{t('allTeams')} <span>{teamCount}</span></button><button className={teamFilter === '审核中' ? 'active' : ''} onClick={() => setTeamFilter('审核中')}>{t('pendingReview')} <span>{underReview}</span></button><button className={teamFilter === '待修改' ? 'active' : ''} onClick={() => setTeamFilter('待修改')}>{t('revisionNeeded')} <span>{revision}</span></button></div>
        <div className="table-wrap"><table className="data-table team-table"><thead><tr><th>{t('team')}</th><th>{t('monthlyTasks')}</th><th>{isEn ? 'Completion' : '任务完成率'}</th><th>{t('activePeople')}</th><th>{isEn ? 'Report Status' : '月报状态'}</th><th /></tr></thead><tbody>{shownTeams.map(team => <tr key={team.id} onClick={() => setModal({ type: 'teamDetail', data: team })}><td><div className="team-name-cell"><span className="team-mark">{team.short}</span><div><strong>{team.name}</strong><small>{isEn ? `Lead · ${leadName(team)}` : `组长 · ${leadName(team)}`}</small></div></div></td><td><strong>{team.tasks}</strong><span className="table-sub"> / {team.done} {isEn ? 'completed' : '已完成'}</span></td><td><div className="completion-cell"><div className="progress-track"><i style={{ width: `${completion(team)}%` }} /></div><span>{completion(team)}%</span></div></td><td>{team.active}<span className="table-sub"> / {team.members}</span></td><td><StatusBadge>{team.status}</StatusBadge></td><td><ChevronRight size={15} className="muted" /></td></tr>)}</tbody></table>{shownTeams.length === 0 && <EmptyState title={isEn ? 'No matching teams' : '当前没有匹配团队'} description={isEn ? 'Try another filter.' : '切换其他筛选条件查看。'} />}</div>
      </div>

      <div className="card report-progress-card">
        <div className="card-header"><div><h2>{t('reportProgress')}</h2><p>{monthLabelFull}</p></div></div>
        <div className="report-figure"><strong>{submitted}<span> / {teamCount}</span></strong><small>{t('submitted')}</small></div>
        <div className="stacked-bar" aria-hidden="true">
          <i className="is-approved" style={{ width: `${teamCount ? approved / teamCount * 100 : 0}%` }} />
          <i className="is-review" style={{ width: `${teamCount ? underReview / teamCount * 100 : 0}%` }} />
          <i className="is-revision" style={{ width: `${teamCount ? revision / teamCount * 100 : 0}%` }} />
        </div>
        <ul className="report-rows">
          <li><i className="dot green" /><span>{t('approved')}</span><b>{approved}</b></li>
          <li><i className="dot amber" /><span>{t('underReview')}</span><b>{underReview}</b></li>
          <li><i className="dot red" /><span>{t('revisionNeeded')}</span><b>{revision}</b></li>
          <li><i className="dot gray" /><span>{t('notSubmitted')}</span><b>{notSubmitted}</b></li>
        </ul>
        <button className="full-secondary-button" onClick={() => navigate('reports')}>{t('manageAllReports')}<ArrowUpRight size={15} /></button>
      </div>
    </section>

    <section className="dashboard-chart-grid">
      <div className="card trend-card">
        <div className="card-header"><div><h2>{t('orgTrend')}</h2><p>{t('orgTrendSub')}</p></div><div className="segmented small"><button className={chartMetric === 'workload' ? 'active' : ''} onClick={() => setChartMetric('workload')}>{t('workload')}</button><button className={chartMetric === 'active' ? 'active' : ''} onClick={() => setChartMetric('active')}>{t('activePeople')}</button></div></div>
        <div className="chart-summary"><strong>{metricTotal.toLocaleString()}<small>{chartMetric === 'workload' ? (isEn ? ' hrs' : ' 小时') : (isEn ? ' people' : ' 人')}</small></strong>{hasTrendData && <span className="trend-up"><TrendingUp size={14} />{isEn ? `avg ${monthlyAverage}` : `月均 ${monthlyAverage}`}</span>}<span>{chartMetric === 'workload' ? (isEn ? 'Annual workload' : '年度累计工作量') : (isEn ? 'Participating people' : '参与人数累计')}</span></div>
        {hasTrendData ? <Suspense fallback={<ChartFallback />}><Charts.TrendChart data={trendData} metric={chartMetric} name={chartMetric === 'workload' ? t('workload') : t('activePeople')} unit={chartMetric === 'workload' ? 'h' : ''} /></Suspense> : <div className="chart-empty"><span>暂无逐月记录</span><small>任务、月报与积分流水产生后，这里会显示逐月曲线</small></div>}
      </div>

      <div className="card leaderboard-card">
        <div className="card-header"><div><h2>{t('annualLeaderboard')}</h2><p>{t('leaderboardSub')}</p></div><button className="text-button" onClick={() => navigate('pointsManagement')}>{t('allRankings')}<ChevronRight size={14} /></button></div>
        {ranked.length ? <div className="leader-list">{ranked.map((member, index) => <div className="leader-item" key={member.id}><span className={`rank rank-${index + 1}`}>{index + 1}</span><Avatar name={member.name} src={member.avatar} size="sm" /><div><strong>{member.name}</strong><small>{member.team}</small></div><span className="leader-points">{member.points}<small>{isEn ? 'pts' : '分'}</small></span></div>)}</div> : <EmptyState title={isEn ? 'No rankings yet' : '暂无积分排名'} description={isEn ? 'Rankings appear once members earn points.' : '成员产生积分后，这里会显示年度贡献榜。'} />}
        <div className="my-rank"><span>{isEn ? 'Organization total' : '组织累计'}</span><strong>{totalPoints}</strong><i /><span>{isEn ? 'pts' : '分'}</span><button onClick={() => navigate('myPoints')}>{t('viewMyPoints')}<ChevronRight size={13} /></button></div>
      </div>
    </section>

    <section className="card activity-card"><div className="card-header"><div><h2>{t('recentActivity')}</h2><p>{t('recentActivitySub')}</p></div><button className="text-button" onClick={() => navigate('tasks')}>{t('allActivity')}<ChevronRight size={14} /></button></div>
      {recent.length ? <div className="activity-list">{recent.map(task => {
        const owner = resolveMember(members, task.owner);
        const ownerName = owner?.name || task.owner || (isEn ? 'Team' : '团队');
        return <div className="activity-item" key={task.id}>
          <Avatar name={ownerName} src={owner?.avatar} size="sm" />
          <div>
            <p><strong>{ownerName}</strong> {isEn ? `updated “${task.title}”` : `更新了任务「${task.title}」`}</p>
            <span>{task.team || '—'} · {displayValue(task.status, isEn ? 'en' : 'zh')}</span>
          </div>
          <span className="activity-type">{task.status === '已完成' ? <CheckSquare size={16} /> : <Clock3 size={16} />}</span>
        </div>;
      })}</div> : <EmptyState title={isEn ? 'No activity yet' : '暂无团队动态'} description={isEn ? 'New tasks will show up here.' : '新建任务后，这里会记录团队动态。'} />}
    </section>
  </div>;
}

/**
 * 普通成员 / 组长的首页：只呈现与自己有关的信息。
 * 组织级的「年度驾驶舱」仅超级管理员可见（见 Dashboard）。
 */
function PersonalDashboard({ member, members = [], tasks = [], reports = [], transactions = [], role = 'member', navigate, setModal, isEn, greeting, greetingLine = '', nowDate = new Date() }) {
  const L = (zh, en) => (isEn ? en : zh);
  const zh = !isEn;
  const mine = name => {
    const hit = resolveMember(members, name);
    return Boolean(hit && member && hit.id === member.id);
  };
  const myTx = transactions.filter(tx => mine(tx.member));
  const totalPoints = myTx.reduce((sum, tx) => sum + (Number(tx.points) || 0), 0);
  const thisMonth = nowDate.getMonth() + 1;
  const monthPoints = myTx.filter(tx => monthIndex(tx) === thisMonth).reduce((sum, tx) => sum + (Number(tx.points) || 0), 0);
  const myTasks = tasks.filter(task => mine(task.owner));
  const openTasks = myTasks.filter(task => task.status !== '已完成');
  const doneTasks = myTasks.filter(task => task.status === '已完成');
  const myTeam = member?.team || '';
  const teamMembers = members.filter(m => m.team === myTeam);
  const teamTasks = tasks.filter(task => task.team === myTeam);
  const teamDone = teamTasks.filter(task => task.status === '已完成').length;
  const monthKey = `${thisMonth} 月`;
  const teamReport = reports.find(r => r.team === myTeam && (!r.month || String(r.month).includes(`${thisMonth}`))) || reports.find(r => r.team === myTeam) || null;
  const reportStatus = teamReport?.status || (zh ? '未开始' : 'Not started');
  const ranked = members.map(m => ({
    id: m.id,
    points: transactions.filter(tx => { const hit = resolveMember(members, tx.member); return hit && hit.id === m.id; })
      .reduce((sum, tx) => sum + (Number(tx.points) || 0), 0),
  })).sort((a, b) => b.points - a.points);
  const myRank = ranked.findIndex(row => row.id === member?.id) + 1;
  const recent = teamTasks.slice(0, 4);
  const weekdayLabel = isEn ? nowDate.toLocaleDateString('en-US', { weekday: 'short' }) : `周${'日一二三四五六'[nowDate.getDay()]}`;
  const dateLabel = isEn
    ? nowDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : `${thisMonth} 月 ${nowDate.getDate()} 日 ${weekdayLabel}`;
  const isLeader = role === 'leader';
  const cleanGreeting = String(greeting || '').replace(/[。.!！\s]+$/, '');
  // 新成员 / 新组长首次登录：工作台尚无任务、积分与团队动态时，展示角色化上手引导。
  const isBlank = isLeader ? (!teamMembers.length && !teamTasks.length && !myTx.length) : (!myTasks.length && !myTx.length && !teamTasks.length);
  if (isBlank) {
    return <div className="page dashboard-page">
      <PageTitle title={cleanGreeting} subtitle={[greetingLine, dateLabel].filter(Boolean).join(' · ')} actions={<EventCountdown isEn={isEn} date={nowDate} />} />
      <RoleEmptyGuide guideKey={isLeader ? 'leader' : 'member'} isEn={isEn} onNavigate={navigate} />
    </div>;
  }

  return <div className="page dashboard-page">
    <PageTitle title={cleanGreeting} subtitle={[greetingLine, dateLabel].filter(Boolean).join(' · ')} actions={<EventCountdown isEn={isEn} date={nowDate} />} />

    <section className="metrics-grid">
      {isLeader ? <>
        <MiniStat label={L('本组在编成员', 'Team members')} value={String(teamMembers.length)} suffix={L('人', 'people')} note={myTeam || '—'} />
        <MiniStat label={L('本组本月任务', 'Team tasks')} value={String(teamTasks.length)} suffix={L('项', 'tasks')} note={L(`已完成 ${teamDone} 项`, `${teamDone} completed`)} />
        <MiniStat label={L('本组月报', 'Team report')} value={<span className="metric-text">{displayValue(reportStatus, isEn ? 'en' : 'zh')}</span>} note={L('本月填报状态', 'This month')} />
        <MiniStat label={L('我的待办', 'My open tasks')} value={String(openTasks.length)} suffix={L('项', 'tasks')} note={L(`年度积分 ${totalPoints}`, `${totalPoints} pts this year`)} />
      </> : <>
        <MiniStat label={L('年度累计积分', 'Annual points')} value={String(totalPoints)} suffix={L('分', 'pts')} note={L('来自已入账流水', 'Credited transactions')} />
        <MiniStat label={L('本月新增积分', 'This month')} value={String(monthPoints)} suffix={L('分', 'pts')} note={monthKey} />
        <MiniStat label={L('我的待办', 'My open tasks')} value={String(openTasks.length)} suffix={L('项', 'tasks')} note={L(`已完成 ${doneTasks.length} 项`, `${doneTasks.length} completed`)} />
        <MiniStat label={L('我在小组的排名', 'Team rank')} value={myRank && totalPoints > 0 ? `#${myRank}` : '—'} note={totalPoints > 0 ? (myTeam || '—') : L('有积分后显示排名', 'Appears once you earn points')} />
      </>}
    </section>

    <section className="dashboard-main-grid">
      <div className="card">
        <div className="card-header"><div><h2>{L('我的任务', 'My tasks')}</h2><p>{L('由我负责、还没完成的工作', 'Work I own and have not finished')}</p></div></div>
        {openTasks.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>{L('任务', 'Task')}</th><th>{L('所属团队', 'Team')}</th><th>{L('截止', 'Due')}</th><th>{L('状态', 'Status')}</th></tr></thead>
          <tbody>{openTasks.slice(0, 6).map(task => <tr key={task.id}><td><div className="task-title-cell"><div><strong>{task.title}</strong><small>{task.project || '—'}</small></div></div></td><td>{task.team || '—'}</td><td className="muted">{task.due || '—'}</td><td><StatusBadge>{task.status}</StatusBadge></td></tr>)}</tbody>
        </table></div> : <EmptyState title={L('暂无待办任务', 'No open tasks')} description={L('组长分配任务后会出现在这里。你也可以先浏览活动，或认识一下团队成员。', 'Tasks assigned by your lead will appear here. Meanwhile, browse events or meet your team.')}><button type="button" onClick={() => navigate('events')}>{L('浏览活动', 'Browse events')}</button><button type="button" onClick={() => navigate('teams')}>{L('查看团队', 'View teams')}</button></EmptyState>}
      </div>

      <div className="card">
        <div className="card-header"><div><h2>{L('本月状态', 'This month')}</h2><p>{myTeam || L('未分配团队', 'No team yet')}</p></div></div>
        <ul className="report-rows">
          <li><i className={`dot ${reportStatus === '已通过' ? 'green' : reportStatus === '待修改' ? 'red' : reportStatus === '审核中' ? 'amber' : 'gray'}`} /><span>{L('团队月报', 'Team report')}</span><b>{displayValue(reportStatus, isEn ? 'en' : 'zh')}</b></li>
          <li><i className="dot gray" /><span>{L('我的年度积分', 'My points')}</span><b>{totalPoints}</b></li>
          <li><i className="dot gray" /><span>{L('本月新增', 'This month')}</span><b>+{monthPoints}</b></li>
          <li><i className="dot gray" /><span>{L('小组排名', 'Team rank')}</span><b>{myRank && totalPoints > 0 ? `${myRank} / ${members.length}` : '—'}</b></li>
        </ul>
        <button className="full-secondary-button" onClick={() => navigate('myPoints')}>{L('查看我的积分明细', 'View my points')}<ChevronRight size={14} /></button>
        {isLeader && <button className="full-secondary-button" onClick={() => navigate('reports')}>{L('填写本组月报', 'Fill team report')}<ArrowUpRight size={14} /></button>}
      </div>
    </section>

    <section className="card activity-card">
      <div className="card-header"><div><h2>{L('团队动态', 'Team activity')}</h2><p>{L('本组正在发生的事', 'What is happening in my team')}</p></div></div>
      {recent.length ? <div className="activity-list single">{recent.map(task => {
        const owner = resolveMember(members, task.owner);
        return <div className="activity-item" key={task.id}>
          <Avatar name={owner?.name || task.owner || '?'} src={owner?.avatar} size="sm" />
          <div>
            <p><strong>{owner?.name || task.owner || '—'}</strong> {L(`负责「${task.title}」`, `owns “${task.title}”`)}</p>
            <span>{task.team || '—'} · {displayValue(task.status, isEn ? 'en' : 'zh')}</span>
          </div>
          <span className="activity-type">{task.status === '已完成' ? <CheckSquare size={16} /> : <Clock3 size={16} />}</span>
        </div>;
      })}</div> : <EmptyState title={L('暂无团队动态', 'No team activity yet')} description={L('本组创建任务后会显示在这里。先去活动页看看近期项目，或了解团队成员。', 'Team tasks will show up here. Browse upcoming events or meet your teammates in the meantime.')}><button type="button" onClick={() => navigate('events')}>{L('浏览活动', 'Browse events')}</button><button type="button" onClick={() => navigate('teams')}>{L('查看团队', 'View teams')}</button></EmptyState>}
    </section>
  </div>;
}

function ReportsPage({ reports, setReports, teams, myTeam = '', navigate, setModal, notify, exportCsv, t, isEn, language }) {
  const [filter, setFilter] = useState('全部');
  const [sending, setSending] = useState(false);
  // 「提醒未提交组长」：调用服务端通过飞书单聊真实发送，结果按实际送达数量提示。
  const remindLeaders = async () => {
    if (sending) return;
    setSending(true);
    const res = await feishuRemindLeaders();
    setSending(false);
    if (!res?.ok) {
      const reason = (res?.error === 'UNAUTHORIZED' || res?.error === 'FORBIDDEN')
        ? (isEn ? 'Sign in with Feishu as an admin or lead first' : '需要以管理员/组长身份通过飞书登录后才能发送提醒')
        : (res?.message || res?.error || (isEn ? 'unknown error' : '未知错误'));
      notify(isEn ? `Reminder failed: ${reason}` : `提醒发送失败：${reason}`);
      return;
    }
    if (!res.pending?.length) {
      notify(isEn ? 'Every team has already submitted this month' : '本月所有团队都已提交月报，无需提醒');
      return;
    }
    const skipped = (res.skipped || []).length;
    notify(isEn
      ? `Feishu reminders sent to ${res.sentCount} lead(s)${skipped ? `, ${skipped} skipped` : ''}`
      : `已通过飞书提醒 ${res.sentCount} 位组长${skipped ? `，${skipped} 位未能送达` : ''}`);
  };
  const now = new Date();
  const month = isEn ? now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`;
  const daysLeft = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth() + 1, 1) - now) / 86400000));
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const periodLabel = isEn
    ? `${now.toLocaleDateString('en-US', { month: 'long' })} 1 – ${lastDay}, 23:59`
    : `填报时间：${now.getMonth() + 1}月1日 — ${now.getMonth() + 1}月${lastDay}日 23:59`;
  const cycleLabel = isEn ? `${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} cycle` : `${now.getFullYear()} 年 ${now.getMonth() + 1} 月填报周期`;
  const filters = [['全部', t('all')], ['审核中', t('underReview')], ['已通过', t('approved')], ['待修改', t('revisionNeeded')], ['未提交', t('notSubmitted')]];
  const filtered = reports.filter(r => filter === '全部' || (filter === '未提交' ? ['未开始', '填写中'].includes(r.status) : r.status === filter));
  const teamCount = teams.length;
  const submittedCount = reports.filter(r => !['未开始', '填写中'].includes(r.status)).length;
  const pendingCount = reports.filter(r => r.status === '审核中').length;
  const approvedCount = reports.filter(r => r.status === '已通过').length;
  const totalHours = reports.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);
  const totalPoints = reports.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
  const notSubmittedCount = Math.max(0, teamCount - reports.length);
  return <div className="page">
    <PageTitle title={t('reportsTitle')} subtitle={t('reportsSubtitle')} actions={<><Button variant="secondary" icon={Download} onClick={() => exportCsv(isEn ? 'Monthly Team Reports' : '月度团队报告')}>{t('exportReports')}</Button><Button icon={Plus} onClick={() => setModal({ type: 'reportEditor', data: reports.find(r => myTeam && r.team === myTeam && ['填写中', '未开始', '待修改'].includes(r.status)) || reports.find(r => r.status === '填写中') || null })}>{t('fillMonthlyReport')}</Button></>} />
    <div className="report-month-banner"><div className="month-calendar"><span>{now.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</span><strong>{String(now.getDate()).padStart(2, '0')}</strong></div><div><h3>{cycleLabel}</h3><p>{periodLabel}</p></div><div className="month-banner-stat"><span>{t('submitted')}</span><strong>{submittedCount}<small>{isEn ? ` / ${teamCount} teams` : ` / ${teamCount} 团队`}</small></strong></div><div className="month-banner-stat"><span>{t('daysUntilDeadline')}</span><strong>{daysLeft}<small>{isEn ? ' days' : ' 天'}</small></strong></div><Button variant="secondary" onClick={remindLeaders} disabled={sending}>{sending ? (isEn ? 'Sending…' : '发送中…') : t('remindLeaders')}<Send size={15} /></Button></div>
    <div className="metrics-grid compact"><MiniStat label={t('pendingReports')} value={String(pendingCount)} suffix={isEn ? 'reports' : '份'} icon={ClipboardCheck} tone="amber" note={isEn ? 'Review within 3 working days' : '请在 3 个工作日内完成审核'} /><MiniStat label={t('approvedReports')} value={String(approvedCount)} suffix={isEn ? 'reports' : '份'} icon={CircleCheck} tone="green" note={isEn ? 'Approved this month' : '本月已通过'} /><MiniStat label={t('teamWorkload')} value={totalHours.toLocaleString()} suffix={isEn ? 'hrs' : '小时'} icon={Clock3} tone="blue" note={isEn ? 'From submitted reports' : '来自已提交月报'} /><MiniStat label={t('suggestedPoints')} value={String(totalPoints)} suffix={isEn ? 'pts' : '分'} icon={Coins} note={isEn ? 'Credited after review' : '审核通过后由管理员入账'} /></div>
    <div className="card table-card">
      <div className="table-toolbar"><div className="filter-tabs">{filters.map(([key, label]) => <button key={key} className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>{label}<span>{key === '全部' ? reports.length : key === '未提交' ? reports.filter(r => ['未开始', '填写中'].includes(r.status)).length : reports.filter(r => r.status === key).length}</span></button>)}</div><div className="toolbar-right"><span className="static-year"><CalendarDays size={15} />{month}</span></div></div>
      <div className="table-wrap"><table className="data-table reports-table"><thead><tr><th>{t('reportTeam')}</th><th>{t('leader')}</th><th>{t('submittedAt')}</th><th>{t('taskCount')}</th><th>{t('workloadShort')}</th><th>{t('participatingMembers')}</th><th>{t('suggestedPoints')}</th><th>{t('status')}</th><th>{t('actions')}</th></tr></thead><tbody>{filtered.map(r => <tr key={r.id}><td><div className="report-team"><span><FileText size={17} /></span><strong>{r.team}</strong></div></td><td>{r.leader}</td><td className="muted">{r.submitted}</td><td>{r.tasks} {isEn ? 'tasks' : '项'}</td><td>{r.hours} h</td><td>{r.active}</td><td><strong>{r.points || '—'}</strong>{r.points > 0 && <span className="table-sub"> {isEn ? 'pts' : '分'}</span>}</td><td><StatusBadge>{r.status}</StatusBadge></td><td><div className="row-actions">{['审核中', '待修改', '已通过'].includes(r.status) ? <button onClick={() => setModal({ type: 'reportReview', data: r })}>{r.status === '审核中' ? t('review') : t('view')}<ChevronRight size={13} /></button> : <button onClick={() => setModal({ type: 'reportEditor', data: r })}>{r.status === '未开始' ? t('startFilling') : t('continueEditing')}<Pencil size={13} /></button>}</div></td></tr>)}</tbody></table>{!filtered.length && <EmptyState title={isEn ? 'No reports yet' : '暂无月度报告'} description={isEn ? 'Create this month\'s report to get started.' : '点击右上角「填写本月月报」开始填报。'} />}</div>
      <div className="table-footer"><span>{isEn ? `${filtered.length} records` : `共 ${filtered.length} 条记录`}</span></div>
    </div>
  </div>;
}

function TasksPage({ tasks, setTasks, teams = [], members = [], creditPoints, setModal, notify, t, isEn, language }) {
  const [view, setView] = useState('list');
  const [filter, setFilter] = useState('全部任务');
  const [query, setQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const importRef = useRef(null);
  // 任务导入：读取 CSV（任务名称/所属团队/负责人/截止日期/积分）直接写入任务表
  const importTasks = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
    const header = (rows.shift() || '').split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
    const idx = keyword => header.findIndex(cell => cell.includes(keyword));
    const [iTitle, iTeam, iOwner, iDue, iPoints] = [idx('任务'), idx('团队'), idx('负责人'), idx('截止'), idx('积分')];
    const imported = rows.map((line, i) => {
      const cells = line.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
      return {
        id: Date.now() + i,
        title: iTitle >= 0 ? cells[iTitle] : cells[0],
        team: (iTeam >= 0 ? cells[iTeam] : '') || teams[0]?.name || '',
        owner: (iOwner >= 0 ? cells[iOwner] : '') || '',
        due: (iDue >= 0 ? cells[iDue] : '') || '',
        points: Number(iPoints >= 0 ? cells[iPoints] : 0) || 0,
        project: '2026 年度大会', type: '其他', status: '未开始', priority: '普通', progress: 0,
        collaborators: (iOwner >= 0 ? cells[iOwner] : '') ? [cells[iOwner]] : [],
      };
    }).filter(task => task.title);
    if (!imported.length) { notify(isEn ? 'No valid task rows found in this CSV' : 'CSV 中没有可导入的任务行'); return; }
    setTasks(prev => [...imported, ...prev]);
    notify(isEn ? `Imported ${imported.length} task(s)` : `已导入 ${imported.length} 项任务`);
  };
  const downloadTemplate = () => {
    const csv = `\uFEFF任务名称,所属团队,负责人,截止日期,积分\n完成大会主视觉终稿,${teams[0]?.name || ''},成员姓名,11月20日,5`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TeamHub_任务导入模板.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(isEn ? 'Template downloaded' : '导入模板已下载');
  };
  const typeOptions = [...new Set([...TASK_TYPES, ...tasks.map(task => task.type).filter(Boolean)])];
  const filtered = tasks.filter(task => (filter === '全部任务' || task.status === filter)
    && (!teamFilter || task.team === teamFilter)
    && (!typeFilter || task.type === typeFilter)
    && `${task.title}${task.owner}${task.team}`.includes(query));
  const [dragOver, setDragOver] = useState('');
  const [draggingId, setDraggingId] = useState(null);
  const updateStatus = (task, status) => {
    setTasks(prev => prev.map(item => item.id === task.id ? { ...item, status, progress: status === '已完成' ? 100 : item.progress } : item));
    // 状态改为「已完成」时，自动把任务积分记到负责人账户（同一任务只入账一次）。
    let credited = false;
    if (status === '已完成') credited = creditPoints?.({ ...task, status }) || false;
    const crewCount = new Set([task.owner, ...(task.collaborators || [])].filter(Boolean)).size;
    const creditNote = credited === '待审核'
      ? (isEn ? ` · ${crewCount} members pending review` : `，${crewCount} 位成员积分待审核`)
      : (credited ? (isEn ? ` · points credited to ${crewCount} members` : `，已为 ${crewCount} 位成员记入积分`) : '');
    notify(isEn
      ? `“${task.title}” moved to ${displayValue(status, 'en')}${creditNote}`
      : `「${task.title}」已更新为${status}${creditNote}`);
  };
  const statItems = [['全部任务', t('allTasks'), tasks.length, CheckSquare, 'gray'], ['进行中', displayValue('进行中', language), tasks.filter(task => task.status === '进行中').length, Activity, 'blue'], ['待审核', displayValue('待审核', language), tasks.filter(task => task.status === '待审核').length, Clock3, 'amber'], ['已完成', displayValue('已完成', language), tasks.filter(task => task.status === '已完成').length, CircleCheck, 'green']];
  return <div className="page">
    <PageTitle title={t('tasksTitle')} subtitle={t('tasksSubtitle')} actions={<><><input ref={importRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={importTasks} /><Button variant="secondary" icon={Upload} onClick={() => importRef.current?.click()}>{t('importTasks')}</Button><Button variant="secondary" onClick={downloadTemplate}>{isEn ? 'Template' : '下载模板'}</Button></><Button icon={Plus} onClick={() => setModal({ type: 'newTask' })}>{t('newTask')}</Button></>} />
    <div className="task-stats-row">{statItems.map(([key, label, num, Icon, tone]) => <button className={`task-stat ${filter === key ? 'selected' : ''}`} key={key} onClick={() => setFilter(key)}><div><strong>{num}</strong><span>{label}</span></div></button>)}</div>
    <div className="card table-card">
      <div className="table-toolbar"><div className="local-search"><Search size={16} /><input placeholder={t('searchTasks')} value={query} onChange={e => setQuery(e.target.value)} /></div><div className="toolbar-right"><select className="select-field" value={teamFilter} onChange={e => setTeamFilter(e.target.value)}><option value="">{t('allTeams')}</option>{teams.map(team => <option key={team.id} value={team.name}>{team.name}</option>)}</select><select className="select-field" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}><option value="">{isEn ? 'All Types' : '全部类型'}</option>{typeOptions.map(type => <option key={type} value={type}>{displayValue(type, language)}</option>)}</select><div className="view-switch"><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><List size={17} /></button><button className={view === 'board' ? 'active' : ''} onClick={() => setView('board')}><LayoutGrid size={17} /></button></div></div></div>
      {view === 'list' ? <div className="table-wrap"><table className="data-table task-table"><thead><tr><th>{t('taskName')}</th><th>{t('assignedTeam')}</th><th>{t('collaborators')}</th><th>{t('dueDate')}</th><th>{t('priority')}</th><th>{t('progress')}</th><th>{t('status')}</th><th /></tr></thead><tbody>{filtered.map(task => <tr key={task.id}><td><div className="task-title-cell"><button className={`task-check ${task.status === '已完成' ? 'checked' : ''}`} onClick={() => updateStatus(task, task.status === '已完成' ? '进行中' : '已完成')}>{task.status === '已完成' && <Check size={13} />}</button><div><strong>{task.title}</strong><small>{task.project} · {task.type}</small></div></div></td><td>{task.team}</td><td><AvatarStack names={task.collaborators} /></td><td><span className={String(task.due || '').includes('08') && task.status !== '已完成' ? 'text-red' : ''}>{task.due || '—'}</span></td><td><StatusBadge tone={task.priority === '重要' ? 'red' : 'gray'} dot={false}>{task.priority}</StatusBadge></td><td><div className="task-progress"><div className="progress-track"><i style={{ width: `${task.progress}%` }} /></div><span>{task.progress}%</span></div></td><td><select className={`status-select ${statusTone[task.status] || 'gray'}`} value={task.status} onChange={e => updateStatus(task, e.target.value)}>{['未开始', '进行中', '待审核', '已完成', '暂停'].map(option => <option key={option} value={option}>{displayValue(option, language)}</option>)}</select></td><td><button className="icon-button" title={isEn ? 'Task detail' : '任务详情'} onClick={() => setModal({ type: 'taskDetail', data: task })}><MoreHorizontal size={17} /></button></td></tr>)}</tbody></table>{!filtered.length && <EmptyState title={isEn ? 'No tasks found' : '没有找到相关任务'} description={isEn ? 'Try another filter or keyword.' : '试试调整筛选条件或搜索关键词。'} />}</div> : <div className="kanban-board">{['未开始', '进行中', '待审核', '已完成'].map(status => <div className={`kanban-column ${dragOver === status ? 'drop-target' : ''}`} key={status} onDragOver={e => { e.preventDefault(); if (dragOver !== status) setDragOver(status); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(prev => (prev === status ? '' : prev)); }} onDrop={e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); const dropped = tasks.find(x => String(x.id) === id); setDragOver(''); setDraggingId(null); if (dropped && dropped.status !== status) updateStatus(dropped, status); }}><div className="kanban-title"><StatusBadge>{status}</StatusBadge><span>{tasks.filter(task => task.status === status).length}</span><Plus size={15} onClick={() => setModal({ type: 'newTask' })} /></div>{tasks.filter(task => task.status === status).map(task => <div className={`kanban-card ${draggingId === task.id ? 'dragging' : ''}`} key={task.id} draggable onDragStart={e => { setDraggingId(task.id); e.dataTransfer.setData('text/plain', String(task.id)); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { setDraggingId(null); setDragOver(''); }} onClick={() => setModal({ type: 'taskDetail', data: task })}><div className="kanban-card-top"><span>{task.type}</span><MoreHorizontal size={16} /></div><h3>{task.title}</h3><p>{task.project}</p><div className="progress-track"><i style={{ width: `${task.progress}%` }} /></div><div className="kanban-footer"><AvatarStack names={task.collaborators} /><span><CalendarDays size={13} />{task.due}</span></div></div>)}</div>)}</div>}
      <div className="table-footer"><span>{isEn ? `${filtered.length} tasks shown · Live data` : `显示 ${filtered.length} 项任务 · 实时数据`}</span><span>{isEn ? 'Completed tasks are included in monthly reports' : '已完成任务会自动计入对应月报'}</span></div>
    </div>
  </div>;
}

function TeamsPage({ teams, members = [], setModal, navigate, t, isEn }) {
  const totals = teams.reduce((acc, team) => ({
    members: acc.members + (Number(team.members) || 0),
    tasks: acc.tasks + (Number(team.tasks) || 0),
    points: acc.points + (Number(team.points) || 0),
  }), { members: 0, tasks: 0, points: 0 });
  const leadName = team => team.leader || (isEn ? 'To be assigned' : '待指定');
  return <div className="page"><PageTitle title={t('teamsTitle')} subtitle={t('teamDirectorySub')} actions={<Button icon={Plus} onClick={() => navigate('members')}>{t('manageTeamsMembers')}</Button>} />
    <div className="team-summary-strip"><div><UsersRound size={20} /><span>{t('teamCount')}<strong>{teams.length}</strong></span></div><i /><div><Users size={20} /><span>{t('teamMembers')}<strong>{totals.members}</strong></span></div><i /><div><BriefcaseBusiness size={20} /><span>{t('monthlyTasks')}<strong>{totals.tasks}</strong></span></div><i /><div><Coins size={20} /><span>{t('annualPoints')}<strong>{totals.points.toLocaleString()}</strong></span></div></div>
    <div className="teams-grid">{teams.map(team => <div className="team-card" key={team.id} onClick={() => setModal({ type: 'teamDetail', data: team })}><div className="team-card-accent" style={{ background: team.color }} /><div className="team-card-top"><span className="team-large-mark" style={{ background: `${team.color}14`, color: team.color }}>{team.short}</span><StatusBadge>{team.status}</StatusBadge></div><h2>{team.name}</h2><p>{team.description}</p><div className="team-leader"><Avatar name={leadName(team)} size="xs" /><span>{isEn ? `Lead · ${leadName(team)}` : `组长 · ${leadName(team)}`}</span><span>{team.members}{isEn ? ' members' : ' 位成员'}</span></div><div className="team-card-stats"><div><strong>{team.tasks}</strong><span>{t('monthlyTasks')}</span></div><div><strong>{team.done}<small>/{team.tasks}</small></strong><span>{t('completedTasks')}</span></div><div><strong>{team.points}</strong><span>{t('points')}</span></div></div><div className="team-card-footer"><AvatarStack names={team.avatars} max={4} /><button>{isEn ? 'View Team' : '查看团队'}<ArrowUpRight size={15} /></button></div></div>)}</div>
  </div>;
}

function MembersPage({ members, setMembers, teams = [], reserves, setReserves, setModal, exportCsv, notify, navigate, transactions = [], tasks = [], reports = [], signups = [], t, isEn, language }) {
  const L = (zh, en) => isEn ? en : zh;
  const [tab, setTab] = useState('active');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('全部成员');
  const [activity, setActivity] = useState('全部');
  // 活跃度分层：任务完成、活动签到、月报、积分四项加权，只看在编成员。
  const activityOf = m => {
    const doneTasks = tasks.filter(t2 => t2.owner === m.name && t2.status === '已完成').length;
    const checkins = signups.filter(s2 => s2.member_name === m.name && s2.status === '已签到').length;
    const reps = reports.filter(r => r.team === m.team && r.status !== '未开始').length;
    const pts = transactions.filter(tx => tx.member === m.name).reduce((sum, tx) => sum + Math.max(Number(tx.points) || 0, 0), 0);
    const score = doneTasks * 2 + checkins * 2 + reps * 3 + (pts > 0 ? 1 : 0);
    const hasHistory = doneTasks + checkins + reps + (pts > 0 ? 1 : 0) > 0;
    // 完全没有数据时不贴「沉睡」标签，避免新人一进来就被判死。
    const tier = score >= 8 ? '活跃' : score >= 3 ? '一般' : (hasHistory ? '沉睡' : '未记录');
    return { score, tier };
  };
  const [reserveQuery, setReserveQuery] = useState('');
  const [availability, setAvailability] = useState('全部');
  // 积分与任务数按真实流水 / 任务实时统计，不再依赖 members 表里的静态列。
  const monthNow = new Date().getMonth() + 1;
  const statsByName = useMemo(() => {
    const map = new Map();
    const get = name => {
      if (!map.has(name)) map.set(name, { points: 0, monthPoints: 0, tasks: 0 });
      return map.get(name);
    };
    transactions.forEach(tx => {
      if (!tx.member) return;
      const row = get(tx.member);
      const pts = Number(tx.points) || 0;
      row.points += pts;
      if (monthIndex(tx) === monthNow) row.monthPoints += pts;
    });
    tasks.forEach(task => {
      if (!task.owner) return;
      if (task.status !== '已完成') return;
      get(task.owner).tasks += 1;
    });
    return map;
  }, [transactions, tasks, monthNow]);
  const statOf = name => statsByName.get(name) || { points: 0, monthPoints: 0, tasks: 0 };
  const activeMembers = members.filter(m => m.member_status === 'active');
  const alumniMembers = members.filter(m => m.member_status !== 'active');
  const filtered = activeMembers.filter(m => `${m.name}${m.english || ''}${m.team || ''}`.toLowerCase().includes(query.toLowerCase()) && (status === '全部成员' || m.status === status) && (activity === '全部' || activityOf(m).tier === activity));
  const filteredAlumni = alumniMembers.filter(m => `${m.name}${m.english || ''}${m.team || ''}`.toLowerCase().includes(query.toLowerCase()));
  const filteredReserves = reserves.filter(r => `${r.name}${r.english || ''}${r.previous_team || ''}${r.years || ''}`.toLowerCase().includes(reserveQuery.toLowerCase()) && (availability === '全部' || r.availability === availability));
  const memberFilters = [['全部成员', t('allMembers')], ['正常', displayValue('正常', language)]];
  const activeCount = activeMembers.filter(m => m.status === '正常').length;
  const participation = activeMembers.length ? Math.round(activeCount / activeMembers.length * 100) : 0;
  const removeReserve = id => {
    removeRow('reserve_volunteers', id);
    setReserves(prev => prev.filter(r => r.id !== id));
    notify(L('已从后备档案移除', 'Removed from the reserve roster'));
  };

  return <div className="page">
    <PageTitle title={t('membersTitle')} subtitle={t('memberDirectorySub')} actions={tab === 'active'
      ? <><Button variant="secondary" icon={Download} onClick={() => exportCsv('成员名单')}>{t('exportList')}</Button><Button icon={UserPlus} onClick={() => setModal({ type: 'newMember' })}>{t('addMember')}</Button></>
      : <><Button variant="secondary" icon={Download} onClick={() => exportCsv('后备现场志愿者')}>{L('导出后备名录', 'Export reserve list')}</Button><Button icon={UserPlus} onClick={() => setModal({ type: 'reserveForm' })}>{L('添加后备志愿者', 'Add reserve volunteer')}</Button></>} />

    <div className="member-section-tabs">
      <button className={tab === 'active' ? 'active' : ''} onClick={() => setTab('active')}><Users size={16} />{L('在编策展成员', 'Active Curation Team')}<span>{activeMembers.length}</span></button>
      <button className={tab === 'alumni' ? 'active' : ''} onClick={() => setTab('alumni')}><UsersRound size={16} />{L('历届成员', 'Alumni Archive')}<span>{alumniMembers.length}</span></button>
      <button className={tab === 'reserve' ? 'active' : ''} onClick={() => setTab('reserve')}><History size={16} />{L('后备现场志愿者', 'Reserve On-site Volunteers')}<span>{reserves.length}</span></button>
    </div>

    {tab === 'active' ? <>
      <div className="member-insights"><div><strong>{activeMembers.length}</strong><p>{t('memberCount')}</p><small>{L('当前在编名册', 'Current roster')}</small></div><div><strong>{participation}%</strong><p>{t('participationRate')}</p><small>{activeCount} {L('位活跃成员', 'active members')}</small></div><div><strong>{alumniMembers.length}</strong><p>{L('历届成员归档', 'Alumni Archived')}</p><small>{L('已存档至十周年纪念馆', 'Archived in Hall of Honor')}</small></div></div>
      <div className="card table-card"><div className="table-toolbar"><div className="filter-tabs">{memberFilters.map(([key, label]) => <button className={status === key ? 'active' : ''} onClick={() => setStatus(key)} key={key}>{label}</button>)}<span className="filter-divider" /><div className="activity-tabs">{['全部', '活跃', '一般', '沉睡', '未记录'].map(tier => <button key={tier} className={activity === tier ? 'active' : ''} onClick={() => setActivity(tier)}>{isEn ? ({ 全部: 'All', 活跃: 'Active', 一般: 'Average', 沉睡: 'Dormant', 未记录: 'No data' })[tier] : tier}</button>)}</div></div><div className="toolbar-right"><div className="local-search"><Search size={16} /><input placeholder={t('searchMembers')} value={query} onChange={e => setQuery(e.target.value)} /></div></div></div><div className="table-wrap"><table className="data-table member-table"><thead><tr><th>{t('member')}</th><th>{t('assignedTeam')}</th><th>{t('role')}</th><th>{t('joinedAt')}</th><th>{t('annualTasks')}</th><th>{t('points')}</th><th>{L('活跃度', 'Activity')}</th><th>{t('participationStatus')}</th><th /></tr></thead><tbody>{filtered.map(m => <tr key={m.id} onClick={() => setModal({ type: 'memberDetail', data: m })}><td><div className="member-cell"><Avatar name={m.name} src={m.avatar} /><div><strong>{m.name}<span>{m.english}</span></strong><small>{m.email}</small></div></div></td><td>{m.team}</td><td><span className={m.role === '组长' ? 'role-tag leader' : 'role-tag'}>{displayValue(m.role, language)}</span></td><td className="muted">{m.joined}</td><td>{statOf(m.name).tasks} {isEn ? 'tasks' : '项'}</td><td><strong className="points-number">{statOf(m.name).points}</strong><span className="table-sub"> {isEn ? 'pts' : '分'}</span><small className="points-month">{isEn ? `This month +${statOf(m.name).monthPoints}` : `本月 +${statOf(m.name).monthPoints}`}</small></td><td>{(() => { const a = activityOf(m); const tone = a.tier === '活跃' ? 'green' : a.tier === '一般' ? 'amber' : 'gray'; const en = { 活跃: 'Active', 一般: 'Average', 沉睡: 'Dormant', 未记录: 'No data' }; return <span className={`status-badge ${tone}`} title={isEn ? `activity score ${a.score}` : `活跃分 ${a.score}`}><i />{isEn ? en[a.tier] : a.tier}</span>; })()}</td><td><StatusBadge>{m.status}</StatusBadge></td><td><ChevronRight size={16} className="muted" /></td></tr>)}</tbody></table>{!filtered.length && <EmptyState title={isEn ? 'No active members yet' : '暂无在编成员'} description={isEn ? 'Add members to build the curation team roster.' : '点击右上角「添加成员」建立本年度策展团队名册。'} />}</div><div className="table-footer"><span>{isEn ? `${filtered.length} active members` : `显示 ${filtered.length} 位在编成员`}</span><span>{isEn ? 'Activity = tasks ×2 + check-ins ×2 + reports ×3, ≥8 active / ≥3 average' : '活跃度 = 完成任务×2 + 活动签到×2 + 月报×3，≥8 活跃 / ≥3 一般'}</span></div></div>
    </> : tab === 'alumni' ? <>
      <section className="card reserve-intro"><div className="settings-title"><span><History size={19} /></span><div><h2>{L('历届成员归档', 'Alumni Archive')}</h2><p>{L('过往策展团队成员，已存档至十周年纪念馆', 'Former curation team members, archived in the Hall of Honor')}</p></div></div>
        <p className="greeting-hint"><Info size={15} /><span>{L('这些成员已标记为「历届」，不再计入本年度在编名册、团队编制与积分排名；其历史贡献已永久保存在十周年纪念馆（公开页 /hall-of-honor），不会被删除。', 'These members are marked as alumni — excluded from the active roster, team headcount and points rankings — but their historical contributions are preserved permanently in the Hall of Honor (public page /hall-of-honor).')}</span></p>
      </section>
      <div className="card table-card">
        <div className="table-toolbar"><div className="local-search"><Search size={16} /><input placeholder={L('搜索姓名或团队…', 'Search name or team…')} value={query} onChange={e => setQuery(e.target.value)} /></div><button className="select-button" onClick={() => navigate('hall')}>{L('前往十周年纪念馆', 'Visit Hall of Honor')}<ArrowUpRight size={14} /></button></div>
        <div className="table-wrap"><table className="data-table member-table"><thead><tr><th>{L('姓名', 'Name')}</th><th>{L('所属团队', 'Team')}</th><th>{L('参与身份', 'Role')}</th><th>{L('加入年份', 'Joined')}</th><th>{L('状态', 'Status')}</th></tr></thead><tbody>{filteredAlumni.map(m => <tr key={m.id}><td><div className="member-cell"><Avatar name={m.name} src={m.avatar} /><div><strong>{m.name}<span>{m.english}</span></strong><small>{m.email}</small></div></div></td><td>{m.team}</td><td><span className="role-tag">{displayValue(m.role, language)}</span></td><td className="muted">{m.joined}</td><td><StatusBadge tone="gray">{L('历届', 'Alumni')}</StatusBadge></td></tr>)}</tbody></table>{!filteredAlumni.length && <EmptyState title={isEn ? 'No archived members' : '暂无归档成员'} description={isEn ? 'Members marked as alumni appear here.' : '已标记为历届的成员会显示在这里。'} />}</div>
        <div className="table-footer"><span>{isEn ? `${filteredAlumni.length} archived · ${alumniMembers.length} total` : `显示 ${filteredAlumni.length} 位 · 归档库共 ${alumniMembers.length} 位`}</span><span>{L('历史贡献已永久保存在十周年纪念馆', 'Historical contributions preserved in Hall of Honor')}</span></div>
      </div>
    </> : <>
      <section className="card reserve-intro"><div className="settings-title"><span><History size={19} /></span><div><h2>{L('后备现场志愿者档案', 'Reserve On-site Volunteer Roster')}</h2><p>{L('历届成员与现场支援储备，独立归档管理', 'Alumni and on-site support pool, archived separately')}</p></div></div>
        <p className="greeting-hint"><Info size={15} /><span>{L('这里存放往届参与过、但不属于长期策展团队的成员。他们作为后备现场志愿者，在大会需要人手时联系；不计入本年度活跃成员、团队编制与积分排名，也不会被删除历史贡献。', 'Former participants who are not part of the long-term curation team live here. They are contacted when on-site support is needed, and are excluded from this year\'s active roster, team headcount and points rankings. Their historical contributions are preserved.')}</span></p>
      </section>
      <div className="card table-card">
        <div className="table-toolbar"><div className="filter-tabs">{[['全部', L('全部', 'All')], ['可支援', L('可支援', 'Available')], ['暂不支援', L('暂不支援', 'Unavailable')]].map(([key, label]) => <button key={key} className={availability === key ? 'active' : ''} onClick={() => setAvailability(key)}>{label}</button>)}</div><div className="toolbar-right"><div className="local-search"><Search size={16} /><input placeholder={L('搜索姓名、团队或年度…', 'Search name, team or year…')} value={reserveQuery} onChange={e => setReserveQuery(e.target.value)} /></div><Button icon={UserPlus} onClick={() => setModal({ type: 'reserveForm' })}>{L('添加', 'Add')}</Button></div></div>
        <div className="table-wrap"><table className="data-table reserve-table"><thead><tr><th>{L('姓名', 'Name')}</th><th>{L('联系方式', 'Contact')}</th><th>{L('曾属团队', 'Previous team')}</th><th>{L('参与年度', 'Years')}</th><th>{L('可支援状态', 'Availability')}</th><th>{L('专长', 'Skills')}</th><th>{L('备注', 'Notes')}</th><th /></tr></thead><tbody>{filteredReserves.map(r => <tr key={r.id}><td><div className="member-cell"><Avatar name={r.name} size="sm" /><div><strong>{r.name}<span>{r.english}</span></strong></div></div></td><td><small className="reserve-contact">{r.email || '—'}<br />{r.phone || ''}</small></td><td>{r.previous_team || '—'}</td><td>{r.years || '—'}</td><td><StatusBadge tone={r.availability === '可支援' ? 'green' : 'gray'}>{isEn ? (r.availability === '可支援' ? 'Available' : 'Unavailable') : (r.availability || '可支援')}</StatusBadge></td><td>{r.skills || '—'}</td><td className="muted">{r.note || '—'}</td><td><button className="icon-button" title={L('移除', 'Remove')} onClick={() => removeReserve(r.id)}><Trash2 size={15} /></button></td></tr>)}</tbody></table>{!filteredReserves.length && <EmptyState title={isEn ? 'No reserve volunteers yet' : '暂无后备现场志愿者'} description={isEn ? 'Add former members here to build the on-site support pool.' : '点击「添加后备志愿者」，把往届成员归档到这里。'} />}</div>
        <div className="table-footer"><span>{isEn ? `${filteredReserves.length} reserve volunteers · ${reserves.length} total` : `显示 ${filteredReserves.length} 位 · 后备库共 ${reserves.length} 位`}</span><span>{L('独立档案，不计入在编成员与积分排名', 'Separate roster, excluded from active headcount and rankings')}</span></div>
      </div>
    </>}
  </div>;
}

function ReserveForm({ teams = [], onClose, onSave, isEn }) {
  const L = (zh, en) => isEn ? en : zh;
  const [form, setForm] = useState({ name: '', english: '', email: '', phone: '', previous_team: '', years: '', availability: '可支援', skills: '', note: '' });
  const [error, setError] = useState('');
  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const submit = () => { if (!form.name.trim()) { setError(L('请填写姓名', 'Please enter a name')); return; } onSave(form); };
  return <Modal title={L('添加后备现场志愿者', 'Add Reserve Volunteer')} subtitle={L('归档往届成员，供大会现场支援时联系', 'Archive a former member for on-site support')} onClose={onClose} size="lg" footer={<><Button variant="secondary" onClick={onClose}>{L('取消', 'Cancel')}</Button><Button icon={Check} onClick={submit}>{L('加入后备档案', 'Add to roster')}</Button></>}>
    <div className="form-grid">
      <Field label={L('姓名', 'Name')} required><input autoFocus value={form.name} onChange={e => update('name', e.target.value)} placeholder={L('真实姓名', 'Full name')} /></Field>
      <Field label={L('英文名', 'English name')}><input value={form.english} onChange={e => update('english', e.target.value)} /></Field>
      <Field label={L('邮箱', 'Email')}><input type="email" value={form.email} onChange={e => update('email', e.target.value)} placeholder="name@example.com" /></Field>
      <Field label={L('电话', 'Phone')}><input value={form.phone} onChange={e => update('phone', e.target.value)} /></Field>
      <Field label={L('曾属团队', 'Previous team')}><select value={form.previous_team} onChange={e => update('previous_team', e.target.value)}><option value="">—</option>{teams.map(team => <option key={team.id} value={team.name}>{team.name}</option>)}<option>{L('其他 / 往届', 'Other / Alumni')}</option></select></Field>
      <Field label={L('参与年度', 'Years participated')} hint={L('如 2023、2024', 'e.g. 2023, 2024')}><input value={form.years} onChange={e => update('years', e.target.value)} placeholder="2023, 2024" /></Field>
      <Field label={L('可支援状态', 'Availability')}><select value={form.availability} onChange={e => update('availability', e.target.value)}><option value="可支援">{L('可支援', 'Available')}</option><option value="暂不支援">{L('暂不支援', 'Unavailable')}</option></select></Field>
      <Field label={L('专长 / 可承担工作', 'Skills')}><input value={form.skills} onChange={e => update('skills', e.target.value)} placeholder={L('如：现场签到、摄影、引导', 'e.g. check-in, photography, ushering')} /></Field>
      <Field label={L('备注', 'Notes')} full><textarea rows="3" value={form.note} onChange={e => update('note', e.target.value)} placeholder={L('补充说明联系方式、可支援时间等', 'Add availability notes…')} /></Field>
      {error && <span className="field-error field-full">{error}</span>}
      <div className="invitation-note field-full"><Info size={17} /><span>{L('后备志愿者不计入本年度活跃成员、团队编制与积分排名，仅在需要现场支援时联系。', 'Reserve volunteers are excluded from the active roster, team headcount and points rankings.')}</span></div>
    </div>
  </Modal>;
}

function MyPointsPage({ transactions, tasks, teams, member, navigate, exportCsv, t, isEn, language, ready = true, appeals = [], onAppeal, reports = [], signups = [] }) {
  const [appealTx, setAppealTx] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  // 「我的积分」只统计当前成员自己的流水；按成员档案归一化匹配（同名旧记录也能命中）。
  const mine = useMemo(() => {
    if (!member) return [];
    const key = squashName(member.name);
    const alt = squashName(member.english);
    return transactions.filter(tx => {
      const n = squashName(tx.member);
      return n && (n === key || (alt && n === alt));
    });
  }, [transactions, member]);
  const myTx = mine.slice(0, 5);
  const totalPoints = mine.reduce((sum, tx) => sum + (Number(tx.points) || 0), 0);
  const byType = mine.reduce((acc, tx) => { acc[tx.type] = (acc[tx.type] || 0) + (Number(tx.points) || 0); return acc; }, {});
  const myTasks = useMemo(() => {
    if (!member) return [];
    const key = squashName(member.name);
    return tasks.filter(task => {
      const owner = squashName(task.owner);
      const collab = Array.isArray(task.collaborators) && task.collaborators.some(c => squashName(c) === key);
      return owner === key || collab;
    });
  }, [tasks, member]);
  const legend = [['任务贡献', 'Task Contribution', '#e62b1e'], ['基础参与', 'Basic Participation', '#f2b84b'], ['组织贡献', 'Organizational Contribution', '#4d6fb3'], ['特别贡献', 'Special Contribution', '#6a9b82']]
    .map(([zh, en, color]) => ({ zh, en, color, value: byType[zh] || 0, percent: totalPoints ? Math.round((byType[zh] || 0) / totalPoints * 100) : 0 }));
  // 环形图按真实占比绘制；没有积分时给一圈中性灰，避免"有数据"的错觉。
  const donutBg = totalPoints
    ? (() => {
      let cursor = 0;
      const stops = legend.filter(item => item.value > 0).map(item => {
        const from = cursor;
        cursor += (item.value / totalPoints) * 100;
        return `${item.color} ${from}% ${cursor}%`;
      });
      return cursor < 100 ? `conic-gradient(${stops.join(',')} , #ececE7 ${cursor}% 100%)` : `conic-gradient(${stops.join(',')})`;
    })()
    : 'conic-gradient(#ecece7 0 100%)';
  return <div className="page"><PageTitle title={t('myPointsTitle')} subtitle={t('myPointsSubtitle')} actions={<><Button variant="secondary" icon={Award} onClick={() => setReportOpen(true)}>{isEn ? 'Year in review' : '年度报告'}</Button><Button variant="secondary" icon={Download} onClick={() => exportCsv(isEn ? 'Personal Point Transactions' : '个人积分流水')}>{t('exportContribution')}</Button></>} />
    <section className="points-hero"><div className="points-hero-main"><img className="points-hero-logo" src="/assets/logo-white.png" alt="TEDxZizhuPark" /><span>{isEn ? '2026 Annual Points' : '2026 年度累计积分'}</span><div><strong>{ready ? totalPoints : '—'}</strong><small>{isEn ? 'pts' : '分'}</small></div><p><span><ArrowUpRight size={14} />{ready ? (isEn ? `${totalPoints} pts recorded` : `已记录 ${totalPoints} 分`) : (isEn ? 'Loading your records…' : '正在读取你的记录…')}</span>{isEn ? 'Points are a record, not a ranking' : '积分是记录，不是排名'}</p></div><div className="points-hero-stats"><div><span>{isEn ? 'Lifetime Points' : '历史累计积分'}</span><strong>{ready ? totalPoints : '—'}<small>{isEn ? ' pts' : ' 分'}</small></strong></div><div><span>{isEn ? 'Annual Rank' : '年度组织排名'}</span><strong>—<small></small></strong></div><div><span>{isEn ? 'Consecutive Participation' : '连续参与'}</span><strong>—<small></small></strong></div></div></section>
    <div className="points-content-grid"><div className="card points-breakdown"><div className="card-header"><div><h2>{t('pointsStructure')}</h2><p>{t('pointsStructureSub')}</p></div></div><div className="points-donut-row"><div className="points-donut" style={{ background: donutBg }}><div><strong>{ready ? totalPoints : '—'}</strong><span>{isEn ? 'Total Points' : '总积分'}</span></div></div><div className="points-legend">{legend.map(item => <div key={item.zh}><i style={{ background: item.color }} /><span>{isEn ? item.en : item.zh}</span><strong>{item.value} {isEn ? 'pts' : '分'}</strong><small>{item.percent}%</small></div>)}</div></div><div className="points-quote"><Sparkles size={18} /><p>{!ready ? (isEn ? 'Loading…' : '正在读取…') : totalPoints ? (isEn ? 'Points record your contribution, not your total value.' : '积分是组织对你付出的记录，而不是对你价值的唯一评价。') : (isEn ? 'No points recorded yet — they appear here once a report or task is reviewed.' : '还没有积分记录。任务完成或月报审核通过后，积分会自动记到这里。')}</p></div></div><div className="card contribution-card"><div className="card-header"><div><h2>{t('myAnnualContribution')}</h2><p>{t('myAnnualContributionSub')}</p></div></div><div className="contribution-grid"><div><CheckSquare size={18} /><strong>{myTasks.length}</strong><span>{t('completedTasks')}</span></div><div><CalendarDays size={18} /><strong>{mine.length}</strong><span>{t('attendedActivities')}</span></div><div><UsersRound size={18} /><strong>{new Set(mine.map(tx => tx.team).filter(Boolean)).size}</strong><span>{t('crossTeamCollaboration')}</span></div><div><Star size={18} /><strong>{byType['特别贡献'] || 0}</strong><span>{t('specialContributions')}</span></div></div><button className="full-secondary-button" onClick={() => navigate('analytics')}>{t('viewContributionReport')}<ArrowUpRight size={15} /></button></div></div>
    <div className="card table-card"><div className="card-header padded"><div><h2>{t('pointsDetails')}</h2><p>{t('pointsDetailsSub')}</p></div><span className="static-year">{t('year2026')}</span></div><div className="table-wrap"><table className="data-table"><thead><tr><th>{t('pointsSource')}</th><th>{t('pointsType')}</th><th>{t('assignedTeam')}</th><th>{t('time')}</th><th>{t('reviewStatus')}</th><th>{t('points')}</th><th>{isEn ? 'Appeal' : '申诉'}</th></tr></thead><tbody>{myTx.map(tx => <tr key={tx.id}><td><strong>{tx.source}</strong><small className="transaction-id">{tx.id}</small></td><td><StatusBadge>{tx.type}</StatusBadge></td><td>{tx.team}</td><td className="muted">{tx.date}</td><td><StatusBadge>{tx.status}</StatusBadge></td><td><strong className={tx.points >= 0 ? 'positive-points' : 'negative-points'}>{tx.points > 0 ? '+' : ''}{tx.points}</strong></td><td className="row-actions">{appeals.some(a => a.tx_id === tx.id && a.member === member?.name) ? <span className="muted">{isEn ? 'Submitted' : '已申诉'}</span> : <button onClick={() => setAppealTx(tx)}><MessageSquare size={14} />{isEn ? 'Appeal' : '申诉'}</button>}</td></tr>)}</tbody></table>{ready && !mine.length && <EmptyState icon={Coins} title={isEn ? 'No points yet' : '还没有积分记录'} description={isEn ? 'Points appear after you complete a task, join an event or your team report is approved.' : '完成任务、参加活动签到或月报审核通过后，积分会自动记到这里。'}><button type="button" onClick={() => navigate('events')}>{isEn ? 'Browse events' : '浏览活动'}</button><button type="button" onClick={() => navigate('teams')}>{isEn ? 'Meet your team' : '查看团队'}</button></EmptyState>}{!ready && <div className="mp-loading">{isEn ? 'Loading your point records…' : '正在读取你的积分记录…'}</div>}</div></div>
    <MyAppeals appeals={appeals} member={member} isEn={isEn} />
    {reportOpen && <YearReport member={member} transactions={transactions} tasks={tasks} reports={reports} signups={signups} teams={teams} isEn={isEn} onClose={() => setReportOpen(false)} />}
    {appealTx && <AppealSheet tx={appealTx} member={member} isEn={isEn} onClose={() => setAppealTx(null)} onSubmit={async payload => { const ok = await onAppeal?.(payload); if (ok) setAppealTx(null); }} />}
  </div>;
}

function PointsManagement({ transactions, setTransactions, members, setModal, exportCsv, notify, navigate, t, isEn, language, isAdmin = false, appeals = [], onResolveAppeal }) {
  const [tab, setTab] = useState('积分流水');
  const totalPoints = transactions.reduce((sum, tx) => sum + (Number(tx.points) || 0), 0);
  const pendingList = transactions.filter(tx => tx.status === '待审核');
  const pendingPoints = pendingList.reduce((sum, tx) => sum + (Number(tx.points) || 0), 0);
  const averagePoints = transactions.length ? (totalPoints / transactions.length).toFixed(1) : '0';
  const ranked = [...members].sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0)).slice(0, 3);
  // 积分规则来自云端 points_rules 表（与系统设置页同一数据源），不再使用写死的示例规则。
  const [rules, setRules] = useState([]);
  useEffect(() => {
    let alive = true;
    fetchTable('points_rules').then(rows => { if (alive) setRules(rows); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  // 积分审核：待审核 → 已入账 / 已取消，入账后通过飞书机器人通知。
  const reviewTransaction = (tx, approve) => {
    if (!isAdmin) { notify(isEn ? 'Only an admin can approve or reject points' : '只有管理员可以审核或驳回积分'); return; }
    setTransactions(prev => prev.map(item => item.id === tx.id ? { ...item, status: approve ? '已入账' : '取消' } : item));
    if (approve) {
      notify(isEn ? `Credited ${tx.points} pts to ${tx.member}` : `已审核入账：${tx.member} ${Number(tx.points) > 0 ? '+' : ''}${tx.points} 分`);
      pushFeishu('points.reviewed', {
        title: '积分审核通过',
        summary: '一条待审核积分流水已审核并入账。',
        fields: [['成员', tx.member], ['所属团队', tx.team || '—'], ['积分变化', `${Number(tx.points) > 0 ? '+' : ''}${tx.points}`], ['类型', tx.type || '—'], ['来源', tx.source || '—'], ['操作人', displayName]],
      });
    } else {
      notify(isEn ? `Rejected the pending points of ${tx.member}` : `已驳回 ${tx.member} 的待审核积分流水`);
      pushFeishu('points.reviewed', {
        title: '积分审核被驳回',
        summary: '一条待审核积分流水被驳回，未入账。',
        fields: [['成员', tx.member], ['所属团队', tx.team || '—'], ['积分变化', `${Number(tx.points) > 0 ? '+' : ''}${tx.points}`], ['来源', tx.source || '—'], ['操作人', displayName]],
      });
    }
  };
  const tabs = [['积分流水', t('pointTransactions')], ['积分规则', t('pointsRules')], ['排行榜', t('leaderboard')]];
  return <div className="page"><PageTitle title={t('pointsManagementTitle')} subtitle={t('pointsManagementSubtitle')} actions={<>{isAdmin && <Button variant="secondary" icon={SlidersHorizontal} onClick={() => navigate('settings')}>{t('ruleSettings')}</Button>}{isAdmin ? <Button icon={Plus} onClick={() => setModal({ type: 'pointsAdjust' })}>{t('adjustPoints')}</Button> : <span className="admin-note">{isEn ? 'View only — only an admin can adjust points' : '只读视图 · 积分调整与审核仅管理员可操作'}</span>}</>} />
    {isAdmin && <AppealsQueue appeals={appeals} isEn={isEn} onResolve={onResolveAppeal} />}
    {pendingList.length > 0 && <div className="pending-queue">
      <div className="pending-queue-head">
        <h3><Clock3 size={16} />{isEn ? 'Awaiting review' : '待审核积分'} <span>{isEn ? `${pendingList.length} entries · ${pendingPoints} pts` : `${pendingList.length} 条 · 共 ${pendingPoints} 分`}</span></h3>
        {isAdmin && <button className="button button-secondary" onClick={() => pendingList.forEach(tx => reviewTransaction(tx, true))}><Check size={15} />{isEn ? 'Approve all' : '全部入账'}</button>}
      </div>
      <ul>{pendingList.slice(0, 6).map(tx => <li key={tx.id}>
        <strong>{tx.member}</strong>
        <span className="grow">{tx.source}</span>
        <span>{tx.type}</span>
        <span className="pts">+{tx.points}</span>
        {isAdmin && <span className="row-actions"><button onClick={() => reviewTransaction(tx, true)}><Check size={13} />{isEn ? 'Approve' : '入账'}</button><button onClick={() => reviewTransaction(tx, false)}>{isEn ? 'Reject' : '驳回'}</button></span>}
      </li>)}</ul>
    </div>}
    <div className="metrics-grid compact"><MiniStat label={t('annualDistributed')} value={totalPoints.toLocaleString()} suffix={isEn ? 'pts' : '分'} icon={Coins} note={isEn ? 'From credited transactions' : '来自已入账流水'} /><MiniStat label={t('monthlyDistributed')} value={String(transactions.length)} suffix={isEn ? 'records' : '条'} icon={CircleCheck} tone="green" note={isEn ? 'Total transactions' : '积分流水总数'} /><MiniStat label={t('pointsPendingReview')} value={String(pendingPoints)} suffix={isEn ? 'pts' : '分'} icon={Clock3} tone="amber" note={isEn ? 'Awaiting review' : '等待管理员审核'} /><MiniStat label={t('averageAnnualPoints')} value={averagePoints} suffix={isEn ? 'pts' : '分'} icon={TrendingUp} tone="blue" note={isEn ? 'Average per transaction' : '每条流水平均积分'} /></div>
    <div className="card table-card"><div className="table-toolbar"><div className="filter-tabs">{tabs.map(([key, label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>{tab === '积分流水' && <div className="toolbar-right"><span className="static-year"><CalendarDays size={15} />{t('year2026')}</span><Button variant="secondary" icon={Download} onClick={() => exportCsv(isEn ? 'Point Transactions' : '积分流水')}>{isEn ? 'Export Transactions' : '导出流水'}</Button></div>}</div>
      {tab === '积分流水' && <><div className="table-wrap"><table className="data-table"><thead><tr><th>{t('member')}</th><th>{t('pointsSource')}</th><th>{t('pointsType')}</th><th>{t('points')}</th><th>{t('time')}</th><th>{t('status')}</th><th /></tr></thead><tbody>{transactions.map(tx => <tr key={tx.id}><td><div className="simple-person"><Avatar name={tx.member} size="xs" /><strong>{tx.member}</strong></div></td><td><strong>{tx.source}</strong><small className="transaction-id">{tx.id} · {tx.team}</small></td><td><StatusBadge>{tx.type}</StatusBadge></td><td><strong className={tx.points >= 0 ? 'positive-points' : 'negative-points'}>{tx.points > 0 ? '+' : ''}{tx.points}</strong></td><td className="muted">{tx.date}</td><td><StatusBadge>{tx.status}</StatusBadge></td><td><div className="row-actions">{isAdmin && tx.status === '待审核' ? <><button onClick={() => reviewTransaction(tx, true)}><Check size={14} />{isEn ? 'Approve' : '审核入账'}</button><button onClick={() => reviewTransaction(tx, false)}>{isEn ? 'Reject' : '驳回'}</button></> : <span className="muted">—</span>}</div></td></tr>)}</tbody></table></div><div className="table-footer"><span><LockKeyhole size={13} />{isEn ? 'Transactions cannot be deleted; use reversing adjustments' : '积分流水不可删除，仅支持反向调整'}</span><span>{isEn ? `${transactions.length} recent records` : `共 ${transactions.length} 条近期记录`}</span></div></>}
      {tab === '积分规则' && <div className="rules-content"><div className="rules-note"><Info size={17} /><span>{isEn ? 'Rules calculate suggested report points. Changes only affect future records.' : '以下规则用于自动计算月报建议积分。修改规则仅影响之后的记录，不会追溯调整历史积分。'}</span><Button variant="secondary" onClick={() => navigate('settings')}>{isEn ? 'Edit in Settings' : '去系统设置中编辑'}</Button></div>{rules.length ? <table className="data-table"><thead><tr><th>{t('contributionAction')}</th><th>{t('pointsType')}</th><th>{t('defaultPoints')}</th><th>{t('scoringUnit')}</th><th>{t('enabled')}</th></tr></thead><tbody>{rules.map(rule => <tr key={rule.id}><td><strong>{rule.action}</strong></td><td><StatusBadge>{rule.type}</StatusBadge></td><td><strong className="positive-points">{Number(rule.points) > 0 ? `+${rule.points}` : rule.points}</strong></td><td>{rule.unit || '—'}</td><td><span className={`toggle ${rule.enabled === false ? '' : 'on'}`}><i /></span></td></tr>)}</tbody></table> : <EmptyState title={isEn ? 'No points rules yet' : '尚未配置积分规则'} description={isEn ? 'Add rules in Settings → Points rules.' : '在「系统设置 → 积分规则」中新增规则后，这里会显示真实配置。'} />}</div>}
      {tab === '排行榜' && <div className="ranking-content"><div className="ranking-note"><Info size={16} />{isEn ? 'The leaderboard recognizes contribution and is not the only measure of member value. Admins can control visibility in settings.' : '排行榜用于认可贡献，不作为成员价值的唯一评价标准。管理员可在系统设置中控制展示范围。'}</div>{ranked.length ? <div className="podium">{ranked.map((member, index) => <div className={`podium-item place-${index + 1}`} key={member.id}><div className="podium-avatar"><Avatar name={member.name} src={member.avatar} /><span>{index + 1}</span></div><strong>{member.name}</strong><small>{member.team}</small><b>{member.points}<em>{isEn ? 'pts' : '分'}</em></b><div style={{ height: `${[142, 112, 92][index]}px` }} /></div>)}</div> : <EmptyState title={isEn ? 'No rankings yet' : '暂无积分排名'} description={isEn ? 'Rankings appear once members earn points.' : '成员产生积分后，这里会显示排行榜。'} />}</div>}
    </div>
  </div>;
}

function AnalyticsPage({ teams, monthlyTrend = [], transactions = [], tasks = [], members = [], exportCsv, t, isEn, language }) {
  const [dimension, setDimension] = useState('团队工作量');
  const teamChart = teams.slice(0, 7).map(team => ({ name: team.short, value: team.workload, points: team.points, color: team.color }));
  const TYPE_COLORS = { '任务贡献': '#e62b1e', '基础参与': '#f2b84b', '组织贡献': '#4d6fb3', '特别贡献': '#6a9b82', '社区贡献': '#7c3aed' };
  const totals = teams.reduce((acc, team) => ({
    tasks: acc.tasks + (Number(team.tasks) || 0),
    done: acc.done + (Number(team.done) || 0),
    active: acc.active + (Number(team.active) || 0),
  }), { tasks: 0, done: 0, active: 0 });

  // 积分分布：按真实积分流水的类型汇总（没有流水时不画假比例）
  const typeTotals = transactions.reduce((acc, tx) => {
    const key = tx.type || '其他';
    acc[key] = (acc[key] || 0) + Math.max(0, Number(tx.points) || 0);
    return acc;
  }, {});
  const typeSum = Object.values(typeTotals).reduce((sum, value) => sum + value, 0);
  const pieData = Object.entries(typeTotals).filter(([, value]) => value > 0).map(([name, value]) => ({ name, value, color: TYPE_COLORS[name] || '#c9c9c3' }));

  // 年度参与率：本年度有任务或积分记录的成员 / 在编成员
  const participated = new Set([
    ...transactions.map(tx => tx.member),
    ...tasks.map(task => task.owner),
    ...tasks.flatMap(task => task.collaborators || []),
  ].filter(Boolean)).size;
  const participationRate = members.length ? Math.round(Math.min(participated, members.length) / members.length * 100) : 0;
  const maxActive = Math.max(1, ...monthlyTrend.map(item => Number(item.active) || 0));
  const hasMonthlyData = monthlyTrend.some(item => Number(item.active) || Number(item.workload) || Number(item.points));
  const lastUpdated = new Date().toLocaleDateString(isEn ? 'en-US' : 'zh-CN', { month: 'long', day: 'numeric' });

  const summaryItems = isEn
    ? [['Total Annual Tasks', String(totals.tasks), '', 'From task records'], ['Tasks Completed', String(totals.done), '', `${totals.tasks ? Math.round(totals.done / totals.tasks * 100) : 0}% completion`], ['Active Roster', String(members.length), '', 'Members marked active'], ['Members Participated', String(participated), '', 'Tasks or points this year'], ['Points Credited', String(typeSum), 'pts', 'From points transactions']]
    : [['年度总任务数', String(totals.tasks), '项', '来自任务记录'], ['已完成任务', String(totals.done), '项', `完成率 ${totals.tasks ? Math.round(totals.done / totals.tasks * 100) : 0}%`], ['在编成员', String(members.length), '人', '成员档案中标为在编'], ['有参与记录成员', String(participated), '人', '本年度有任务或积分'], ['已入账积分', String(typeSum), '分', '来自积分流水']];
  return <div className="page"><PageTitle title={t('analyticsTitle')} subtitle={t('analyticsSubtitle')} actions={<><span className="static-year"><CalendarDays size={15} />{t('year2026')}</span><Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportCsv(isEn ? 'Annual Analytics' : '年度统计分析')}>{t('exportReport')}</Button></>} />
    <div className="analytics-highlight"><div><span>{t('participationRateAnnual')}</span><strong>{participationRate}%</strong><p>{isEn ? `${participated} of ${members.length} active members recorded` : `${members.length} 位在编成员中 ${participated} 位有记录`}</p></div><div className="participation-bars">{monthlyTrend.map((item, index) => <div key={index}><span style={{ height: `${Math.round((Number(item.active) || 0) / maxActive * 100)}%` }} /><small>{item.month}</small></div>)}</div><div className="highlight-side"><span>{t('annualResults')}</span><strong>{totals.tasks}<small>{isEn ? ' items' : ' 项'}</small></strong><p>{isEn ? `${teams.length} teams tracked` : `涵盖 ${teams.length} 个团队`}</p></div></div>
    <div className="analytics-grid"><div className="card analytics-bar-card"><div className="card-header"><div><h2>{t('teamComparison')}</h2><p>{t('teamComparisonSub')}</p></div><div className="segmented small"><button className={dimension === '团队工作量' ? 'active' : ''} onClick={() => setDimension('团队工作量')}>{t('workload')}</button><button className={dimension === '团队积分' ? 'active' : ''} onClick={() => setDimension('团队积分')}>{t('teamPoints')}</button></div></div><Suspense fallback={<ChartFallback />}><Charts.TeamBarChart data={teamChart} dataKey={dimension === '团队积分' ? 'points' : 'value'} name={dimension === '团队积分' ? t('teamPoints') : t('workload')} /></Suspense></div><div className="card points-distribution"><div className="card-header"><div><h2>{t('pointsDistribution')}</h2><p>{t('pointsDistributionSub')}</p></div></div>{pieData.length ? <><Suspense fallback={<ChartFallback />}><Charts.PointsPieChart data={pieData} /></Suspense><div><strong>{typeSum.toLocaleString()}</strong><span>{t('annualPoints')}</span></div><div className="distribution-legend">{pieData.map(item => <div key={item.name}><i style={{ background: item.color }} /><span>{displayValue(item.name, language)}</span><strong>{Math.round(item.value / typeSum * 100)}%</strong></div>)}</div></> : <EmptyState title={isEn ? 'No points records yet' : '暂无积分流水'} description={isEn ? 'The distribution appears once points are credited.' : '积分入账后，这里会按类型显示真实分布。'} />}</div></div>
    <div className="card annual-summary"><div className="card-header"><div><h2>{t('annualSummary')}</h2><p>{t('annualSummarySub')}</p></div><span className="updated-time"><CircleCheck size={14} />{isEn ? `Updated ${lastUpdated}` : `数据更新于 ${lastUpdated}`}</span></div><div className="annual-summary-grid">{summaryItems.map(([label, value, unit, note]) => <div key={label}><span>{label}</span><strong>{value}<small>{unit}</small></strong><p>{note}</p></div>)}</div></div>
  </div>;
}

const RULE_TYPES = ['基础参与', '任务贡献', '特别贡献', '组织贡献', '社区贡献'];
const NOTIFICATION_DEFAULTS = {
  cycleStart: true, deadline: true, submitted: true, approved: true,
  returned: true, credited: true, adjusted: true, daysBefore: 3,
};
const FEATURE_DEFAULTS = { autoSave: true, leaderboard: true };
const FALLBACK_RULES = [
  { id: 'rule1', action: '参加正式团队例会', type: '基础参与', points: 2, unit: '每次', enabled: true },
  { id: 'rule2', action: '参加专项培训', type: '基础参与', points: 2, unit: '每次', enabled: true },
  { id: 'rule3', action: '完成普通任务', type: '任务贡献', points: 3, unit: '每项', enabled: true },
  { id: 'rule4', action: '完成重要任务', type: '任务贡献', points: 5, unit: '每项', enabled: true },
  { id: 'rule5', action: '完成重大项目交付', type: '任务贡献', points: 10, unit: '每项', enabled: true },
  { id: 'rule6', action: '跨组协作并完成交付', type: '组织贡献', points: 3, unit: '每次', enabled: true },
  { id: 'rule7', action: '参与活动现场执行', type: '任务贡献', points: 5, unit: '每次', enabled: true },
  { id: 'rule8', action: '组织一次有效社区活动', type: '社区贡献', points: 5, unit: '每次', enabled: true },
];
const POINT_TYPE_CARDS = [
  ['基础参与', 'Basic Participation', '#6a9b82', '例会、培训等日常参与'],
  ['任务贡献', 'Task Contribution', '#e62b1e', '以实际交付为依据的任务完成'],
  ['特别贡献', 'Special Contribution', '#7c3aed', '超出常规职责、需单独审核'],
  ['组织贡献', 'Organizational', '#f2b84b', '招募、培训与跨组协作'],
  ['社区贡献', 'Community', '#4d6fb3', '历届成员联络与社区活动'],
];
const NOTIF_ITEMS = [
  ['cycleStart', '填报周期开始', 'Reporting cycle opens', '每月 1 日提醒组长开始填写月报', 'Notify leads on the 1st of each month'],
  ['deadline', '月报截止提醒', 'Report deadline reminder', '截止前提醒尚未提交的组长', 'Remind leads who have not submitted'],
  ['submitted', '月报已提交', 'Report submitted', '组长提交后通知管理员审核', 'Notify admins when a report is submitted'],
  ['approved', '月报审核通过', 'Report approved', '审核通过后通知组长与成员', 'Notify the team when a report is approved'],
  ['returned', '月报被退回', 'Report returned', '退回时同步具体修改意见', 'Send revision notes when a report is returned'],
  ['credited', '积分到账', 'Points credited', '积分入账后通知成员', 'Notify members when points are credited'],
  ['adjusted', '管理员调整积分', 'Manual points adjustment', '手动调整积分时保留通知记录', 'Notify on manual point adjustments'],
];
const ROLE_CARDS = [
  ['admin', '管理员', 'Admin', '组织设置、成员与团队、月报审核、积分规则与全部数据', 'Full access to settings, reviews, rules and data', '#e62b1e'],
  ['leader', '团队组长', 'Team Lead', '本组月报填报、成员参与登记、任务与本组统计', 'Own team reports, participation, tasks and stats', '#4d6fb3'],
  ['member', '普通成员', 'Member', '个人积分与明细、参与记录、组织公开成果', 'Own points, records and public team results', '#6a9b82'],
  ['reviewer', '管理人员（可选）', 'Reviewer (optional)', '查看与审核全部月报、查看统计报表，无系统配置权限', 'Review reports and analytics without config access', '#f2b84b'],
];
const PERMISSION_MATRIX = [
  ['查看全部团队数据', 'View all team data', 1, 0, 0, 1],
  ['填写 / 提交团队月报', 'Fill & submit team reports', 1, 1, 0, 0],
  ['审核 / 退回月报', 'Approve or return reports', 1, 0, 0, 1],
  ['登记成员参与情况', 'Record member participation', 1, 1, 0, 0],
  ['设置积分规则', 'Configure points rules', 1, 0, 0, 0],
  ['手动调整积分', 'Adjust points manually', 1, 0, 0, 0],
  ['查看个人积分明细', 'View own points details', 1, 1, 1, 1],
  ['管理团队与成员', 'Manage teams & members', 1, 0, 0, 0],
  ['导出全组织数据', 'Export organization data', 1, 0, 0, 1],
  ['系统设置', 'System settings', 1, 0, 0, 0],
];
const EXPORT_KINDS = [
  ['成员名单', '成员名单', 'Member list'],
  ['积分流水', '积分流水', 'Points transactions'],
  ['月度团队报告', '月度团队报告', 'Monthly reports'],
  ['任务清单', '任务清单', 'Task list'],
  ['年度团队数据', '年度团队统计', 'Annual team statistics'],
];

function UpdatesPage({ members, isEn, t }) {
  return <div className="page updates-page">
    <PageTitle title={t('updatesTitle')} subtitle={t('updatesSubtitle')} />
    <Changelog members={members} isEn={isEn} />
  </div>;
}

function SettingsPage({ notify, t, isEn, language, session, role, myTeam = '', orgSettings, onOrgSettings, onSessionUpdate, exportCsv, teams, members, tasks, reports, transactions, reserves, notifications = [] }) {
  const L = (zh, en) => isEn ? en : zh;
  const isAdmin = role === 'admin';
  const [tab, setTab] = useState('general');
  const [orgZh, setOrgZh] = useState(orgSettings?.zh || '');
  const [orgEn, setOrgEn] = useState(orgSettings?.en || '');
  const [mine, setMine] = useState(isEn ? (session?.prefs?.greetingEn || '') : (session?.prefs?.greeting || ''));
  const [saving, setSaving] = useState(false);
  const [rules, setRules] = useState(FALLBACK_RULES);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [notif, setNotif] = useState(NOTIFICATION_DEFAULTS);
  const [features, setFeatures] = useState(FEATURE_DEFAULTS);
  const [accounts, setAccounts] = useState([]);
  const [settingRows, setSettingRows] = useState(0);
  const [cloudCheck, setCloudCheck] = useState(null);
  const [lastExport, setLastExport] = useState('');

  useEffect(() => { setOrgZh(orgSettings?.zh || ''); setOrgEn(orgSettings?.en || ''); }, [orgSettings]);
  useEffect(() => { setMine(isEn ? (session?.prefs?.greetingEn || '') : (session?.prefs?.greeting || '')); }, [isEn, session?.prefs?.greeting, session?.prefs?.greetingEn]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [ruleRows, notifPrefs, featurePrefs, userRows, settingRowsData] = await Promise.all([
        fetchTable('points_rules').catch(() => []),
        fetchAppSetting('notification_prefs', NOTIFICATION_DEFAULTS),
        fetchAppSetting('feature_prefs', FEATURE_DEFAULTS),
        fetchTable('users').catch(() => []),
        fetchTable('app_settings').catch(() => []),
      ]);
      if (!alive) return;
      if (ruleRows.length) setRules(ruleRows);
      setNotif({ ...NOTIFICATION_DEFAULTS, ...notifPrefs });
      setFeatures({ ...FEATURE_DEFAULTS, ...featurePrefs });
      setAccounts(userRows);
      setSettingRows(settingRowsData.length);
      setRulesLoading(false);
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    try { setLastExport(window.localStorage.getItem('tedx-hub-last-export') || ''); } catch { /* ignore */ }
  }, [tab]);
  useEffect(() => {
    if (tab !== 'data') return;
    let alive = true;
    pingCloud().then(result => { if (alive) setCloudCheck(result); }).catch(() => { if (alive) setCloudCheck({ ok: false, at: new Date() }); });
    return () => { alive = false; };
  }, [tab]);

  const activeTemplate = (isEn ? (mine || orgEn) : (mine || orgZh)) || '';
  const previewText = renderGreeting({ language, template: activeTemplate, name: session?.prefs?.displayName || session?.name || '' });

  const saveGreeting = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (isAdmin) {
        await saveSettings({ zh: orgZh, en: orgEn });
        await saveAppSetting('feature_prefs', features);
        onOrgSettings({ zh: orgZh, en: orgEn });
      }
      const prefs = await updateMyPrefs(isEn ? { greetingEn: mine } : { greeting: mine });
      onSessionUpdate({ ...session, prefs: {
        role: prefs.role || role,
        team: prefs.team || session?.prefs?.team || '',
        displayName: prefs.displayName || session?.prefs?.displayName || session?.name || '',
        greeting: prefs.greeting || '', greetingEn: prefs.greetingEn || '',
      }});
      notify(t('greetingSaved'));
    } catch {
      notify(L('保存失败，请稍后重试', 'Could not save. Please try again.'));
    }
    setSaving(false);
  };

  const updateRule = (id, patch) => setRules(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
  const addRule = () => setRules(prev => [...prev, { id: `rule${Date.now()}`, action: '', type: '任务贡献', points: 3, unit: '每项', enabled: true }]);
  const deleteRule = id => { removeRow('points_rules', id); setRules(prev => prev.filter(r => r.id !== id)); notify(L('规则已删除，保存后生效', 'Rule removed; save to apply')); };
  const saveRules = async () => {
    if (!isAdmin) return notify(L('仅管理员可修改积分规则', 'Only admins can edit points rules'));
    if (saving) return;
    if (rules.some(r => !String(r.action || '').trim())) return notify(L('请填写所有规则的行为名称', 'Please fill in every rule name'));
    setSaving(true);
    try { await syncTable('points_rules', rules); notify(L('积分规则已保存并同步至云端', 'Points rules saved to cloud')); }
    catch { notify(L('保存失败，请稍后重试', 'Could not save. Please try again.')); }
    setSaving(false);
  };
  const saveNotif = async () => {
    if (!isAdmin) return notify(L('仅管理员可修改组织通知设置', 'Only admins can change organization notifications'));
    if (saving) return;
    setSaving(true);
    try { await saveAppSetting('notification_prefs', notif); notify(L('通知设置已保存', 'Notification settings saved')); }
    catch { notify(L('保存失败，请稍后重试', 'Could not save. Please try again.')); }
    setSaving(false);
  };
  const saveCurrent = () => {
    if (tab === 'general') saveGreeting();
    else if (tab === 'points') saveRules();
    else if (tab === 'notifications') saveNotif();
    else if (tab === 'feishu') notify(L('飞书设置在下方各模块中单独保存', 'Save each Feishu module below with its own button'));
    else if (tab === 'roles') notify(L('角色由团队管理组在 Appwrite Auth 中维护', 'Roles are managed in Appwrite Auth by the Team Management Group'));
    else pingCloud().then(result => { setCloudCheck(result); notify(L('云端连接已刷新', 'Cloud connection refreshed')); }).catch(() => notify(L('云端连接异常，请稍后重试', 'Cloud connection failed, please retry')));
  };
  const doExport = kind => { exportCsv(kind); setLastExport(new Date().toISOString()); };
  const formatTime = iso => {
    if (!iso) return L('尚无导出记录', 'No exports yet');
    try { return new Date(iso).toLocaleString(isEn ? 'en-US' : 'zh-CN'); } catch { return iso; }
  };

  const tabs = [
    ['general', t('generalSettings'), Settings],
    ['points', t('pointsRules'), Coins],
    ['notifications', t('notificationSettings'), Bell],
    ['roles', t('rolePermissions'), ShieldCheck],
    ['data', t('dataBackup'), Database],
    ['audit', L('操作审计', 'Audit log'), ShieldCheck],
    ['feishu', isEn ? 'Feishu' : '飞书集成', Link2],
  ];

  return <div className="page settings-page">
    <PageTitle title={t('settingsTitle')} subtitle={t('settingsSubtitle')} actions={<Button icon={Save} onClick={saveCurrent}>{t('saveChanges')}</Button>} />
    <div className="settings-layout">
      <div className="settings-nav">{tabs.map(([id, label, Icon]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><Icon size={17} />{label}</button>)}</div>
      <div className="settings-content">

        {tab === 'general' && <>
          <section className="card settings-section greeting-section">
            <div className="settings-title"><span><Sparkles size={19} /></span><div><h2>{t('greetingTitle')}</h2><p>{t('greetingSub')}</p></div></div>
            <div className="greeting-preview"><small>{t('greetingPreview')}</small><strong>{previewText}</strong></div>
            <div className="form-grid">
              <Field label={t('greetingOrgZh')} full><input value={orgZh} disabled={!isAdmin} onChange={e => setOrgZh(e.target.value)} placeholder="{time}，{name}。" /></Field>
              <Field label={t('greetingOrgEn')} full><input value={orgEn} disabled={!isAdmin} onChange={e => setOrgEn(e.target.value)} placeholder="{time}, {name}." /></Field>
              <Field label={t('greetingPersonal')} hint={t('greetingPersonalHint')} full><input value={mine} onChange={e => setMine(e.target.value)} placeholder={isEn ? 'Welcome back, {name}!' : '欢迎回来，{name}！'} /></Field>
            </div>
            <p className="greeting-hint"><Info size={15} /><span>{t('greetingPlaceholders')} · {t('greetingAutoNote')}</span></p>
            <div className="greeting-actions"><Button icon={Save} onClick={saveGreeting} disabled={saving}>{saving ? t('signInLoading') : t('greetingSave')}</Button><Button variant="secondary" onClick={() => { setOrgZh(''); setOrgEn(''); setMine(''); }}>{t('greetingReset')}</Button></div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><ShieldCheck size={19} /></span><div><h2>{t('accountTitle')}</h2><p>{t('accountSub')}</p></div></div>
            <div className="account-info-grid"><div><span>{t('accountEmail')}</span><strong>{session?.email}</strong></div><div><span>{t('accountRole')}</span><strong>{roleLabel(role, isEn)}</strong></div><div><span>{t('accountTeam')}</span><strong>{myTeam || session?.prefs?.team || '—'}</strong></div></div>
            <p className="greeting-hint"><Info size={15} /><span>{t('accountProvision')}</span></p>
          </section>
          
          <section className="card settings-section"><div className="settings-title"><span><SlidersHorizontal size={19} /></span><div><h2>{L('功能偏好', 'Feature Preferences')}</h2><p>{L('根据组织习惯调整平台行为', 'Adjust platform behavior to fit your team')}</p></div></div>
            <SettingToggle title={L('月报自动保存', 'Auto-save reports')} description={L('填写过程中自动保存草稿，避免内容丢失', 'Save drafts while filling reports')} value={features.autoSave} onChange={() => setFeatures(prev => ({ ...prev, autoSave: !prev.autoSave }))} />
            <SettingToggle title={L('展示年度积分排行榜', 'Show annual leaderboard')} description={L('允许成员查看年度个人和团队积分榜', 'Let members see annual individual and team rankings')} value={features.leaderboard} onChange={() => setFeatures(prev => ({ ...prev, leaderboard: !prev.leaderboard }))} />
          </section>
        </>}

        {tab === 'points' && <>
          <section className="card settings-section"><div className="settings-title"><span><Coins size={19} /></span><div><h2>{L('积分规则', 'Points Rules')}</h2><p>{L('用于月报建议积分的自动计算；修改仅影响之后的记录，不追溯历史积分', 'Used to calculate suggested points; changes apply only to future records')}</p></div></div>
            <div className="rules-toolbar"><span>{L(`已启用 ${rules.filter(r => r.enabled).length} / ${rules.length} 条规则`, `${rules.filter(r => r.enabled).length} of ${rules.length} rules enabled`)}</span><div className="greeting-actions"><Button variant="secondary" icon={Plus} onClick={addRule} disabled={!isAdmin}>{L('新增规则', 'Add rule')}</Button><Button icon={Save} onClick={saveRules} disabled={saving || !isAdmin}>{L('保存规则', 'Save rules')}</Button></div></div>
            <div className="table-wrap"><table className="data-table rules-table"><thead><tr><th>{L('贡献行为', 'Contribution')}</th><th>{L('积分类型', 'Type')}</th><th>{L('默认积分', 'Points')}</th><th>{L('计分单位', 'Unit')}</th><th>{L('适用条件', 'Applies to')}</th><th>{L('启用', 'Enabled')}</th><th /></tr></thead><tbody>
              {rules.map(r => <tr key={r.id}>
                <td><input className="rule-input" value={r.action || ''} disabled={!isAdmin} placeholder={L('行为名称', 'Action name')} onChange={e => updateRule(r.id, { action: e.target.value })} /></td>
                <td><select className="rule-input" value={r.type || '任务贡献'} disabled={!isAdmin} onChange={e => updateRule(r.id, { type: e.target.value })}>{RULE_TYPES.map(x => <option key={x}>{x}</option>)}</select></td>
                <td><input className="rule-input rule-points" type="number" min="0" value={r.points ?? 0} disabled={!isAdmin} onChange={e => updateRule(r.id, { points: Number(e.target.value) })} /></td>
                <td><input className="rule-input" value={r.unit || ''} disabled={!isAdmin} onChange={e => updateRule(r.id, { unit: e.target.value })} /></td>
                <td><select className="rule-input" value={r.condition || ''} disabled={!isAdmin} onChange={e => updateRule(r.id, { condition: e.target.value })}>
                  <option value="">{L('不限', 'Any')}</option>
                  <option value='{"priority":"重要"}'>{L('重要任务', 'Important tasks')}</option>
                  <option value='{"priority":"普通"}'>{L('普通任务', 'Normal tasks')}</option>
                  <option value='{"type":"活动"}'>{L('活动类', 'Events')}</option>
                  <option value='{"minHours":8}'>{L('工时 ≥ 8h', 'Hours ≥ 8')}</option>
                </select></td>
                <td><button className={`toggle ${r.enabled ? 'on' : ''}`} onClick={() => isAdmin && updateRule(r.id, { enabled: !r.enabled })}><i /></button></td>
                <td><button type="button" className="icon-button" disabled={!isAdmin} aria-label={isEn ? 'Delete rule' : '删除规则'} onClick={() => deleteRule(r.id)}><Trash2 size={15} aria-hidden="true" /></button></td>
              </tr>)}
            </tbody></table></div>
            {rulesLoading && <p className="muted small-note">{L('正在读取云端规则…', 'Loading rules from cloud…')}</p>}
            <p className="greeting-hint"><Info size={15} /><span>{L('同一事项不得重复计分；任务积分以实际交付为依据；特别贡献积分必须经团队管理组审核。', 'No double counting; task points require delivery; special contributions need admin review.')}</span></p>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><Award size={19} /></span><div><h2>{L('积分类型构成', 'Points Composition')}</h2><p>{L('基础参与 + 任务贡献 + 特别贡献 + 组织贡献 + 社区贡献', 'Five contribution categories')}</p></div></div>
            <div className="points-type-grid">{POINT_TYPE_CARDS.map(([zh, en, color, desc]) => <div key={zh}><i style={{ background: color }} /><div><strong>{isEn ? en : zh}</strong><p>{desc}</p></div></div>)}</div>
          </section>
        </>}

        {tab === 'notifications' && <>
          <section className="card settings-section"><div className="settings-title"><span><Bell size={19} /></span><div><h2>{L('站内通知', 'In-app Notifications')}</h2><p>{L('选择组织内哪些动态需要触发通知', 'Choose which events trigger notifications')}</p></div></div>
            {NOTIF_ITEMS.map(([key, zh, en, descZh, descEn]) => <SettingToggle key={key} title={L(zh, en)} description={L(descZh, descEn)} value={!!notif[key]} onChange={() => setNotif(prev => ({ ...prev, [key]: !prev[key] }))} />)}
            <div className="notif-extra"><Field label={L('月报截止提醒提前天数', 'Deadline reminder lead time')}><select value={notif.daysBefore} onChange={e => setNotif(prev => ({ ...prev, daysBefore: Number(e.target.value) }))}>{[1, 3, 5, 7].map(d => <option key={d} value={d}>{d} {L('天', 'days')}</option>)}</select></Field></div>
            <div className="greeting-actions"><Button icon={Save} onClick={saveNotif} disabled={saving}>{L('保存通知设置', 'Save notification settings')}</Button></div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><Send size={19} /></span><div><h2>{L('通知渠道', 'Delivery Channels')}</h2><p>{L('站内通知始终开启；跨端提醒由飞书机器人发送', 'In-app notifications are always on; cross-app alerts go through the Feishu bot')}</p></div></div>
            <SettingToggle title={L('站内通知', 'In-app notifications')} description={L('登录后可在右上角铃铛查看全部通知', 'Available from the bell menu')} value={true} onChange={() => notify(L('站内通知始终开启，不可关闭', 'In-app notifications are always on'))} />
            <div className="channel-row"><div><strong>{L('飞书机器人', 'Feishu bot')}</strong><p>{L('积分入账、审核结果、催报等已通过飞书机器人发送到指定群聊', 'Points, review results and reminders are sent by the Feishu bot')}</p></div><Button variant="secondary" icon={Link2} onClick={() => setTab('feishu')}>{L('前往飞书集成', 'Open Feishu settings')}</Button></div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><Bell size={19} /></span><div><h2>{L('最近通知', 'Recent notifications')}</h2><p>{L('来自真实业务事件，与右上角铃铛内容一致', 'Generated from real events — same as the bell menu')}</p></div></div>
            {notifications.length ? <div className="notif-preview">{notifications.map((item, i) => <div key={i}><span><item.icon size={15} /></span><div><strong>{item.title}</strong><p>{item.detail}</p></div><small>{item.time || ''}</small></div>)}</div> : <div className="search-empty">{L('暂无通知，一切正常。', 'No notifications — all caught up.')}</div>}
          </section>
        </>}

        {tab === 'roles' && <>
          <section className="card settings-section"><div className="settings-title"><span><ShieldCheck size={19} /></span><div><h2>{L('角色定义', 'Role Definitions')}</h2><p>{L('基于角色的权限管理（RBAC），登录后按角色自动显示可用菜单', 'Role-based access control: menus adapt to the signed-in role')}</p></div></div>
            <div className="role-cards">{ROLE_CARDS.map(([key, zh, en, descZh, descEn, color]) => <div key={key} className={role === key ? 'current' : ''}><span style={{ background: color }}>{key === 'admin' ? <ShieldCheck size={17} /> : key === 'leader' ? <Users size={17} /> : key === 'member' ? <UserRound size={17} /> : <Eye size={17} />}</span><div><strong>{L(zh, en)}{role === key && <em>{L('当前', 'You')}</em>}</strong><p>{L(descZh, descEn)}</p></div></div>)}</div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><List size={19} /></span><div><h2>{L('权限矩阵', 'Permission Matrix')}</h2><p>{L('按 PRD 的 RBAC 定义，只读展示', 'Read-only matrix based on the PRD')}</p></div></div>
            <div className="table-wrap"><table className="data-table matrix-table"><thead><tr><th>{L('功能', 'Capability')}</th><th>{L('管理员', 'Admin')}</th><th>{L('组长', 'Lead')}</th><th>{L('成员', 'Member')}</th><th>{L('审核员', 'Reviewer')}</th></tr></thead><tbody>{PERMISSION_MATRIX.map(([zh, en, a, l, m, r]) => <tr key={zh}><td><strong>{L(zh, en)}</strong></td>{[a, l, m, r].map((v, i) => <td key={i}>{v ? <span className="matrix-yes"><Check size={15} /></span> : <span className="matrix-no">—</span>}</td>)}</tr>)}</tbody></table></div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><Users size={19} /></span><div><h2>{L('已开通账号', 'Provisioned Accounts')}</h2><p>{L('来自 Appwrite Auth 的账号档案', 'Accounts from the Appwrite directory')}</p></div></div>
            <div className="account-list">{accounts.length ? accounts.map(a => <div key={a.id}><Avatar name={a.name || a.email} size="sm" /><div><strong>{a.name || '—'}</strong><small>{a.email}</small></div><span className="role-tag">{a.role === 'admin' ? L('管理员', 'Admin') : a.role === 'leader' ? L('团队组长', 'Team Lead') : L('普通成员', 'Member')}</span><StatusBadge tone={a.status === 'active' ? 'green' : 'gray'} dot={false}>{a.status === 'active' ? L('正常', 'Active') : a.status || '—'}</StatusBadge></div>) : <p className="muted small-note">{L('暂无账号数据', 'No accounts found')}</p>}</div>
            <p className="greeting-hint"><Info size={15} /><span>{L('角色存放于 Appwrite Auth 的账号偏好中，由团队管理组统一维护；此处仅作查看，避免前端越权修改。', 'Roles live in Appwrite Auth preferences and are maintained by the Team Management Group; this page is read-only by design.')}</span></p>
          </section>
        </>}

        {tab === 'audit' && <AuditPanel isEn={isEn} />}
        {tab === 'feishu' && <FeishuSettings isEn={isEn} isAdmin={isAdmin} notify={notify} t={t} />}

        {tab === 'data' && <>
          <CsvImportPanel isEn={isEn} notify={notify} onImported={() => notify(L('数据已写入云端，刷新页面即可看到', 'Imported data is now in the cloud'))} />
          <section className="card settings-section"><div className="settings-title"><span><Database size={19} /></span><div><h2>{L('云端连接', 'Cloud Connection')}</h2><p>{L('前端通过区域端点直接连接 Appwrite TablesDB', 'The frontend connects to Appwrite TablesDB via the regional endpoint')}</p></div></div>
            <div className="cloud-status-grid"><div><span>{L('服务端点', 'Endpoint')}</span><strong>{APPWRITE_ENDPOINT}</strong></div><div><span>Project ID</span><strong>{APPWRITE_PROJECT}</strong></div><div><span>{L('数据库', 'Database')}</span><strong>{DB}</strong></div><div><span>{L('区域', 'Region')}</span><strong>sgp · Singapore</strong></div></div>
            <div className="cloud-check"><StatusBadge tone={cloudCheck?.ok ? 'green' : 'gray'} dot={false}>{cloudCheck?.ok ? L('连接正常', 'Connected') : L('检测中', 'Checking')}</StatusBadge><span>{cloudCheck?.at ? formatTime(cloudCheck.at.toISOString()) : '—'}</span><Button variant="secondary" icon={Activity} onClick={() => pingCloud().then(setCloudCheck).catch(() => setCloudCheck({ ok: false, at: new Date() }))}>{L('重新检测', 'Recheck')}</Button></div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><FileSpreadsheet size={19} /></span><div><h2>{L('数据表概览', 'Data Tables')}</h2><p>{L('当前工作区已加载的云端记录数', 'Records currently loaded from the cloud database')}</p></div></div>
            <div className="table-count-grid">{[
              ['teams', L('团队', 'Teams'), teams.length], ['members', L('成员', 'Members'), members.length],
              ['tasks', L('任务', 'Tasks'), tasks.length], ['reports', L('月度报告', 'Reports'), reports.length],
              ['points_transactions', L('积分流水', 'Transactions'), transactions.length], ['points_rules', L('积分规则', 'Rules'), rules.length],
              ['users', L('登录账号', 'Accounts'), accounts.length], ['app_settings', L('系统配置', 'Settings'), settingRows], ['reserve_volunteers', L('后备志愿者', 'Reserve volunteers'), reserves.length],
            ].map(([id, label, num]) => <div key={id}><span>{label}</span><strong>{num}</strong><small>{id}</small></div>)}</div>
          </section>
          <section className="card settings-section"><div className="settings-title"><span><Download size={19} /></span><div><h2>{L('数据导出与备份', 'Export & Backup')}</h2><p>{L('导出 CSV 留档；云端数据由 Appwrite 持续保存', 'Export CSV snapshots; cloud data is persisted by Appwrite')}</p></div></div>
            <div className="export-grid">{EXPORT_KINDS.map(([kind, zh, en]) => <Button key={kind} variant="secondary" icon={Download} onClick={() => doExport(kind)}>{L(zh, en)}</Button>)}</div>
            <p className="greeting-hint"><Info size={15} /><span>{L('最近导出：', 'Last export: ')}{formatTime(lastExport)}{L('。建议每月导出一次用于离线备份；积分流水与审核记录不可删除。', ' Export monthly for offline backup; points and review records are immutable.')}</span></p>
          </section>
        </>}

      </div>
    </div>
  </div>;
}

function SettingToggle({ title, description, value, onChange }) {
  return <div className="setting-toggle"><div><strong>{title}</strong><p>{description}</p></div><button className={`toggle ${value ? 'on' : ''}`} onClick={onChange}><i /></button></div>;
}

const TASK_PROJECTS = ['2026 年度大会', '品牌日常传播', '讲者招募计划', '年度合作计划'];
const TASK_TYPES = ['活动策划', '内容创作', '视觉设计', '品牌传播', '现场执行', '其他'];
const TASK_STATUSES = ['未开始', '进行中', '待审核', '已完成', '暂停'];

/** 截止日期在数据库里是「11月20日」这类展示串，编辑时转成 date 输入需要的 yyyy-mm-dd。 */
function toDateInput(value) {
  const text = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const hit = text.match(/(\d{1,2})\s*月\s*(\d{1,2})/);
  if (hit) return `${new Date().getFullYear()}-${String(hit[1]).padStart(2, '0')}-${String(hit[2]).padStart(2, '0')}`;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fromDateInput(value) {
  if (!value) return '';
  return value.slice(5).replace('-', '月') + '日';
}

/** 负责人搜索选择器：可输入关键字，从在编成员里选，避免手打错名字导致积分记不到人。 */
function MemberPicker({ value, members = [], onChange, placeholder, isEn }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const selected = resolveMember(members, value);
  const selectedName = selected?.name || '';
  const keyword = open ? query : (selected?.name || value || '');

  useEffect(() => {
    if (!open) return;
    const onDocClick = event => { if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const list = members
    .filter(m => `${m.name || ''}${m.english || ''}${m.team || ''}`.toLowerCase().includes((keyword || '').toLowerCase()))
    .slice(0, 8);

  return (
    <div className="member-picker" ref={wrapRef}>
      <div className="member-picker-field">
        {selected ? <Avatar name={selected.name} src={selected.avatar} size="xs" /> : <UserRound size={15} className="member-picker-icon" />}
        <input
          value={keyword}
          placeholder={placeholder || (isEn ? 'Search a member…' : '搜索成员姓名…')}
          onFocus={() => { setOpen(true); setQuery(''); }}
          onChange={e => { setQuery(e.target.value); onChange(''); }}
        />
        {value ? <button type="button" className="member-picker-clear" onMouseDown={e => e.preventDefault()} onClick={() => { onChange(''); setQuery(''); }} aria-label="clear"><X size={13} /></button> : null}
      </div>
      {open && (
        <div className="member-picker-menu">
          {list.length ? list.map(m => (
            <button type="button" key={m.id} className={m.name === selectedName ? 'selected' : ''} onMouseDown={e => e.preventDefault()} onClick={() => { onChange(m.name); setQuery(''); setOpen(false); }}>
              <Avatar name={m.name} src={m.avatar} size="xs" />
              <div><strong>{m.name}</strong><small>{m.team || '—'}{m.role === '组长' ? (isEn ? ' · Lead' : ' · 组长') : ''}</small></div>
              {m.name === selectedName ? <Check size={14} /> : null}
            </button>
          )) : <div className="member-picker-empty">{isEn ? 'No matching member' : '没有匹配的成员'}</div>}
        </div>
      )}
    </div>
  );
}

/** 新建 / 编辑任务共用的表单字段。 */
function TaskFields({ form, update, teams = [], members = [], isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const points = Number(form.points) || 0;
  const matchedOwner = resolveMember(members, form.owner);
  return (
    <div className="form-grid">
      <Field label={L('任务名称', 'Task title')} required full>
        <input autoFocus={!form.id} placeholder={L('例如：完成年度大会主视觉设计', 'e.g. Finish the annual event key visual')} value={form.title} onChange={e => update('title', e.target.value)} />
      </Field>
      <Field label={L('所属项目', 'Project')}>
        <input list="task-project-options" value={form.project} onChange={e => update('project', e.target.value)} placeholder={L('可自定义项目名', 'Custom project name')} />
        <datalist id="task-project-options">{TASK_PROJECTS.map(p => <option key={p} value={p} />)}</datalist>
      </Field>
      <Field label={L('任务类型', 'Type')}>
        <select value={form.type} onChange={e => update('type', e.target.value)}>{TASK_TYPES.map(v => <option key={v} value={v}>{displayValue(v, isEn ? 'en' : 'zh')}</option>)}</select>
      </Field>
      <Field label={L('所属团队', 'Team')} required hint={teams.length ? '' : L('请先在「团队管理」建立团队', 'Create a team first')}>
        <select value={form.team} onChange={e => update('team', e.target.value)}>
          {!teams.some(team => team.name === form.team) && form.team ? <option value={form.team}>{form.team}</option> : null}
          {teams.map(team => <option key={team.id} value={team.name}>{team.name}</option>)}
        </select>
      </Field>
      <Field label={L('任务负责人', 'Owner')} required hint={matchedOwner ? `${matchedOwner.team || ''}${matchedOwner.position ? ` · ${matchedOwner.position}` : ''}` : L('从在册成员中选择，积分才能入账', 'Pick a roster member so points can be credited')}>
        <MemberPicker value={form.owner} members={members} onChange={v => { update('owner', v); const picked = resolveMember(members, v); if (picked?.team) update('team', picked.team); }} isEn={isEn} />
      </Field>
      <Field label={L('团队成员', 'Team members')} full hint={L('可一次关联多位成员，任务完成时每人各记一份积分', 'Associate several members; each earns points when the task is completed')}>
        <MemberMultiPicker
          members={members.filter(m => m.name !== form.owner)}
          value={(form.collaborators || []).filter(n => n !== form.owner)}
          onChange={list => update('collaborators', list)}
          isEn={isEn}
          placeholder={L('搜索并添加一起做这件事的成员…', 'Search members working on this task…')}
        />
      </Field>
      <Field label={L('截止日期', 'Due date')}>
        <input type="date" value={toDateInput(form.due)} onChange={e => update('due', fromDateInput(e.target.value))} />
      </Field>
      <Field label={L('工时（小时）', 'Hours')} hint={L('计入团队工作量；按小时计分的规则会用到', 'Counts toward workload and hourly rules')}>
        <input type="number" min="0" step="0.5" placeholder="0" value={form.hours ?? ''} onChange={e => update('hours', e.target.value)} />
      </Field>
      <Field label={L('重要程度', 'Priority')}>
        <div className="radio-group">{['普通', '重要'].map(p => <button type="button" key={p} className={form.priority === p ? 'selected' : ''} onClick={() => update('priority', p)}><i />{displayValue(p, isEn ? 'en' : 'zh')}</button>)}</div>
      </Field>
      <Field label={L('任务状态', 'Status')}>
        <select value={form.status} onChange={e => update('status', e.target.value)}>{TASK_STATUSES.map(v => <option key={v} value={v}>{displayValue(v, isEn ? 'en' : 'zh')}</option>)}</select>
      </Field>
      <Field label={L('完成积分', 'Task points')} hint={L('任务完成时每位关联成员各记一份（留空则按规则自动计算）', 'Each associated member earns this amount on completion (blank = auto rule)')}>
        <div className="number-input">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={form.points}
            onChange={e => update('points', e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 3))}
          />
          <span>{L('分', 'pts')}</span>
        </div>
        {points > 0 && form.owner ? <small className="field-inline-hint">{L(`完成后 ${[form.owner, ...(form.collaborators || [])].filter(Boolean).length} 人各获得 ${points} 分`, `Each of ${[form.owner, ...(form.collaborators || [])].filter(Boolean).length} members earns ${points} pts`)}</small> : null}
      </Field>
      <Field label={L('任务说明', 'Description')} full>
        <textarea rows="3" placeholder={L('补充任务目标、交付要求或成果链接…', 'Goal, deliverable or reference link…')} value={form.description} onChange={e => update('description', e.target.value)} />
      </Field>
    </div>
  );
}

function TaskForm({ teams = [], members = [], defaultTeam = '', defaultOwner = '', onClose, onSave, isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const [form, setForm] = useState({
    title: '', project: '2026 年度大会', team: defaultTeam || teams[0]?.name || '', owner: defaultOwner || '',
    due: '2026-11-20', status: '未开始', priority: '普通', type: '活动策划',
    points: '3', description: '', collaborators: [], hours: '',
  });
  const [error, setError] = useState('');
  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const submit = () => {
    if (!form.title.trim()) { setError(L('请填写任务名称', 'Please enter a task title')); return; }
    if (!form.team) { setError(L('请选择所属团队', 'Please choose a team')); return; }
    const picked = resolveMember(members, form.owner);
    onSave({ ...form, owner: picked?.name || form.owner, team: form.team || picked?.team || '', title: form.title.trim(), due: fromDateInput(toDateInput(form.due)), points: Number(form.points) || 0, hours: form.hours === '' ? 0 : Math.max(0, Number(form.hours) || 0) });
  };
  return (
    <Modal
      title={L('新建任务', 'New task')}
      subtitle={L('记录一项清晰、可追踪的团队工作', 'Create a trackable piece of team work')}
      onClose={onClose}
      size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>{L('取消', 'Cancel')}</Button><Button icon={Check} onClick={submit}>{L('创建任务', 'Create task')}</Button></>}
    >
      <TaskFields form={form} update={update} teams={teams} members={members} isEn={isEn} />
      {error ? <span className="field-error">{error}</span> : null}
    </Modal>
  );
}

/** 任务详情：三个点进入，可直接修改任务、调整积分并手动入账。 */
function TaskDetail({ task, teams = [], members = [], transactions = [], onClose, onSave, onDelete, creditPoints, notify, isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const [form, setForm] = useState({
    id: task.id,
    title: task.title || '',
    project: task.project || '',
    type: task.type || '活动策划',
    team: task.team || '',
    owner: task.owner || '',
    due: task.due || '',
    status: task.status || '未开始',
    priority: task.priority || '普通',
    points: task.points ? String(task.points) : '',
    description: task.note || task.description || '',
    hours: task.hours ?? '',
    collaborators: task.collaborators || [],
  });
  const [error, setError] = useState('');
  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const txId = `tx_task_${task.id}`;
  const credited = transactions.find(tx => tx.id === txId || tx.report_id === String(task.id)) || null;

  const submit = () => {
    if (!form.title.trim()) { setError(L('请填写任务名称', 'Please enter a task title')); return; }
    const picked = resolveMember(members, form.owner);
    onSave({ ...form, owner: picked?.name || form.owner, title: form.title.trim(), points: Number(form.points) || 0, hours: form.hours === '' ? 0 : Math.max(0, Number(form.hours) || 0) }, { credit: form.status === '已完成' });
    onClose();
  };
  const creditNow = () => {
    const ok = creditPoints?.({ ...form, id: task.id, owner: form.owner, points: Number(form.points) || 0, team: form.team, title: form.title.trim() });
    if (!ok) notify?.(L('请先选择负责人并填写大于 0 的积分', 'Choose an owner and set points above 0'));
  };

  return (
    <Modal
      title={L('任务详情', 'Task detail')}
      subtitle={`${task.team || '—'} · ${task.project || '—'}`}
      onClose={onClose}
      size="lg"
      footer={<>
        <span className="task-footer-left"><Button variant="danger-ghost" icon={Trash2} onClick={() => onDelete(task)}>{L('删除任务', 'Delete')}</Button></span>
        <Button variant="secondary" onClick={onClose}>{L('取消', 'Cancel')}</Button>
        <Button icon={Check} onClick={submit}>{L('保存修改', 'Save changes')}</Button>
      </>}
    >
      <div className="task-detail-summary">
        <StatusBadge>{form.status}</StatusBadge>
        <StatusBadge tone={form.priority === '重要' ? 'red' : 'gray'} dot={false}>{displayValue(form.priority, isEn ? 'en' : 'zh')}</StatusBadge>
        <span><Avatar name={form.owner || '?'} src={resolveMember(members, form.owner)?.avatar} size="xs" />{resolveMember(members, form.owner)?.name || form.owner || L('未指定负责人', 'No owner')}</span>
        <span><CalendarDays size={14} />{form.due || '—'}</span>
        <span><Coins size={14} />{Number(form.points) || 0} {L('分', 'pts')}</span>
        {(form.collaborators || []).filter(n => n && n !== form.owner).length > 0 && <span className="task-crew"><UsersRound size={14} />{L('协作', 'Crew')} {form.collaborators.filter(n => n && n !== form.owner).length}</span>}
      </div>

      <TaskFields form={form} update={update} teams={teams} members={members} isEn={isEn} />

      <div className={`task-credit-box${credited ? ' credited' : ''}`}>
        <div>
          <strong>{credited ? L('积分已入账', 'Points credited') : L('积分尚未入账', 'Points not credited yet')}</strong>
          <p>
            {credited
              ? L(`已为 ${credited.member} 记入 ${credited.points} 分（${credited.date}）`, `${credited.points} pts credited to ${credited.member} (${credited.date})`)
              : L('将任务状态改为「已完成」并保存，或在下方立即入账。积分流水按任务唯一生成，不会重复记账。', 'Set the status to Completed and save, or credit now. Each task credits at most once.')}
          </p>
        </div>
        <Button variant="secondary" icon={Coins} onClick={creditNow} disabled={Boolean(credited) || !form.owner || Number(form.points) <= 0}>{credited ? L('已入账', 'Credited') : L('立即记入积分', 'Credit now')}</Button>
      </div>
      {error ? <span className="field-error">{error}</span> : null}
    </Modal>
  );
}

function ReportReview({ report, tasks = [], onClose, onApprove, onReturn, isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const [tab, setTab] = useState('月报内容');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [records, setRecords] = useState(null);

  // 成员参与情况来自 monthly_member_records（组长填报时逐人登记），不再用示例数据。
  useEffect(() => {
    let alive = true;
    fetchTable('monthly_member_records')
      .then(rows => { if (alive) setRecords(rows.filter(row => String(row.report_id) === String(report.id))); })
      .catch(() => { if (alive) setRecords([]); });
    return () => { alive = false; };
  }, [report.id]);

  const teamTasks = tasks.filter(task => task.team === report.team);
  const details = useMemo(() => {
    try { return JSON.parse(report.details || '{}'); } catch { return {}; }
  }, [report.details]);
  const monthLabel = report.month || '';
  const filledCount = (records || []).filter(row => Number(row.suggested_points) > 0 || row.participation).length;
  const recordPoints = (records || []).reduce((sum, row) => sum + (Number(row.suggested_points) || 0), 0);

  const handleReturn = () => {
    if (!comment.trim()) { setError(L('退回月报前，请填写具体修改意见', 'Please write revision notes before returning')); return; }
    onReturn(comment);
  };

  const tabs = [
    ['月报内容', L('月报内容', 'Content')],
    ['任务清单', L('任务清单', 'Tasks')],
    ['成员参与', L('成员参与', 'Members')],
    ['审核记录', L('审核记录', 'History')],
  ];

  return (
    <Modal
      title={`${report.team || '—'} · ${monthLabel}`}
      subtitle={`${report.leader || '—'} · ${L('提交于', 'Submitted')} ${report.submitted || '—'}`}
      onClose={onClose}
      size="xl"
      footer={<div className="review-footer">
        <div><ShieldCheck size={15} />{L('审核通过后，成员建议积分将自动入账并通知本人', 'Approving credits each member\u2019s suggested points automatically')}</div>
        <div>
          <Button variant="secondary" onClick={onClose}>{L('关闭', 'Close')}</Button>
          {report.status === '审核中' && <>
            <Button variant="danger-ghost" icon={RotateCcw} onClick={handleReturn}>{L('退回修改', 'Return')}</Button>
            <Button icon={Check} onClick={onApprove}>{L('审核通过并入账', 'Approve & credit')}</Button>
          </>}
        </div>
      </div>}
    >
      <div className="review-status-row">
        <StatusBadge>{report.status}</StatusBadge>
        <span>{monthLabel}</span>
        <span>{L('月报编号', 'Report')} MR-{String(report.id || '').slice(-8).toUpperCase()}</span>
      </div>
      <div className="review-tabs">{tabs.map(([key, label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>

      {tab === '月报内容' && <div className="review-content">
        <div className="review-stat-grid">
          <div><span>{L('本月任务', 'Tasks')}</span><strong>{teamTasks.length}<small> {L('项', '')}</small></strong></div>
          <div><span>{L('累计工作量', 'Workload')}</span><strong>{Number(report.hours) || 0}<small> h</small></strong></div>
          <div><span>{L('参与成员', 'Members')}</span><strong>{filledCount || Number(report.active) || 0}<small> {L('人', '')}</small></strong></div>
          <div><span>{L('建议积分', 'Suggested points')}</span><strong>{recordPoints || Number(report.points) || 0}<small> {L('分', 'pts')}</small></strong></div>
        </div>
        <ReviewSection title={L('本月工作总结', 'Summary')} text={report.summary || L('组长尚未填写本月工作总结。', 'The lead has not filled the summary yet.')} />
        <ReviewSection title={L('本月核心目标', 'Key goals')} text={report.goal || '—'} />
        <ReviewSection title={L('下月工作计划', 'Next month')} text={report.next || '—'} />
        {details.unfinished ? <ReviewSection title={L('本月未完成事项', 'Unfinished')} text={details.unfinished} /> : null}
        {details.support ? <ReviewSection title={L('需要其他团队支持', 'Support needed')} text={details.support} /> : null}
        {details.cross_team ? <ReviewSection title={L('跨组合作情况', 'Cross-team work')} text={details.cross_team} /> : null}
        {details.suggestions ? <ReviewSection title={L('对团队管理组的建议', 'Suggestions')} text={details.suggestions} /> : null}
        <div className="review-comment">
          <Field label={L('审核意见', 'Review notes')} hint={L('退回修改时必填', 'Required when returning')}>
            <textarea rows="3" value={comment} onChange={e => { setComment(e.target.value); setError(''); }} placeholder={L('写下对团队工作的反馈或需要补充的内容…', 'Feedback or what needs to be added…')} />
            {error ? <span className="field-error">{error}</span> : null}
          </Field>
        </div>
      </div>}

      {tab === '任务清单' && (teamTasks.length
        ? <div className="review-tasks">{teamTasks.map((task, i) => (
          <div key={task.id}>
            <span className="task-index">{String(i + 1).padStart(2, '0')}</span>
            <div><strong>{task.title}</strong><p>{task.type || L('任务', 'Task')} · {L('负责人', 'Owner')} {task.owner || '—'} · {task.due || '—'}</p></div>
            <StatusBadge>{task.status}</StatusBadge>
            <span>{Number(task.points) || 0} {L('分', 'pts')}</span>
          </div>
        ))}</div>
        : <EmptyState title={L('本月报没有关联任务', 'No tasks linked')} description={L('组长在月报「任务清单」中补充后，这里会显示真实任务。', 'Tasks added in the report will show up here.')} />
      )}

      {tab === '成员参与' && (records === null
        ? <div className="fx-empty">{L('正在读取成员参与记录…', 'Loading member records…')}</div>
        : records.length
          ? <div className="member-record-list">{records.map(row => (
            <div key={row.id}>
              <Avatar name={row.member} size="sm" />
              <div>
                <strong>{row.member}</strong>
                <p>{[row.participation || L('未登记', 'Not recorded'), row.event_count ? `${L('参与', '')} ${row.event_count} ${L('次活动', 'events')}` : '', row.follow_up || ''].filter(Boolean).join(' · ')}</p>
              </div>
              <StatusBadge>{row.participation || '正常'}</StatusBadge>
              <strong>+{Number(row.suggested_points) || 0} {L('分', 'pts')}</strong>
            </div>
          ))}</div>
          : <EmptyState title={L('尚未登记成员参与情况', 'No member records')} description={L('组长在月报第 3 部分逐人登记后，这里会显示。', 'Records appear after the lead fills part 3.')} />
      )}

      {tab === '审核记录' && <div className="audit-timeline">
        <div><i /><span>{report.submitted || '—'}</span><strong>{report.leader || '—'} {L('提交了团队月报', 'submitted the report')}</strong><p>{L(`共 ${teamTasks.length} 项任务、${filledCount || 0} 位成员参与、建议积分 ${recordPoints || Number(report.points) || 0} 分。`, `${teamTasks.length} tasks, ${filledCount || 0} members, ${recordPoints || Number(report.points) || 0} pts suggested.`)}</p></div>
        <div><i /><span>{report.status}</span><strong>{L('当前审核状态', 'Current status')}</strong><p>{report.status === '审核中' ? L('等待管理员审核；通过后成员积分自动入账并发飞书通知。', 'Awaiting review. Approval credits points and notifies via Feishu.') : report.status === '待修改' ? L('已退回组长修改，修改后需重新提交。', 'Returned for revision.') : L('已通过审核，成员积分已入账。', 'Approved and credited.')}</p></div>
      </div>}
    </Modal>
  );
}

function ReviewSection({ title, text }) { return <div className="review-section"><h3>{title}</h3><p>{text}</p></div>; }

function ReportEditor({ report, teams = [], members = [], tasks = [], defaultTeam = '', onClose, onSave, isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const now = new Date();
  const monthLabel = report?.month || `${now.getFullYear()}年${now.getMonth() + 1}月`;
  const monthNumber = Number(String(monthLabel).match(/(\d{1,2})\s*月/)?.[1]) || now.getMonth() + 1;
  const initialTeam = report?.team || defaultTeam || teams[0]?.name || '';

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    team: initialTeam,
    month: monthLabel,
    summary: report?.summary || '',
    goal: report?.goal || '',
    next: report?.next || '',
    unfinished: '',
    support: '',
    praise: report?.praised_member || '',
    crossTeam: '',
    suggestion: '',
  });
  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  // 组员：按当前团队自动带出（组长打开就能看到本组全部在编成员）
  const teamMembers = useMemo(() => members.filter(m => m.team === form.team), [members, form.team]);
  const [recordEdits, setRecordEdits] = useState({});
  const records = teamMembers.map(m => ({
    name: m.name,
    role: m.role,
    status: '正常',
    events: '',
    points: '',
    followUp: false,
    ...(recordEdits[m.name] || {}),
  }));
  const setRecord = (name, patch) => setRecordEdits(prev => ({ ...prev, [name]: { ...(prev[name] || {}), ...patch } }));

  // 任务：自动汇总本组真实任务 + 本次月报中新增的任务
  const [addedTasks, setAddedTasks] = useState([]);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskDraft, setTaskDraft] = useState({ title: '', owner: '', due: '', points: '0', type: '活动策划', status: '已完成' });
  const teamTasks = useMemo(() => tasks.filter(t => t.team === form.team), [tasks, form.team]);
  const allTasks = [...teamTasks, ...addedTasks];
  const stats = {
    total: allTasks.length,
    done: allTasks.filter(t => t.status === '已完成').length,
    hours: Math.round(allTasks.reduce((s, t) => s + (Number(t.hours) || 0), 0)),
  };
  const addTask = () => {
    if (!taskDraft.title.trim()) return;
    setAddedTasks(prev => [...prev, {
      id: `draft_${Date.now()}`,
      title: taskDraft.title.trim(),
      project: monthLabel,
      team: form.team,
      type: taskDraft.type,
      owner: taskDraft.owner || '',
      due: taskDraft.due || '',
      status: taskDraft.status,
      priority: '普通',
      progress: 0,
      hours: 0,
      points: Number(taskDraft.points) || 0,
      collaborators: taskDraft.owner ? [taskDraft.owner] : [],
    }]);
    setTaskDraft({ title: '', owner: '', due: '', points: '0', type: '活动策划', status: '已完成' });
  };
  const removeTask = id => setAddedTasks(prev => prev.filter(t => t.id !== id));

  const activeCount = records.filter(r => r.status !== '暂未参与').length;
  const suggestedPoints = records.reduce((s, r) => s + (Number(r.points) || 0), 0);
  const steps = [
    ['团队工作总结', FileText],
    ['任务清单', CheckSquare],
    ['成员参与情况', Users],
    ['团队总结与提交', ClipboardCheck],
  ];

  const submitSave = submit => {
    const payload = {
      ...form,
      tasks: stats.total,
      hours: stats.hours,
      active: activeCount,
      points: suggestedPoints,
      praised_member: form.praise || '',
      status: submit ? '审核中' : '填写中',
    };
    onSave(payload, submit, {
      // 只把本次新增的任务写回任务表，已有任务不重复创建
      tasks: addedTasks,
      records: records
        .filter(r => r.status !== '暂未参与' || Number(r.points) > 0 || r.followUp)
        .map(r => ({ ...r, points: Number(r.points) || 0, events: Number(r.events) || 0 })),
    });
  };

  return (
    <Modal
      title={`${form.team || L('未选择团队', 'No team')} · ${monthNumber} 月月报`}
      subtitle={L('填写完成后提交，管理员审核结果会通过飞书通知', 'Submit when ready — review results are sent via Feishu')}
      onClose={onClose}
      size="full"
      footer={<>
        <Button variant="secondary" icon={Save} onClick={() => submitSave(false)}>{L('保存草稿', 'Save draft')}</Button>
        <div className="editor-footer-right">
          {step > 1 && <Button variant="secondary" onClick={() => setStep(step - 1)}>{L('上一步', 'Back')}</Button>}
          {step < 4
            ? <Button onClick={() => setStep(step + 1)}>{L('下一步', 'Next')}<ChevronRight size={15} /></Button>
            : <Button icon={Send} onClick={() => submitSave(true)}>{L('确认提交月报', 'Submit report')}</Button>}
        </div>
      </>}
    >
      <div className="report-editor-layout">
        <aside className="editor-steps">
          {steps.map(([label, Icon], i) => (
            <button key={label} className={step === i + 1 ? 'active' : step > i + 1 ? 'done' : ''} onClick={() => setStep(i + 1)}>
              <span>{step > i + 1 ? <Check size={16} /> : <Icon size={17} />}</span>
              <div><small>{L(`第 ${i + 1} 部分`, `Part ${i + 1}`)}</small><strong>{L(label, ['Team summary', 'Task list', 'Member participation', 'Summary & submit'][i])}</strong></div>
            </button>
          ))}
          <div className="editor-tip"><Info size={17} /><p>{L('组员名单按团队自动带出，请核对参与情况后再提交。', 'Members are loaded from the team automatically — review participation before submitting.')}</p></div>
        </aside>

        <div className="editor-form">
          {step === 1 && <>
            <div className="editor-section-title"><span>01</span><div><h2>{L('团队整体工作情况', 'Team overview')}</h2><p>{L('简要记录团队本月最重要的工作与下一步计划。', 'The most important work this month and the plan ahead.')}</p></div></div>
            <div className="form-grid">
              <Field label={L('所属月份', 'Month')}><input value={form.month} onChange={e => update('month', e.target.value)} /></Field>
              <Field label={L('所属团队', 'Team')} required>
                <select value={form.team} onChange={e => update('team', e.target.value)}>
                  {!teams.some(team => team.name === form.team) && form.team ? <option value={form.team}>{form.team}</option> : null}
                  {teams.map(team => <option key={team.id} value={team.name}>{team.name}</option>)}
                </select>
              </Field>
              <Field label={L('本月工作总结', 'Summary')} required full>
                <textarea rows="4" value={form.summary} onChange={e => update('summary', e.target.value)} placeholder={L('概述本月团队的主要工作、成果和进展…', 'What the team did this month…')} />
                <span className="word-count">{form.summary.length} / 1000</span>
              </Field>
              <Field label={L('本月核心目标', 'Key goals')} required full><textarea rows="3" value={form.goal} onChange={e => update('goal', e.target.value)} placeholder={L('本月最重要的目标是什么？完成情况如何？', 'The most important goals and how they went')} /></Field>
              <Field label={L('本月未完成事项', 'Unfinished')} full><textarea rows="3" value={form.unfinished} onChange={e => update('unfinished', e.target.value)} placeholder={L('如有未完成事项，请说明原因与当前状态（选填）', 'Optional')} /></Field>
              <Field label={L('下月工作计划', 'Next month')} required full><textarea rows="3" value={form.next} onChange={e => update('next', e.target.value)} placeholder={L('列出下月最重要的工作计划…', 'Plans for next month…')} /></Field>
              <Field label={L('需要其他团队支持的事项', 'Support needed')} full><textarea rows="2" value={form.support} onChange={e => update('support', e.target.value)} placeholder={L('明确需要的支持与协作团队（选填）', 'Optional')} /></Field>
            </div>
          </>}

          {step === 2 && <>
            <div className="editor-section-title"><span>02</span><div><h2>{L('团队任务清单', 'Task list')}</h2><p>{L('自动汇总本组任务，可继续补充本月完成的任务与交付成果。', 'Tasks of this team are listed automatically — add any missing ones.')}</p></div></div>
            <div className="editor-task-summary">
              <div><strong>{stats.total}</strong><span>{L('本月任务', 'Tasks')}</span></div>
              <div><strong>{stats.done}</strong><span>{L('已完成', 'Completed')}</span></div>
              <div><strong>{stats.hours}h</strong><span>{L('累计工作量', 'Workload')}</span></div>
              <Button variant="secondary" icon={Plus} onClick={() => setShowTaskForm(v => !v)}>{L('添加任务', 'Add task')}</Button>
            </div>

            {showTaskForm && (
              <div className="editor-task-form">
                <input autoFocus value={taskDraft.title} onChange={e => setTaskDraft(prev => ({ ...prev, title: e.target.value }))} placeholder={L('任务名称，例如：完成大会主视觉终稿', 'Task title')} />
                <select value={taskDraft.owner} onChange={e => setTaskDraft(prev => ({ ...prev, owner: e.target.value }))}>
                  <option value="">{L('负责人（可选）', 'Owner (optional)')}</option>
                  {teamMembers.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select>
                <input type="date" value={taskDraft.due} onChange={e => setTaskDraft(prev => ({ ...prev, due: e.target.value ? `${e.target.value.slice(5, 7)}月${e.target.value.slice(8, 10)}日` : '' }))} />
                <select value={taskDraft.status} onChange={e => setTaskDraft(prev => ({ ...prev, status: e.target.value }))}>
                  {['已完成', '进行中'].map(option => <option key={option} value={option}>{displayValue(option, isEn ? 'en' : 'zh')}</option>)}
                </select>
                <div className="number-input editor-task-points">
                  <input type="text" inputMode="numeric" placeholder="0" value={taskDraft.points} onChange={e => setTaskDraft(prev => ({ ...prev, points: e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 3) }))} />
                  <span>{L('分', 'pts')}</span>
                </div>
                <Button icon={Check} onClick={addTask} disabled={!taskDraft.title.trim()}>{L('加入清单', 'Add')}</Button>
              </div>
            )}

            <div className="editor-task-list">
              {allTasks.length ? allTasks.map(t => (
                <div key={t.id}>
                  <span className={`task-check ${t.status === '已完成' ? 'checked' : ''}`}>{t.status === '已完成' && <Check size={13} />}</span>
                  <div>
                    <strong>{t.title}</strong>
                    <p>{t.type || L('任务', 'Task')} · {t.owner || L('未指派', 'Unassigned')} · {t.due || L('无截止日期', 'No due date')}{Number(t.points) > 0 ? ` · ${t.points} ${L('分', 'pts')}` : ''}</p>
                  </div>
                  <StatusBadge>{t.status || '进行中'}</StatusBadge>
                  {String(t.id).startsWith('draft_')
                    ? <button className="icon-button" title={L('移除', 'Remove')} onClick={() => removeTask(t.id)}><Trash2 size={15} /></button>
                    : <span />}
                </div>
              )) : <EmptyState title={L('该团队还没有任务', 'No tasks yet')} description={L('点击「添加任务」补录本月已完成的工作。', 'Use “Add task” to record what the team did.')} />}
            </div>
          </>}

          {step === 3 && <>
            <div className="editor-section-title"><span>03</span><div><h2>{L('组员月度参与情况', 'Member participation')}</h2><p>{L('名单按团队自动带出，逐位填写参与情况与建议积分。', 'Members are listed from the team — fill in participation and suggested points.')}</p></div></div>
            {teamMembers.length ? <>
              <div className="batch-actions">
                <span>{L(`已带出 ${teamMembers.length} 位在编成员 · 已登记 ${records.filter(r => r.status !== '暂未参与').length} 位`, `${teamMembers.length} members · ${records.filter(r => r.status !== '暂未参与').length} recorded`)}</span>
                <Button variant="secondary" onClick={() => setRecordEdits(prev => {
                  const next = { ...prev };
                  teamMembers.forEach(m => { next[m.name] = { ...(next[m.name] || {}), status: '正常' }; });
                  return next;
                })}>{L('批量设为正常参与', 'Mark all as normal')}</Button>
              </div>
              <div className="editor-member-table">
                <div className="editor-member-head"><span>{L('成员', 'Member')}</span><span>{L('参与状态', 'Status')}</span><span>{L('参与活动次数', 'Events')}</span><span>{L('建议积分', 'Points')}</span><span>{L('是否需要跟进', 'Follow-up')}</span></div>
                {records.map(r => (
                  <div className="editor-member-row" key={r.name}>
                    <div><Avatar name={r.name} size="sm" /><div><strong>{r.name}</strong><small>{r.role === '组长' ? L('组长', 'Lead') : L('成员', 'Member')}</small></div></div>
                    <select value={r.status} onChange={e => setRecord(r.name, { status: e.target.value })}>
                      {['活跃', '正常', '低频', '暂未参与'].map(option => <option key={option} value={option}>{displayValue(option, isEn ? 'en' : 'zh')}</option>)}
                    </select>
                    <input type="text" inputMode="numeric" placeholder="0" value={r.events} onChange={e => setRecord(r.name, { events: e.target.value.replace(/[^\d]/g, '').slice(0, 3) })} />
                    <div className="suggested-points">
                      <input type="text" inputMode="numeric" placeholder="0" value={r.points} onChange={e => setRecord(r.name, { points: e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 3) })} />
                      <span>{L('分', 'pts')}</span>
                    </div>
                    <button type="button" className={`toggle ${r.followUp ? 'on' : ''}`} onClick={() => setRecord(r.name, { followUp: !r.followUp })} aria-label="follow-up"><i /></button>
                  </div>
                ))}
              </div>
              <div className="points-calculation-note"><Info size={16} /><span>{L('建议积分为本月手工登记的参考值，最终以管理员审核入账为准；审核通过后会通过飞书通知本人。', 'Suggested points are reviewed by an admin; members are notified via Feishu once credited.')}</span></div>
            </> : <EmptyState title={L('该团队暂无在编成员', 'No active members in this team')} description={L('请先在「成员管理」中把成员归入该团队，或同步飞书通讯录。', 'Assign members to this team or sync the Feishu directory first.')} />}
          </>}

          {step === 4 && <>
            <div className="editor-section-title"><span>04</span><div><h2>{L('团队总结与协作评价', 'Summary & collaboration')}</h2><p>{L('记录数据之外，那些同样重要的团队故事。', 'The stories behind the numbers.')}</p></div></div>
            <div className="form-grid">
              <Field label={L('本月团队最重要的成果', 'Key achievement')} required full><textarea rows="3" value={form.summary} onChange={e => update('summary', e.target.value)} placeholder={L('本月最值得记录的团队成果…', 'The achievement worth recording')} /></Field>
              <Field label={L('最值得肯定的成员及原因', 'Member to praise')} full><textarea rows="3" value={form.praise} onChange={e => update('praise', e.target.value)} placeholder={L('认可具体的人与具体的贡献…', 'Name the person and the contribution')} /></Field>
              <Field label={L('本月跨组合作情况', 'Cross-team work')} full><textarea rows="3" value={form.crossTeam} onChange={e => update('crossTeam', e.target.value)} placeholder={L('记录与其他团队协作的事项与成果…', 'What you did with other teams')} /></Field>
              <Field label={L('对团队管理组的建议', 'Suggestions')} full><textarea rows="3" value={form.suggestion} onChange={e => update('suggestion', e.target.value)} placeholder={L('有哪些支持能让团队更好地工作？（选填）', 'Optional')} /></Field>
            </div>
            <div className="submit-checklist">
              <h3><CircleCheck size={18} />{L('提交前检查', 'Before submitting')}</h3>
              <div>{form.summary.trim() ? <Check size={15} /> : <CircleAlert size={15} />}{L('团队工作总结已填写', 'Team summary filled')}</div>
              <div>{stats.total ? <Check size={15} /> : <CircleAlert size={15} />}{L(`任务清单 ${stats.total} 项，已完成 ${stats.done} 项`, `${stats.total} tasks, ${stats.done} completed`)}</div>
              <div>{records.length ? <Check size={15} /> : <CircleAlert size={15} />}{L(`成员参与情况：${records.length} 位成员，建议积分合计 ${suggestedPoints} 分`, `${records.length} members, ${suggestedPoints} pts suggested`)}</div>
              <div>{form.next.trim() ? <Check size={15} /> : <CircleAlert size={15} />}{L('下月工作计划已填写', 'Next month plan filled')}</div>
            </div>
          </>}
        </div>
      </div>
    </Modal>
  );
}

function txYmd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function txNormalizeDate(s) {
  if (!s) return txYmd(new Date());
  if (/^\s*(刚刚|just now)\s*$/i.test(s)) return txYmd(new Date());
  const iso = String(s).match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${String(iso[2]).padStart(2, '0')}-${String(iso[3]).padStart(2, '0')}`;
  const cn = String(s).match(/(\d{1,2})月(\d{1,2})[日号]/);
  if (cn) return `${new Date().getFullYear()}-${String(cn[1]).padStart(2, '0')}-${String(cn[2]).padStart(2, '0')}`;
  return txYmd(new Date());
}
function txLevel(p) { if (p <= 0) return 0; if (p <= 2) return 1; if (p <= 5) return 2; if (p <= 9) return 3; return 4; }
function txFmtDate(s) {
  const iso = String(s || '').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${Number(iso[2])}月${Number(iso[3])}日`;
  return s || '—';
}
function MemberDetail({ member, transactions = [], tasks = [], teams = [], isAdmin = false, onClose, exportCsv, notify, isEn, language, onUpdate, onReload }) {
  const L = (zh, en) => (isEn ? en : zh);
  const [tab, setTab] = useState('贡献概览');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [syncState, setSyncState] = useState('idle');
  const [syncResult, setSyncResult] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [org, setOrg] = useState(null);
  const [orgLoading, setOrgLoading] = useState(false);

  // 仅取该成员的真实积分流水，避免同名或演示数据串味。
  const myTx = useMemo(() => (transactions || []).filter(tx => tx && tx.member === member.name), [transactions, member.name]);
  const totalPoints = myTx.reduce((s, tx) => s + (Number(tx.points) || 0), 0);
  const myTasks = useMemo(() => (tasks || []).filter(item => item && item.owner === member.name), [tasks, member.name]);
  const doneTaskCount = myTasks.filter(item => item.status === '已完成').length;
  const monthPoints = myTx.filter(tx => monthIndex(tx) === new Date().getMonth() + 1).reduce((s, tx) => s + (Number(tx.points) || 0), 0);
  // GitHub 式贡献轨迹：按日期聚合真实流水，最近 10 周（70 天），对齐到周日开头。
  const heatmap = useMemo(() => {
    const byDate = {};
    for (const tx of myTx) {
      const key = txNormalizeDate(tx.date);
      byDate[key] = (byDate[key] || 0) + (Number(tx.points) || 0);
    }
    const WEEKS = 10;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay() - (WEEKS - 1) * 7);
    const cells = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = txYmd(d);
      const pts = byDate[key] || 0;
      cells.push({ key, points: pts, level: txLevel(pts), future: d > today });
    }
    return cells;
  }, [myTx]);
  const recent = useMemo(() => [...myTx].sort((a, b) => txNormalizeDate(b.date).localeCompare(txNormalizeDate(a.date))).slice(0, 6), [myTx]);
  const ledger = useMemo(() => [...myTx].sort((a, b) => txNormalizeDate(b.date).localeCompare(txNormalizeDate(a.date))), [myTx]);

  const feishuProfile = useMemo(() => {
    try {
      const parsed = member.feishu_profile ? JSON.parse(member.feishu_profile) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch { return {}; }
  }, [member.feishu_profile]);
  const isFeishuMember = Boolean(member.feishu_open_id);

  const startEdit = () => {
    setForm({
      name: member.name || '', english: member.english || '', email: member.email || '',
      team: member.team || '', position: member.position || '', role: member.role || '成员',
      status: member.status || '正常', joined: member.joined || '',
      member_status: member.member_status || 'active', introduction: member.introduction || '',
    });
    setEditing(true);
  };
  const cancelEdit = () => { setEditing(false); setForm(null); };
  const updateField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const saveEdit = () => {
    if (!form?.name?.trim()) { notify(L('请填写姓名', 'Name is required')); return; }
    onUpdate?.({ ...form, name: form.name.trim() });
    setEditing(false); setForm(null);
    notify(L('档案已保存并同步到云端', 'Profile saved'));
  };

  const syncErrorText = res => {
    if (!res) return L('未知错误', 'Unknown error');
    if (res.error === 'UNAUTHORIZED' || res.error === 'FORBIDDEN') return L('需要以管理员身份通过飞书登录后才能执行同步（当前会话无服务端权限）', 'Sign in with Feishu as an admin to run sync');
    return res.message || res.error || L('未知错误', 'Unknown error');
  };

  const runMemberSync = async () => {
    if (!isFeishuMember) { notify(L('该成员不是飞书同步来源，无法从飞书拉取', 'This member has no Feishu account')); return; }
    setSyncState('syncing'); setSyncError('');
    const res = await feishuSyncMember({ openId: member.feishu_open_id, memberId: member.id });
    if (res?.ok) {
      setSyncResult(res);
      setSyncState('done');
      onUpdate?.(res.patch || {});
      notify(res.email?.available
        ? L('已从飞书同步组别、职务与邮箱', 'Synced team, position and email from Feishu')
        : L('已同步组别与职务；飞书未返回邮箱（需开通邮箱权限）', 'Synced team and position; Feishu returned no email'));
    } else {
      setSyncState('error');
      setSyncError(syncErrorText(res));
      notify(L(`同步失败：${syncErrorText(res)}`, `Sync failed: ${syncErrorText(res)}`));
    }
  };

  const loadOrg = async () => {
    setOrgLoading(true);
    const res = await feishuOrgSnapshot();
    setOrgLoading(false);
    if (res?.ok) setOrg(res);
    else notify(L(`读取飞书组织架构失败：${syncErrorText(res)}`, `Failed to read Feishu org: ${syncErrorText(res)}`));
  };

  const runFullSync = async () => {
    setSyncState('syncing'); setSyncError('');
    const res = await feishuSync('incremental');
    if (res?.ok) {
      setSyncState('done');
      notify(L(`飞书通讯录已同步：更新 ${res.updated ?? 0} 位成员，组别与负责人已对齐`, `Directory synced: ${res.updated ?? 0} members updated`));
      onReload?.();
    } else {
      setSyncState('error');
      setSyncError(syncErrorText(res));
      notify(L(`同步失败：${syncErrorText(res)}`, `Sync failed: ${syncErrorText(res)}`));
    }
  };

  const tabs = ['贡献概览', '参与记录', '积分明细', '档案信息', ...(isAdmin ? ['飞书同步'] : [])];
  const tabLabel = key => ({
    '贡献概览': L('贡献概览', 'Overview'),
    '参与记录': L('参与记录', 'Activity'),
    '积分明细': L('积分明细', 'Points ledger'),
    '档案信息': L('档案信息', 'Profile'),
    '飞书同步': L('飞书同步', 'Feishu sync'),
  }[key] || key);

  const infoRows = [
    [L('姓名', 'Name'), member.name || '—'],
    [L('英文名', 'English name'), member.english || '—'],
    [L('联系邮箱', 'Email'), member.email || '—'],
    [L('所属团队', 'Team'), member.team || '—'],
    [L('担任职务', 'Position'), member.position || member.role || '—'],
    [L('参与身份', 'Role'), member.role || '—'],
    [L('状态', 'Status'), member.status || '—'],
    [L('档案归属', 'Archive'), member.member_status === 'active' ? L('在编成员', 'Active') : L('历届成员（已归档）', 'Alumni (archived)')],
    [L('加入时间', 'Joined'), member.joined || '—'],
    [L('飞书账号', 'Feishu account'), isFeishuMember ? `…${String(member.feishu_open_id).slice(-10)}` : L('非飞书来源（手动创建）', 'Not from Feishu (manual)')],
    [L('飞书部门', 'Feishu dept'), feishuProfile.department_name || '—'],
    [L('部门负责人', 'Dept owner'), feishuProfile.leader_name || '—'],
    [L('最近同步', 'Last sync'), member.last_sync_at ? String(member.last_sync_at).replace('T', ' ').slice(0, 16) : '—'],
  ];

  return (
    <Modal
      title={L('成员档案', 'Member profile')}
      subtitle={`Member ID · ${String(member.id || '').toUpperCase().slice(0, 20)}`}
      onClose={onClose}
      size="lg"
      footer={editing
        ? <><Button variant="secondary" onClick={cancelEdit}>{L('取消', 'Cancel')}</Button><Button icon={Check} onClick={saveEdit}>{L('保存档案', 'Save profile')}</Button></>
        : <><Button variant="secondary" onClick={onClose}>{L('关闭', 'Close')}</Button><Button variant="secondary" icon={Download} onClick={() => exportCsv(`${member.name}年度贡献报告`)}>{L('导出贡献报告', 'Export report')}</Button></>}
    >
      <div className="member-profile-hero">
        <Avatar name={member.name} src={member.avatar} size="xl" />
        <div>
          <h2>{member.name}<span>{member.english}</span></h2>
          <p>{member.team || L('未分配团队', 'No team')} · {member.position || member.role || L('成员', 'Member')}</p>
          <div>
            <StatusBadge>{member.status}</StatusBadge>
            <span><CalendarDays size={14} />{L('加入于', 'Joined')} {member.joined || '—'}</span>
            {member.member_status !== 'active' && <StatusBadge tone="gray">{L('历届', 'Alumni')}</StatusBadge>}
          </div>
        </div>
        {!editing && <button className="icon-button bordered" title={L('编辑档案', 'Edit profile')} onClick={startEdit}><Pencil size={17} /></button>}
      </div>

      {editing ? (
        <div className="member-edit-panel">
          <div className="form-grid">
            <Field label={L('姓名', 'Name')} required><input autoFocus value={form.name} onChange={e => updateField('name', e.target.value)} /></Field>
            <Field label={L('英文名', 'English name')}><input value={form.english} onChange={e => updateField('english', e.target.value)} /></Field>
            <Field label={L('联系邮箱', 'Email')} hint={isFeishuMember ? L('飞书同步会覆盖此字段', 'Feishu sync overwrites this') : ''}><input type="email" value={form.email} onChange={e => updateField('email', e.target.value)} placeholder="name@example.com" /></Field>
            <Field label={L('所属团队', 'Team')}>
              <select value={form.team} onChange={e => updateField('team', e.target.value)}>
                <option value="">{L('未分配', 'Unassigned')}</option>
                {teams.map(team => <option key={team.id} value={team.name}>{team.name}</option>)}
                {form.team && !teams.some(team => team.name === form.team) ? <option value={form.team}>{form.team}</option> : null}
              </select>
            </Field>
            <Field label={L('担任职务', 'Position')} hint={L('与飞书 job_title 对应', 'Mirrors Feishu job_title')}><input value={form.position} onChange={e => updateField('position', e.target.value)} placeholder={L('如：视觉设计', 'e.g. Visual designer')} /></Field>
            <Field label={L('参与身份', 'Role')}>
              <select value={form.role} onChange={e => updateField('role', e.target.value)}>
                <option value="组长">{L('组长', 'Team lead')}</option>
                <option value="副组长">{L('副组长', 'Deputy lead')}</option>
                <option value="成员">{L('成员', 'Member')}</option>
              </select>
            </Field>
            <Field label={L('状态', 'Status')}>
              <select value={form.status} onChange={e => updateField('status', e.target.value)}>
                <option value="正常">{L('正常', 'Active')}</option>
                <option value="暂停">{L('暂停', 'Paused')}</option>
                <option value="退出">{L('退出', 'Left')}</option>
              </select>
            </Field>
            <Field label={L('档案归属', 'Archive')} hint={L('历届成员不计入在编名册与排名', 'Alumni are excluded from roster and rankings')}>
              <select value={form.member_status} onChange={e => updateField('member_status', e.target.value)}>
                <option value="active">{L('在编成员', 'Active')}</option>
                <option value="alumni">{L('历届成员（归档）', 'Alumni (archived)')}</option>
              </select>
            </Field>
            <Field label={L('加入时间', 'Joined')}><input value={form.joined} onChange={e => updateField('joined', e.target.value)} placeholder="2026.03" /></Field>
            <Field label={L('个人简介', 'Introduction')} full><textarea rows="3" value={form.introduction} onChange={e => updateField('introduction', e.target.value)} placeholder={L('兴趣方向、可承担的工作等（选填）', 'Interests, strengths, optional')} /></Field>
          </div>
          <p className="member-edit-hint"><Info size={15} />{L('保存后立即写入云端数据库；飞书来源的成员下次同步时，组别与负责人会被飞书数据覆盖。', 'Saved to the cloud database immediately. For Feishu-sourced members, team and leader are overwritten by the next sync.')}</p>
        </div>
      ) : (
        <>
          <div className="member-detail-stats">
            <div><strong>{totalPoints}</strong><span>{L('年度累计积分', 'Annual points')}</span></div>
            <div><strong>{doneTaskCount}</strong><span>{L('年度完成任务', 'Tasks done')}</span></div>
            <div><strong>{myTx.length}</strong><span>{L('参与记录条数', 'Participation records')}</span></div>
            <div><strong>{monthPoints}</strong><span>{L('本月新增积分', 'Points this month')}</span></div>
          </div>

          <div className="review-tabs">{tabs.map(key => <button className={tab === key ? 'active' : ''} key={key} onClick={() => setTab(key)}>{tabLabel(key)}</button>)}</div>

          {tab === '贡献概览' && (
            <div className="member-contribution-overview">
              <h3>{L('2026 年贡献轨迹', 'Contribution trail · 2026')}</h3>
              <div className="contribution-calendar">{heatmap.map(c => <i key={c.key} className={`level-${c.level}${c.future ? ' future' : ''}`} title={`${c.key} · ${c.points} ${L('分', 'pts')}`} />)}</div>
              <div className="contribution-caption"><span>{L('过去 10 周参与记录', 'Last 10 weeks')}</span><span>{L('少', 'Less')} <i className="level-1" /><i className="level-2" /><i className="level-3" /><i className="level-4" /> {L('多', 'More')}</span></div>
              <h3>{L('近期主要贡献', 'Recent contributions')}</h3>
              {recent.length ? <div className="simple-timeline">{recent.map((tx, i) => <div key={i}><i /><span>{txFmtDate(tx.date)}</span><p><strong>{tx.source}</strong>{tx.type} · {tx.points > 0 ? '+' : ''}{tx.points} {L('分', 'pts')}</p></div>)}</div> : <EmptyState title={L('暂无积分流水', 'No transactions yet')} description={L('该成员暂未产生积分记录，团队记分后会在这里显示真实贡献轨迹。', 'Contribution appears once points are recorded.')} />}
            </div>
          )}

          {tab === '参与记录' && (
            recent.length
              ? <div className="simple-timeline">{recent.map((tx, i) => <div key={i}><i /><span>{txFmtDate(tx.date)}</span><p><strong>{tx.source}</strong>{tx.type} · {tx.points > 0 ? '+' : ''}{tx.points} {L('分', 'pts')} · {tx.team || '—'}</p></div>)}</div>
              : <EmptyState title={L('暂无参与记录', 'No activity yet')} description={L('月报、任务与积分入账后会记录在这里。', 'Reports, tasks and points will appear here.')} />
          )}

          {tab === '积分明细' && (
            ledger.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>{L('来源', 'Source')}</th><th>{L('类型', 'Type')}</th><th>{L('日期', 'Date')}</th><th>{L('状态', 'Status')}</th><th>{L('积分', 'Points')}</th></tr></thead>
                  <tbody>{ledger.map(tx => <tr key={tx.id}><td><strong>{tx.source}</strong></td><td><StatusBadge>{tx.type}</StatusBadge></td><td className="muted">{tx.date}</td><td><StatusBadge>{tx.status}</StatusBadge></td><td><strong className={Number(tx.points) >= 0 ? 'positive-points' : 'negative-points'}>{Number(tx.points) > 0 ? '+' : ''}{tx.points}</strong></td></tr>)}</tbody>
                </table>
              </div>
            ) : <EmptyState title={L('暂无积分明细', 'No points records')} description={L('所有积分均有明确来源与审核记录。', 'Every point has a source and review record.')} />
          )}

          {tab === '档案信息' && (
            <div className="member-info-panel">
              <div className="member-info-head">
                <h3>{L('基础信息', 'Basic info')}</h3>
                <button className="text-button" onClick={startEdit}><Pencil size={14} />{L('编辑', 'Edit')}</button>
              </div>
              <dl className="member-info-grid">{infoRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              <p className="member-edit-hint"><Info size={15} />{isFeishuMember ? L('该成员由飞书通讯录同步，组别、职务与部门负责人以飞书为准。', 'Synced from Feishu: team, position and dept owner follow Feishu.') : L('该成员为手动创建，姓名、邮箱与团队可直接编辑。', 'Manually created: name, email and team are editable.')}</p>
            </div>
          )}

          {tab === '飞书同步' && isAdmin && (
            <div className="feishu-sync-panel">
              <div className="fx-sync-block">
                <div className="fx-sync-head">
                  <span className={`fx-sync-dot ${syncState}`} />
                  <div>
                    <strong>{L('成员飞书同步', 'Member Feishu sync')}</strong>
                    <p>{isFeishuMember ? L('从飞书通讯录拉取该成员的组别、职务、邮箱与部门负责人。', 'Pull team, position, email and dept owner from the Feishu directory.') : L('该成员没有飞书 open_id，无法执行单人同步。', 'No Feishu open_id on this member — single sync is unavailable.')}</p>
                  </div>
                </div>
                <div className="fx-sync-actions">
                  <Button icon={syncState === 'syncing' ? RefreshCw : Download} onClick={runMemberSync} disabled={!isFeishuMember || syncState === 'syncing'}>
                    {L('同步此成员', 'Sync this member')}
                  </Button>
                  <Button variant="secondary" icon={RefreshCw} onClick={runFullSync} disabled={syncState === 'syncing'}>
                    {L('同步整个通讯录（含组别与负责人）', 'Sync full directory')}
                  </Button>
                  <Button variant="secondary" icon={Users} onClick={loadOrg} disabled={orgLoading}>
                    {orgLoading ? L('读取中…', 'Loading…') : L('查看组别映射', 'View team mapping')}
                  </Button>
                </div>
                {syncResult?.ok && (
                  <div className="fx-sync-result-inline">
                    <Check size={15} />
                    <span>
                      {L('组别', 'Team')}：{syncResult.team || '—'} · {L('部门', 'Dept')}：{(syncResult.departments || []).join(' / ') || '—'} · {L('负责人', 'Owner')}：{syncResult.leader?.name || '—'}
                    </span>
                  </div>
                )}
                {syncState === 'error' && <div className="fx-sync-error"><CircleAlert size={15} /><span>{syncError}</span></div>}
                {member.email ? null : (
                  <div className="fx-sync-hint">
                    <Info size={15} />
                    <span>{L('飞书目前未返回邮箱。在飞书开放平台为应用开通 contact:user.email:readonly 后，再点「同步此成员」即可自动补全。', 'Feishu returns no email yet. Enable contact:user.email:readonly in the Feishu console, then run “Sync this member” to backfill it.')}</span>
                  </div>
                )}
              </div>

              <div className="fx-mapping-block">
                <div className="fx-mapping-head">
                  <h4>{L('组别 ↔ 飞书部门', 'Team ↔ Feishu department')}</h4>
                  <span>{org ? L(`邮箱可见 ${org.email?.withEmail ?? 0} / ${org.email?.total ?? 0} 人`, `${org.email?.withEmail ?? 0}/${org.email?.total ?? 0} emails visible`) : L('点击「查看组别映射」读取实时结构', 'Load the live structure')}</span>
                </div>
                {org ? (
                  <div className="table-wrap">
                    <table className="data-table fx-map-table">
                      <thead><tr><th>{L('飞书部门', 'Feishu dept')}</th><th>{L('部门负责人（=组长）', 'Dept owner (= lead)')}</th><th>{L('人数', 'Members')}</th><th>{L('对应组别', 'Mapped team')}</th></tr></thead>
                      <tbody>
                        {org.departments.map(dept => (
                          <tr key={dept.id} className={dept.isTop ? '' : 'fx-sub-dept'}>
                            <td>{dept.parentName ? `${dept.parentName} / ` : ''}<strong>{dept.name}</strong></td>
                            <td>{dept.leaderName || <span className="muted">—</span>}</td>
                            <td>{dept.memberCount}</td>
                            <td>{dept.isReserve ? <StatusBadge tone="gray">{L('储备（后备）', 'Reserve')}</StatusBadge> : dept.team ? <StatusBadge tone="green">{dept.team}</StatusBadge> : <StatusBadge tone="gray">{L('未映射', 'Unmapped')}</StatusBadge>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="muted">{L('尚未读取。点击上方「查看组别映射」获取当前飞书组织架构。', 'Not loaded yet.')}</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

function MemberForm({ teams = [], defaultTeam = '', onClose, onSave }) {
  const [form, setForm] = useState({ name: '', english: '', email: '', team: defaultTeam || teams[0]?.name || '', role: '成员', joined: `${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}` });
  const [error, setError] = useState('');
  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));
  const submit = () => { if (!form.name || !form.email) { setError('请填写姓名和联系邮箱'); return; } onSave(form); };
  return <Modal title="添加团队成员" subtitle="创建成员档案，并发送 Team Hub 加入邀请" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button icon={Send} onClick={submit}>添加并发送邀请</Button></>}><div className="form-grid"><Field label="成员姓名" required><input autoFocus placeholder="请输入真实姓名" value={form.name} onChange={e => update('name', e.target.value)} /></Field><Field label="英文名"><input placeholder="选填" value={form.english} onChange={e => update('english', e.target.value)} /></Field><Field label="联系邮箱" required full><input type="email" placeholder="name@example.com" value={form.email} onChange={e => update('email', e.target.value)} /></Field><Field label="主归属团队" required><select value={form.team} onChange={e => update('team', e.target.value)}>{!teams.some(t => t.name === form.team) && form.team ? <option value={form.team}>{form.team}</option> : null}{teams.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}</select></Field><Field label="担任职务"><select value={form.role} onChange={e => update('role', e.target.value)}><option>成员</option><option>组长</option><option>副组长</option></select></Field><Field label="个人简介" full><textarea rows="3" placeholder="简单介绍成员的兴趣、经验或希望参与的方向（选填）" /></Field>{error && <span className="field-error field-full">{error}</span>}<div className="invitation-note field-full"><MailIcon /><span>添加后，系统将向该邮箱发送加入邀请。成员历史贡献档案会持续保留。</span></div></div></Modal>;
}

function MailIcon() { return <Send size={17} />; }

function PointsAdjust({ members, onClose, onSave }) {
  const [form, setForm] = useState({ member: '', team: '', type: '特别贡献', source: '', points: '5', direction: '增加积分', status: '已入账', reason: '' });
  const [error, setError] = useState('');
  const submit = () => {
    const picked = resolveMember(members, form.member);
    if (!picked) { setError('请从成员名册中选择成员，手写姓名会记不到人'); return; }
    if (!form.source || !form.reason) { setError('请填写积分来源与调整原因，确保记录可追溯'); return; }
    const points = Math.abs(Number(form.points) || 0);
    if (!points) { setError('请填写大于 0 的积分数'); return; }
    onSave({ ...form, member: picked.name, team: picked.team || form.team, points: form.direction === '扣减积分' ? -points : points });
  };
  return <Modal title="手动调整积分" subtitle="所有调整将生成新流水并保留操作记录" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button icon={Check} onClick={submit}>{form.status === '待审核' ? '提交待审核' : '确认调整并入账'}</Button></>}><div className="adjust-warning"><Info size={17} /><span>历史积分流水不可直接删除。如需修正，请通过反向调整生成补充流水。</span></div><div className="form-grid"><Field label="调整成员" required full hint={form.member ? `已选择：${form.member}` : '从成员名册中选择，积分才会记到对应的人'}>
  <MemberPicker value={form.member} members={members} onChange={v => { const picked = resolveMember(members, v); setForm(prev => ({ ...prev, member: picked?.name || '', team: picked?.team || prev.team })); }} />
</Field><Field label="调整方向"><div className="radio-group"><button className={form.direction === '增加积分' ? 'selected' : ''} onClick={() => setForm(prev => ({ ...prev, direction: '增加积分' }))}><i />增加积分</button><button className={form.direction === '扣减积分' ? 'selected' : ''} onClick={() => setForm(prev => ({ ...prev, direction: '扣减积分' }))}><i />扣减积分</button></div></Field><Field label="调整积分" required><div className="number-input"><input type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={form.points} onChange={e => setForm(prev => ({ ...prev, points: e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 4) }))} /><span>分</span></div></Field><Field label="积分类型"><select value={form.type} onChange={e => setForm(prev => ({ ...prev, type: e.target.value }))}><option>特别贡献</option><option>任务贡献</option><option>组织贡献</option><option>社区贡献</option></select></Field><Field label="入账方式" hint="选择「待审核」时，需在积分管理中审核通过后才入账并通知"><div className="radio-group"><button type="button" className={form.status === '已入账' ? 'selected' : ''} onClick={() => setForm(prev => ({ ...prev, status: '已入账' }))}><i />直接入账</button><button type="button" className={form.status === '待审核' ? 'selected' : ''} onClick={() => setForm(prev => ({ ...prev, status: '待审核' }))}><i />待审核</button></div></Field><Field label="关联团队" hint="随成员自动带出"><input value={form.team} disabled placeholder="选择成员后自动填入" /></Field><Field label="积分来源" required full><input placeholder="例如：年度大会紧急视觉物料支援" value={form.source} onChange={e => setForm(prev => ({ ...prev, source: e.target.value }))} /></Field><Field label="调整原因" required full><textarea rows="3" placeholder="请说明本次调整的具体原因，供成员与审计查看…" value={form.reason} onChange={e => setForm(prev => ({ ...prev, reason: e.target.value }))} /></Field>{error && <span className="field-error field-full">{error}</span>}</div></Modal>;
}
function TeamDetail({ team, reports = [], tasks = [], members = [], onClose, navigate, isEn }) {
  const L = (zh, en) => (isEn ? en : zh);
  const teamMembers = members.filter(m => m.team === team.name);
  const teamTasks = tasks.filter(t => t.team === team.name);
  const teamReports = reports.filter(r => r.team === team.name);
  const totalHours = teamTasks.reduce((s, t) => s + (Number(t.hours) || 0), 0) + teamReports.reduce((s, r) => s + (Number(r.hours) || 0), 0);
  // 近 6 个月工作量：按真实任务工时 + 月报工时聚合，没有记录就显示空态。
  const now = new Date();
  const series = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = d.getMonth() + 1;
    const hours = teamTasks.filter(t => monthIndex(t) === key).reduce((s, t) => s + (Number(t.hours) || 0), 0)
      + teamReports.filter(r => monthIndex(r) === key).reduce((s, r) => s + (Number(r.hours) || 0), 0);
    return { month: `${key}月`, value: Math.round(hours) };
  });
  const hasSeries = series.some(item => item.value > 0);
  const completed = teamTasks.filter(t => t.status === '已完成').length;

  return (
    <Modal
      title={team.name}
      subtitle={`${teamMembers.length} ${L('位在编成员', 'active members')} · ${team.leader || L('组长待指定', 'No lead yet')}`}
      onClose={onClose}
      size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>{L('关闭', 'Close')}</Button><Button icon={FileText} onClick={() => { onClose(); navigate('reports'); }}>{L('查看团队月报', 'Team reports')}</Button></>}
    >
      <div className="team-detail-hero">
        <span className="team-large-mark" style={{ background: `${team.color}14`, color: team.color }}>{team.short}</span>
        <div>
          <h3>{team.description}</h3>
          <p>
            <Avatar name={team.leader || '?'} size="xs" />
            {L('组长', 'Lead')} · {team.leader || L('待指定', 'To be assigned')}
            <span>{L('组长来自飞书部门负责人', 'Lead comes from the Feishu dept owner')}</span>
          </p>
        </div>
      </div>

      <div className="member-detail-stats">
        <div><strong>{teamMembers.length}</strong><span>{L('在编成员', 'Active members')}</span></div>
        <div><strong>{teamTasks.length}</strong><span>{L('年度任务', 'Tasks')}</span></div>
        <div><strong>{completed}</strong><span>{L('已完成任务', 'Completed')}</span></div>
        <div><strong>{Math.round(totalHours)}h</strong><span>{L('累计工作量', 'Workload')}</span></div>
      </div>

      <div className="team-detail-chart">
        <h3>{L('近 6 个月工作量', 'Workload · last 6 months')}</h3>
        {hasSeries ? (
          <Suspense fallback={<ChartFallback />}>
            <Charts.TeamWorkloadChart data={series} color={team.color} />
          </Suspense>
        ) : (
          <EmptyState title={L('暂无工作量记录', 'No workload records yet')} description={L('成员提交月报或登记任务工时后，这里会显示真实曲线。', 'The chart appears once reports or task hours are recorded.')} />
        )}
      </div>

      <div className="team-members-preview">
        <h3>{L('团队成员', 'Team members')}</h3>
        {teamMembers.length ? (
          <div className="team-member-list">{teamMembers.slice(0, 16).map(m => (
            <div className="team-member-row" key={m.id}>
              <Avatar name={m.name} src={m.avatar} size="sm" />
              <div className="team-member-text">
                <strong title={m.name}>{m.name}</strong>
                <small>{m.role === '组长' ? L('组长', 'Lead') : (m.position || L('成员', 'Member'))}</small>
              </div>
            </div>
          ))}</div>
        ) : (
          <EmptyState title={L('暂无在编成员', 'No active members')} description={L('飞书同步或手动添加成员后显示在这里。', 'Members appear here after Feishu sync or manual creation.')} />
        )}
      </div>
    </Modal>
  );
}
