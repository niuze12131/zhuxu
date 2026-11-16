/* 筑序原型 · 演示数据（工作包 / 风险 / 文档 / 会议）
   与 docs/00-设计基调与决策.md §3 一致，供抽屉渲染使用。 */
window.ZX = {
  people: {
    zhou: { name: '周维', ini: '周', cls: 'a-1', role: '项目经理' },
    lin: { name: '林岚', ini: '林', cls: 'a-2', role: '方案设计负责人' },
    chen: { name: '陈默', ini: '陈', cls: 'a-3', role: '实施负责人' },
    su: { name: '苏昊', ini: '苏', cls: 'a-4', role: '采购与合同' },
    he: { name: '何静', ini: '何', cls: 'a-5', role: '质量与验收' },
    zhao: { name: '赵一鸣', ini: '赵', cls: 'a-6', role: '技术顾问' },
    wang: { name: '王珂', ini: '王', cls: 'a-2', role: '甲方代表' },
  },

  wps: {
    'WP-0100': {
      title: '立项与调研', type: '阶段', status: '已完成', prio: '中', owner: 'zhou',
      phase: '阶段 1 · 立项与调研', start: '2026-08-03', end: '2026-09-12', est: '—', done: 100,
      note: '3 个子项全部完成', parent: '—',
      bullets: ['完成甲方访谈 6 场、现场踏勘 3 次', '产出需求规格说明书 v1.2 并通过评审'],
    },
    'WP-0101': {
      title: '现场调研与需求访谈', type: '任务', status: '已完成', prio: '中', owner: 'zhou',
      phase: '阶段 1 · 立项与调研', start: '2026-08-03', end: '2026-08-21', est: '96 h', spent: '92 h', done: 100,
      note: '已于 08-21 完成，登记 92 h',
      bullets: ['访谈对象：管委会 5 个部门、物业 2 家', '输出访谈纪要与现状问题清单'],
    },
    'WP-0102': {
      title: '需求规格说明书', type: '任务', status: '已完成', prio: '高', owner: 'lin',
      phase: '阶段 1 · 立项与调研', start: '2026-08-22', end: '2026-09-08', est: '64 h', spent: '64 h', done: 100,
      note: '附件 3 · 评论 5',
      bullets: ['含 32 项接口清单与 12 类设备点表', '甲方 09-08 书面确认'],
    },
    'WP-0103': {
      title: '需求确认评审', type: '里程碑', status: '已完成', prio: '高', owner: 'zhou',
      phase: '阶段 1 · 立项与调研', start: '2026-09-12', end: '2026-09-12', est: '—', done: 100,
      note: '按期完成，甲方 6 人到场',
      bullets: ['评审结论：需求冻结，后续变更走变更单'],
    },
    'WP-0110': {
      title: '方案设计', type: '阶段', status: '进行中', prio: '高', owner: 'lin',
      phase: '阶段 2 · 方案设计', start: '2026-09-01', end: '2026-10-30', est: '—', done: 62,
      note: '3 个子项，1 项完成、2 项进行中',
      bullets: ['总体架构已定稿', '子系统详细设计超期 12 天，是本阶段关键风险'],
    },
    'WP-0111': {
      title: '总体架构与接口方案', type: '任务', status: '已完成', prio: '高', owner: 'lin',
      phase: '阶段 2 · 方案设计', start: '2026-09-01', end: '2026-09-25', est: '88 h', spent: '88 h', done: 100,
      note: '交付物 2 份 · 登记 88 h',
      bullets: ['平台分层：接入层 / 数据层 / 应用层', '与甲方 OA 单点登录方案已确认'],
    },
    'WP-0112': {
      title: '子系统详细设计', type: '任务', status: '进行中', prio: '高', owner: 'lin',
      phase: '阶段 2 · 方案设计', start: '2026-09-26', end: '2026-10-18', est: '120 h', spent: '86 h', done: 70,
      note: '超期 12 天 · 已登记 86 h',
      overdue: true,
      bullets: ['安防、能耗、通行三个子系统的接口清单', '能耗侧点位待甲方 11-05 前确认', '已拆分为两批交付：10-31 与 11-06'],
    },
    'WP-0113': {
      title: '方案冻结评审', type: '里程碑', status: '进行中', prio: '高', owner: 'zhou',
      phase: '阶段 2 · 方案设计', start: '2026-10-30', end: '2026-10-30', est: '—', done: 0,
      note: '今天 09:30 · 会议室 A · 进行中',
      bullets: ['议程：总体架构回顾 / 详细设计分批 / 阻塞项升级 / 冻结范围与变更流程'],
    },
    'WP-0120': {
      title: '采购与合同', type: '阶段', status: '已完成', prio: '中', owner: 'su',
      phase: '阶段 3 · 采购与合同', start: '2026-09-15', end: '2026-10-28', est: '—', done: 100,
      note: '2 个子项全部完成',
      bullets: ['3 家供应商比选，A 供应商中标', '合同编号 HT-2026-088'],
    },
    'WP-0121': {
      title: '供应商比选', type: '任务', status: '已完成', prio: '中', owner: 'su',
      phase: '阶段 3 · 采购与合同', start: '2026-09-15', end: '2026-10-09', est: '40 h', spent: '40 h', done: 100,
      note: '3 家入围 · 比选报告已归档',
      bullets: ['评分维度：资质 30 / 报价 40 / 交付能力 30'],
    },
    'WP-0122': {
      title: '合同签订与备案', type: '任务', status: '已完成', prio: '中', owner: 'su',
      phase: '阶段 3 · 采购与合同', start: '2026-10-10', end: '2026-10-28', est: '24 h', spent: '24 h', done: 100,
      note: '合同编号 HT-2026-088',
      bullets: ['付款节点：预付 30% / 到货 40% / 验收 30%'],
    },
    'WP-0130': {
      title: '实施与集成', type: '阶段', status: '进行中', prio: '高', owner: 'chen',
      phase: '阶段 4 · 实施与集成', start: '2026-10-19', end: '2026-12-05', est: '—', done: 18,
      note: '3 个子项，硬件部署受阻于 I-01',
      bullets: ['硬件已到货 60%，剩余待 A 供应商 11-06 补齐', '机房承重评估未完成，部署无法进场'],
    },
    'WP-0131': {
      title: '硬件到货与部署', type: '任务', status: '阻塞', prio: '高', owner: 'chen',
      phase: '阶段 4 · 实施与集成', start: '2026-10-19', end: '2026-11-13', est: '160 h', spent: '58 h', done: 35,
      note: '阻塞于 I-01 机房承重评估',
      bullets: ['网关与交换机已到货', '机柜安装需等待承重评估报告'],
    },
    'WP-0132': {
      title: '平台部署与数据迁移', type: '任务', status: '未开始', prio: '高', owner: 'chen',
      phase: '阶段 4 · 实施与集成', start: '2026-11-02', end: '2026-11-20', est: '180 h', spent: '0 h', done: 0,
      note: '依赖 WP-0131',
      bullets: ['历史数据约 1.2 TB，需全量校验一次', '迁移窗口安排在业务低峰期'],
    },
    'WP-0133': {
      title: '集成联调', type: '任务', status: '未开始', prio: '高', owner: 'chen',
      phase: '阶段 4 · 实施与集成', start: '2026-11-09', end: '2026-11-27', est: '140 h', done: 0,
      note: '影响一期上线',
      bullets: ['与甲方 OA、门禁、视频三个系统联调', '网络分区策略待甲方确认（I-02）'],
    },
    'WP-0140': {
      title: '试运行与验收', type: '阶段', status: '未开始', prio: '中', owner: 'he',
      phase: '阶段 5 · 试运行与验收', start: '2026-11-23', end: '2026-12-31', est: '—', done: 0,
      note: '3 个子项均未开始',
      bullets: ['试运行 19 天连续运行', '竣工验收由甲方组织'],
    },
    'WP-0141': {
      title: '用户培训', type: '任务', status: '未开始', prio: '低', owner: 'he',
      phase: '阶段 5 · 试运行与验收', start: '2026-11-23', end: '2026-11-27', est: '48 h', done: 0,
      note: '3 场 · 约 120 人次',
      bullets: ['管理员培训 1 场、业务用户 2 场'],
    },
    'WP-0142': {
      title: '试运行', type: '任务', status: '未开始', prio: '中', owner: 'he',
      phase: '阶段 5 · 试运行与验收', start: '2026-11-30', end: '2026-12-18', est: '80 h', done: 0,
      note: '19 天连续运行',
      bullets: ['记录缺陷与优化项，形成试运行报告'],
    },
    'WP-0143': {
      title: '竣工验收', type: '里程碑', status: '未开始', prio: '高', owner: 'zhou',
      phase: '阶段 5 · 试运行与验收', start: '2026-12-26', end: '2026-12-26', est: '—', done: 0,
      note: '甲方组织 · 需提交全套交付物',
      bullets: ['验收依据：合同 HT-2026-088 与需求规格说明书 v1.2'],
    },
  },

  risks: {
    'R-01': {
      title: '供应商硬件交付延迟', kind: '风险', prob: '高', impact: '高', level: '严重',
      owner: 'su', status: '监控中', raised: '2026-10-20', due: '2026-11-06',
      mitigation: '锁定备选供应商，11-06 前完成备选方案报价对比',
      desc: 'A 供应商关键网关设备交付延期 10 天，可能影响 WP-0131 硬件到货与部署。',
      linked: 'WP-0131',
    },
    'R-02': {
      title: '历史数据迁移质量不足', kind: '风险', prob: '中', impact: '高', level: '高',
      owner: 'chen', status: '监控中', raised: '2026-09-12', due: '2026-11-18',
      mitigation: '增加一次全量校验，抽样比对不少于 5,000 条记录',
      desc: '甲方历史数据存在重复与字段缺失，迁移后可能出现对账差异。',
      linked: 'WP-0132',
    },
    'R-03': {
      title: '现场施工与园区业务冲突', kind: '风险', prob: '中', impact: '中', level: '中',
      owner: 'chen', status: '已缓解', raised: '2026-09-25', due: '2026-12-05',
      mitigation: '夜间施工窗口已与物业确认，每周三、周五 22:00 后进场',
      desc: '机柜安装与布线需要进入在运营区域，白天施工影响园区办公。',
      linked: 'WP-0131',
    },
    'R-04': {
      title: '甲方审批流程较长', kind: '风险', prob: '高', impact: '中', level: '高',
      owner: 'zhou', status: '监控中', raised: '2026-10-10', due: '2026-11-10',
      mitigation: '审批材料提前 3 个工作日提交，关键节点由甲方项目经理预审',
      desc: '方案变更与验收材料需经甲方三级审批，平均耗时 5–7 个工作日。',
      linked: 'WP-0113',
    },
    'I-01': {
      title: '机房承重评估报告未齐', kind: '问题', prob: '—', impact: '严重', level: '严重',
      owner: 'chen', status: '处理中', raised: '2026-10-18', due: '2026-10-31',
      mitigation: '10-31 前取得甲方盖章回传件，否则硬件部署顺延并计入工期索赔',
      desc: '第三方检测机构报告尚未出具，导致机柜安装无法进场，直接阻塞 WP-0131。',
      linked: 'WP-0131',
    },
    'I-02': {
      title: '网络分区策略待甲方确认', kind: '问题', prob: '—', impact: '中', level: '中',
      owner: 'zhou', status: '待确认', raised: '2026-10-28', due: '2026-11-05',
      mitigation: '11-05 前与甲方信息中心确认分区与 ACL 策略，避免影响联调启动',
      desc: '甲方信息中心尚未给出正式分区策略，集成联调（WP-0133）存在启动风险。',
      linked: 'WP-0133',
    },
  },

  docs: {
    'DOC-1': {
      name: '需求规格说明书', file: '需求规格说明书_v1.2.pdf', kind: 'PDF', size: '1.8 MB',
      version: 'v1.2', owner: 'lin', date: '2026-10-28', cat: '需求与调研', linked: 'WP-0102',
      history: [['v1.2', '2026-10-28', '替换第 4 章接口清单'], ['v1.1', '2026-09-08', '甲方评审后修订'], ['v1.0', '2026-08-30', '初稿']],
    },
    'DOC-2': {
      name: '总体架构方案', file: '总体架构方案_v0.9.docx', kind: 'DOCX', size: '2.4 MB',
      version: 'v0.9', owner: 'lin', date: '2026-10-27', cat: '方案设计', linked: 'WP-0111',
      history: [['v0.9', '2026-10-27', '补充单点登录对接说明'], ['v0.8', '2026-09-25', '架构初稿']],
    },
    'DOC-3': {
      name: '供应商比选报告', file: '供应商比选报告.xlsx', kind: 'XLSX', size: '640 KB',
      version: '—', owner: 'su', date: '2026-10-09', cat: '采购与合同', linked: 'WP-0121',
      history: [],
    },
    'DOC-4': {
      name: '项目周报 2026-W43', file: '项目周报_2026-W43.pdf', kind: 'PDF', size: '320 KB',
      version: '—', owner: 'zhou', date: '2026-10-26', cat: '周报与汇报', linked: '—',
      history: [],
    },
    'DOC-5': {
      name: '验收测试计划', file: '验收测试计划_v0.3.docx', kind: 'DOCX', size: '180 KB',
      version: 'v0.3', owner: 'he', date: '2026-10-22', cat: '验收', linked: 'WP-0142',
      history: [['v0.3', '2026-10-22', '补充承重与点位确认条件'], ['v0.2', '2026-10-08', '初稿']],
    },
    'DOC-6': {
      name: '机房平面图', file: '机房平面图.dwg', kind: 'DWG', size: '4.1 MB',
      version: '—', owner: 'chen', date: '2026-10-20', cat: '方案设计', linked: 'WP-0131',
      history: [],
    },
  },

  meetings: {
    'M-1': {
      title: '方案冻结评审会', time: '2026-10-30 09:30', duration: '90 分钟', place: '会议室 A',
      host: 'zhou', status: '进行中', people: ['zhou', 'lin', 'chen', 'su', 'he', 'zhao', 'wang'],
      agenda: ['总体架构与接口方案回顾 · 25 分钟', '子系统详细设计进度与分批交付 · 30 分钟', '硬件到货阻塞项 I-01 承重评估 · 20 分钟', '冻结范围与后续变更流程 · 15 分钟'],
      minutes: '林岚汇报总体架构与 32 项接口清单，已确认 28 项；剩余 4 项集中在能耗侧点位，需甲方在 11-05 前确认。',
      decisions: ['子系统详细设计顺延至 10-31，并拆分为两批交付', '能耗侧点位由甲方在 11-05 前确认', '硬件到货启用备选供应商方案', '审批材料提前 3 个工作日提交', '联调启动条件写入验收测试计划'],
      files: 2,
    },
    'M-2': {
      title: '项目周例会', time: '2026-10-28 14:00', duration: '60 分钟', place: '会议室 B',
      host: 'zhou', status: '已归档', people: ['zhou', 'lin', 'chen', 'su', 'he'],
      agenda: ['上周决议跟进 · 15 分钟', '进度与风险 · 25 分钟', '本周排期 · 20 分钟'],
      minutes: '上周 5 条决议全部闭环；本期新增计划偏差 1 项（WP-0112 超期），已列入风险登记册。',
      decisions: ['WP-0112 顺延至 10-31', '启动备选供应商询价', '下周例会提前到周二 14:00', '周报模板改为三页版', '现场巡检改为每周两次'],
      files: 3,
    },
    'M-3': {
      title: '甲方月度汇报', time: '2026-10-23 10:00', duration: '45 分钟', place: '甲方 3 号会议室',
      host: 'wang', status: '已归档', people: ['wang', 'zhou', 'lin', 'he'],
      agenda: ['本月进度汇报 · 20 分钟', '风险与需甲方支持事项 · 15 分钟', '下月计划 · 10 分钟'],
      minutes: '甲方认可整体进度；对承重评估报告的延误表达了关注，要求 11-03 前给出书面说明。',
      decisions: ['甲方协调第三方检测机构加速出报告', '11-03 前提交延误说明', '月度汇报固定为每月最后一个周五'],
      files: 2,
    },
  },

  projects: {
    'PRJ-2026-011': {
      name: '滨江智慧园区综合管理平台建设', client: '滨江市高新区管委会', owner: 'zhou',
      status: '进行中', health: '有风险', progress: 42, start: '2026-08-03', end: '2026-12-31',
      overdue: 1, risks: 6, hours: '612 / 1,040 h', warranty: '未进入质保', warrantyEnd: '—',
      note: '1 项逾期（WP-0112）、2 条严重风险，方案冻结评审今天进行。',
      linked: 'warranty:PRJ-2026-011',
    },
    'PRJ-2026-004': {
      name: '办公园区网络改造', client: '滨江科创集团', owner: 'su',
      status: '进行中', health: '正常', progress: 68, start: '2026-07-06', end: '2026-11-20',
      overdue: 0, risks: 2, hours: '430 / 620 h', warranty: '未进入质保', warrantyEnd: '—',
      note: '进入收尾阶段，剩余 21 天；核心交换机割接已完成。',
    },
    'PRJ-2026-002': {
      name: '园区安防运维外包（年度）', client: '滨江市高新区管委会', owner: 'zhao',
      status: '进行中', health: '正常', progress: 55, start: '2026-07-01', end: '2027-06-30',
      overdue: 0, risks: 1, hours: '310 / 600 h', warranty: '服务期至 2027-06-30', warrantyEnd: '2027-06-30',
      note: '按年度服务合同执行，季度巡检 3/4 已完成。',
      linked: 'warranty:PRJ-2026-002',
    },
    'PRJ-2026-018': {
      name: '园区能耗监测试点', client: '滨江市高新区管委会', owner: 'he',
      status: '规划中', health: '—', progress: 0, start: '2026-12-01', end: '2027-03-31',
      overdue: 0, risks: 1, hours: '0 / 240 h', warranty: '—', warrantyEnd: '—',
      note: '已完成需求初稿，等待立项审批；预计 12-01 启动。',
    },
    'PRJ-2025-032': {
      name: '数据中心机房扩容', client: '滨江科创集团', owner: 'chen',
      status: '已交付', health: '正常', progress: 100, start: '2025-10-08', end: '2026-03-18',
      overdue: 0, risks: 1, hours: '860 / 860 h', warranty: '质保至 2026-11-30', warrantyEnd: '2026-11-30',
      note: '已交付并验收，质保剩余 31 天，建议本月启动续保沟通。',
      linked: 'warranty:PRJ-2025-032',
    },
    'PRJ-2025-021': {
      name: '视频监控联网平台', client: '滨江市公安局滨江分局', owner: 'chen',
      status: '已交付', health: '正常', progress: 100, start: '2025-04-14', end: '2026-01-12',
      overdue: 0, risks: 0, hours: '1,240 / 1,240 h', warranty: '质保至 2027-01-11', warrantyEnd: '2027-01-11',
      note: '已交付，质保剩余 73 天；本季度工单 2 条均已闭环。',
      linked: 'warranty:PRJ-2025-021',
    },
    'PRJ-2025-014': {
      name: '老园区门禁系统升级', client: '滨江科创集团', owner: 'lin',
      status: '已交付', health: '正常', progress: 100, start: '2025-05-12', end: '2025-09-30',
      overdue: 0, risks: 0, hours: '520 / 520 h', warranty: '质保至 2027-09-29', warrantyEnd: '2027-09-29',
      note: '已交付，质保剩余 334 天。',
      linked: 'warranty:PRJ-2025-014',
    },
    'PRJ-2024-009': {
      name: '智慧停车一期', client: '滨江城市运营公司', owner: 'su',
      status: '已交付', health: '正常', progress: 100, start: '2024-12-02', end: '2025-06-20',
      overdue: 0, risks: 0, hours: '980 / 980 h', warranty: '已于 2025-12-31 过保', warrantyEnd: '2025-12-31',
      note: '已过保 303 天，维保按次收费；建议评估续保或转年度运维。',
      linked: 'warranty:PRJ-2024-009',
    },
  },

  warranty: {
    'PRJ-2025-032': {
      project: '数据中心机房扩容', client: '滨江科创集团', contract: 'HT-2025-214',
      start: '2026-03-18', end: '2026-11-30', days: 31, status: '临期', owner: 'chen',
      sla: '一级 2 h 响应 / 24 h 恢复', tickets: 3, last: '10-29 精密空调高温告警',
      scope: ['精密空调与配电柜整机质保', '季度巡检 2 次（已完成 2 次）', '不含耗材与人为损坏'],
    },
    'PRJ-2025-021': {
      project: '视频监控联网平台', client: '滨江市公安局滨江分局', contract: 'HT-2025-166',
      start: '2026-01-12', end: '2027-01-11', days: 73, status: '临期', owner: 'chen',
      sla: '一级 2 h 响应 / 24 h 恢复', tickets: 5, last: '10-28 3 号门摄像头离线',
      scope: ['平台软件与 128 路摄像机接入', '版本升级含在质保内', '重大故障 24 h 到场'],
    },
    'PRJ-2025-014': {
      project: '老园区门禁系统升级', client: '滨江科创集团', contract: 'HT-2025-098',
      start: '2025-09-30', end: '2027-09-29', days: 334, status: '在保', owner: 'lin',
      sla: '二级 8 h 响应 / 72 h 恢复', tickets: 2, last: '10-24 门禁卡批量失效',
      scope: ['门禁控制器与读卡器质保', '软件故障免费修复', '远程优先、现场次日'],
    },
    'PRJ-2026-002': {
      project: '园区安防运维外包（年度）', client: '滨江市高新区管委会', contract: 'HT-2026-031',
      start: '2026-07-01', end: '2027-06-30', days: 243, status: '在保', owner: 'zhao',
      sla: '一级 2 h 响应 / 24 h 恢复', tickets: 1, last: '10-18 季度巡检完成',
      scope: ['按年度服务合同：驻场 1 人 + 季度巡检', '不含备件采购', '工单按月结算'],
    },
    'PRJ-2024-009': {
      project: '智慧停车一期', client: '滨江城市运营公司', contract: 'HT-2024-076',
      start: '2025-06-20', end: '2025-12-31', days: -303, status: '已过保', owner: 'su',
      sla: '按次收费（过保）', tickets: 1, last: '10-26 出口道闸无法抬杆',
      scope: ['质保期已结束，后续服务按次计费', '出保后单次 1,200 元起（含 4 h 现场）', '建议转年度运维或续保'],
    },
    'PRJ-2026-011': {
      project: '滨江智慧园区综合管理平台建设', client: '滨江市高新区管委会', contract: 'HT-2026-088',
      start: '—', end: '2027-12-31', days: null, status: '未进入', owner: 'zhou',
      sla: '一级 2 h 响应 / 24 h 恢复', tickets: 0, last: '—',
      scope: ['交付验收后起算 12 个月', '预计 2026-12-31 交付，质保至 2027-12-31', '质保内免费修复缺陷'],
    },
  },

  tickets: [
    { id: 'T-041', time: '10-29 14:20', project: '数据中心机房扩容', code: 'PRJ-2025-032', issue: '精密空调高温告警', resp: '8 分钟', handler: 'chen', level: '一级', status: '处理中' },
    { id: 'T-040', time: '10-28 09:10', project: '视频监控联网平台', code: 'PRJ-2025-021', issue: '3 号门摄像头离线', resp: '12 分钟', handler: 'chen', level: '一级', status: '已闭环' },
    { id: 'T-039', time: '10-26 18:40', project: '智慧停车一期', code: 'PRJ-2024-009', issue: '出口道闸无法抬杆（已过保，按次）', resp: '35 分钟', handler: 'su', level: '二级', status: '已闭环' },
    { id: 'T-038', time: '10-24 10:05', project: '老园区门禁系统升级', code: 'PRJ-2025-014', issue: '门禁卡批量失效', resp: '6 分钟', handler: 'lin', level: '二级', status: '已闭环' },
  ],

  deliverables: {
    'D-01': { title: '需求规格说明书 v1.2', kind: '文档', wp: 'WP-0102', owner: 'lin', due: '2026-09-08', status: '已验收', acceptedBy: '王珂', acceptedAt: '2026-09-12', result: '通过', phase: '阶段 1 · 立项与调研', note: '含 32 项接口清单与 12 类设备点表，甲方 09-12 书面确认。' },
    'D-02': { title: '需求确认评审纪要', kind: '文档', wp: 'WP-0103', owner: 'zhou', due: '2026-09-12', status: '已验收', acceptedBy: '王珂', acceptedAt: '2026-09-12', result: '通过', phase: '阶段 1 · 立项与调研', note: '评审结论：需求冻结，后续变更走变更单。' },
    'D-03': { title: '总体架构方案 v0.9', kind: '文档', wp: 'WP-0111', owner: 'lin', due: '2026-09-25', status: '已验收', acceptedBy: '王珂', acceptedAt: '2026-09-28', result: '通过', phase: '阶段 2 · 方案设计', note: '含平台分层与单点登录对接说明。' },
    'D-04': { title: '子系统详细设计（第一批）', kind: '文档', wp: 'WP-0112', owner: 'lin', due: '2026-10-31', status: '待验收', acceptedBy: '王珂', acceptedAt: '—', result: '待确认', phase: '阶段 2 · 方案设计', note: '弱电与网络部分已提交，甲方需在 11-03 前确认。' },
    'D-05': { title: '子系统详细设计（第二批）', kind: '文档', wp: 'WP-0112', owner: 'lin', due: '2026-11-06', status: '待提交', acceptedBy: '—', acceptedAt: '—', result: '—', phase: '阶段 2 · 方案设计', note: '能耗与通行部分，待甲方 11-05 前确认点位清单。' },
    'D-06': { title: '供应商比选报告', kind: '文档', wp: 'WP-0121', owner: 'su', due: '2026-10-09', status: '已验收', acceptedBy: '周维', acceptedAt: '2026-10-09', result: '通过', phase: '阶段 3 · 采购与合同', note: '3 家供应商评分与比选结论，已归档。' },
    'D-07': { title: '硬件到货清单与验收单', kind: '硬件', wp: 'WP-0131', owner: 'chen', due: '2026-11-13', status: '待提交', acceptedBy: '—', acceptedAt: '—', result: '—', phase: '阶段 4 · 实施与集成', note: '含网关、交换机、机柜的到货清单与开箱验收记录。' },
    'D-08': { title: '平台部署与数据迁移报告', kind: '文档', wp: 'WP-0132', owner: 'chen', due: '2026-11-20', status: '待提交', acceptedBy: '—', acceptedAt: '—', result: '—', phase: '阶段 4 · 实施与集成', note: '含迁移前后数据校验与差异说明。' },
    'D-09': { title: '试运行报告', kind: '文档', wp: 'WP-0142', owner: 'he', due: '2026-12-18', status: '待提交', acceptedBy: '—', acceptedAt: '—', result: '—', phase: '阶段 5 · 试运行与验收', note: '19 天连续运行记录、缺陷闭环情况与优化建议。' },
    'D-10': { title: '竣工验收单（含 12 个月质保承诺）', kind: '验收', wp: 'WP-0143', owner: 'zhou', due: '2026-12-26', status: '待提交', acceptedBy: '—', acceptedAt: '—', result: '—', phase: '阶段 5 · 试运行与验收', note: '签署即质保起算：预计 2026-12-26 至 2027-12-25。' },
  },

  forum: {
    categories: [
      { code: 'notice', name: '项目公告', count: 1, hint: '仅项目经理可发' },
      { code: 'issue', name: '问题讨论', count: 5, hint: '技术、交付、协调问题' },
      { code: 'share', name: '经验分享', count: 2, hint: '方法与踩坑记录' },
    ],
    threads: [
      {
        id: 'F-01', cat: 'notice', title: '第 44 周项目例会安排与议程', author: 'zhou', time: '10-27 09:00',
        replies: 12, views: 156, pinned: true, digest: false, last: '昨天 17:20',
        body: [
          '本周例会定在 10-28（周三）14:00，会议室 B，预计 60 分钟。',
          '议程：① 上周 5 条决议跟进；② 方案设计进度与第二批拆分；③ 硬件到货阻塞项（I-01）；④ 本周排期与风险。',
          '请各负责人提前把本周进展与阻塞项更新到工作包，例会不再逐条过进度，只看偏差与阻塞。',
        ],
        replyList: [
          { who: 'lin', time: '10-27 09:20', text: '收到，方案设计进度周五前更新。' },
          { who: 'chen', time: '10-27 10:05', text: '硬件阻塞项我会准备一页材料，说明进场条件。' },
        ],
      },
      {
        id: 'F-02', cat: 'issue', title: '机房承重评估最新进展（10-31 回传）', author: 'chen', time: '今天 09:40',
        replies: 8, views: 96, pinned: false, digest: false, last: '今天 11:40',
        body: [
          '上午接到甲方基建处电话，第三方检测机构已出具初稿，正式盖章件预计今天下午回传。',
          '初稿结论：B 区机柜区地面荷载 6.2 kN/m²，低于设计要求的 8.0 kN/m²；A 区满足要求。',
          '如果按现状进场，B 区需要加装承重钢架，工期预计顺延 3 天。等盖章件到位后我同步最终方案，请林岚这边先按「B 区加钢架」预留设计调整。',
        ],
        attachments: ['承重评估初稿-扫描件.pdf', '机房平面图.dwg'],
        replyList: [
          { who: 'zhou', time: '今天 10:05', text: '收到，今天例会同步这条。B 区如果加钢架，费用按变更处理还是供应商承担？@苏昊 合同里怎么约定的。' },
          { who: 'su', time: '今天 10:22', text: '合同附件三写明「因现场条件导致的加固由甲方承担」，但需要甲方现场确认单，我下午把确认单模板发出来。', quote: '周维：B 区如果加钢架，费用按变更处理还是供应商承担？' },
          { who: 'lin', time: '今天 11:10', text: '设计这边先按加钢架预留，第二批设计 11-06 交付时会带上 B 区结构加固示意，不影响主体交付。' },
          { who: 'chen', time: '今天 11:40', text: '甲方刚回电，盖章件 15:00 前送到项目部，我拿到后扫描上传，今天就能闭环。' },
        ],
      },
      {
        id: 'F-03', cat: 'issue', title: '能耗侧点位清单确认（甲方 11-05 前）', author: 'lin', time: '昨天 14:30',
        replies: 6, views: 74, pinned: false, digest: false, last: '昨天 15:10',
        body: [
          '能耗侧还剩 4 组点位未确认，涉及 3 号楼与地下车库的 14 个电表、6 个水表。',
          '已按甲方提供的图纸整理成清单（见附件），请甲方信息中心在 11-05 前确认，否则第二批详细设计要顺延。',
        ],
        attachments: ['能耗点位清单-v2.xlsx'],
        replyList: [
          { who: 'zhou', time: '昨天 15:10', text: '已同步甲方，王珂说本周内组织信息中心过一遍。' },
        ],
      },
      {
        id: 'F-04', cat: 'issue', title: '备选供应商比选资料（A/B 两家）', author: 'su', time: '10-29 16:20',
        replies: 4, views: 58, pinned: false, digest: false, last: '10-29 18:05',
        body: [
          'A 供应商主网关交付要延到 11-06，B 供应商能保证 11-02 到货但报价高 8%。',
          '两家都满足技术指标，B 家少 2 个千兆口，可通过扩展板补。资料见附件，建议本周例会定。',
        ],
        replyList: [
          { who: 'zhou', time: '10-29 18:05', text: '先把 B 家的到货承诺函要到，例会上一并定。' },
        ],
      },
      {
        id: 'F-05', cat: 'issue', title: '详细设计第二批拆分建议', author: 'lin', time: '10-28 10:15',
        replies: 3, views: 41, pinned: false, digest: false, last: '10-28 17:30',
        body: [
          '建议第二批按「能耗 + 通行」拆成两个交付包，能耗依赖甲方点位确认，通行可以立即启动。',
          '这样即使点位确认延后，通行部分也能按期交付，风险可控。',
        ],
        replyList: [
          { who: 'zhou', time: '10-28 17:30', text: '同意，按两个交付包排，11-06 先交通行。' },
        ],
      },
      {
        id: 'F-06', cat: 'share', title: '园区类项目验收资料准备清单', author: 'he', time: '10-27 09:30',
        replies: 9, views: 210, pinned: false, digest: true, last: '10-27 16:40',
        body: [
          '整理了我们在三个园区项目上被退回过资料的原因，做成检查清单：① 隐蔽工程影像是否按点位编号归档；② 设备序列号与到货清单是否逐台对应；③ 试运行记录是否覆盖 19 天且含异常处置；④ 培训签到与考核记录是否齐全。',
          '最容易漏的是第 ②项，验收时逐台核对会卡很久，建议到货当天就建档。',
        ],
        replyList: [
          { who: 'chen', time: '10-27 11:00', text: '序列号建档这条我认领，硬件到货当天做。' },
          { who: 'lin', time: '10-27 16:40', text: '补一条：设计变更单要和竣工图一起归档。' },
        ],
      },
      {
        id: 'F-07', cat: 'share', title: '门禁系统常见问题处理手册', author: 'lin', time: '10-25 15:00',
        replies: 5, views: 132, pinned: false, digest: false, last: '10-25 17:10',
        body: [
          '汇总了老园区门禁项目遇到的 6 类问题：卡批量失效、控制器离线、读卡距离变短、时段策略不生效、消防联动误动作、跨网段不通。',
          '每类都写了排查顺序和临时处置办法，新同事可以直接照着做。',
        ],
        replyList: [
          { who: 'he', time: '10-25 17:10', text: '建议把这套整理成维保工单的标准处置模板。' },
        ],
      },
      {
        id: 'F-08', cat: 'issue', title: '数据迁移踩坑记录（第一批校验）', author: 'chen', time: '10-24 11:20',
        replies: 2, views: 19, pinned: false, digest: false, last: '10-24 14:00',
        body: [
          '第一批抽样 5,000 条，发现 37 条设备编码为空、12 条时间戳为未来时间。',
          '建议正式迁移前先跑一次清洗脚本，清洗规则我整理在附件里。',
        ],
        replyList: [
          { who: 'zhou', time: '10-24 14:00', text: '清洗脚本纳入迁移方案，作为验收项之一。' },
        ],
      },
    ],
  },

  vulns: [
    {
      id: 'VUL-01', title: '登录接口 SQL 注入', source: '渗透测试', asset: '门户系统 · /api/auth/login',
      type: '注入', level: '严重', status: '整改中', owner: 'chen', found: '2026-10-12', due: '2026-10-26',
      remain: '逾期 4 天', overdue: true, cvss: '9.1',
      desc: '用户名参数拼接进 SQL，可使用 or 1=1 绕过登录并读取用户表。',
      plan: '改用参数化查询；补充 WAF 规则；对登录接口增加失败次数限制。',
      fixLog: [
        { who: 'chen', time: '10-12 16:20', text: '确认复现，提交修复分支 fix/auth-sqli' },
        { who: 'lin', time: '10-18 10:05', text: '代码评审通过，等待部署到测试环境' },
        { who: 'chen', time: '10-25 09:40', text: '测试环境已部署，待安全复测' },
      ],
      retest: '未开始',
    },
    {
      id: 'VUL-02', title: '设备接口未授权访问', source: '等保测评', asset: '物联网平台 · /api/device/list',
      type: '越权', level: '严重', status: '待复测', owner: 'su', found: '2026-10-08', due: '2026-10-22',
      remain: '已提交复测', overdue: false, cvss: '8.6',
      desc: '接口未校验 token 即可返回全量设备列表与在线状态。',
      plan: '补网关鉴权中间件；对设备查询接口加租户隔离；补充接口级权限用例。',
      fixLog: [
        { who: 'su', time: '10-08 14:10', text: '接收等保测评报告，确认问题项' },
        { who: 'su', time: '10-16 11:30', text: '鉴权中间件上线测试环境' },
        { who: 'chen', time: '10-21 17:00', text: '已提交复测申请，等待测评机构复核' },
      ],
      retest: '等待测评机构安排',
    },
    {
      id: 'VUL-03', title: '运维账号弱口令', source: '日常巡检', asset: '服务器 · 10.20.3.11',
      type: '弱口令', level: '高', status: '整改中', owner: 'chen', found: '2026-10-15', due: '2026-11-05',
      remain: '剩 5 天', overdue: false, cvss: '7.5',
      desc: '两台跳板机 root 使用 8 位纯数字口令，且未开启登录失败锁定。',
      plan: '强制 14 位复杂口令 + 90 天更换；开启失败 5 次锁定；接入堡垒机审计。',
      fixLog: [
        { who: 'chen', time: '10-15 09:20', text: '已修改口令并登记到密码管理系统' },
        { who: 'chen', time: '10-28 15:10', text: '堡垒机接入排期到 11-03' },
      ],
      retest: '待整改完成',
    },
    {
      id: 'VUL-04', title: 'Log4j 组件版本漏洞', source: '代码审计', asset: '数据服务 · log4j-core',
      type: '组件漏洞', level: '高', status: '已关闭', owner: 'lin', found: '2026-09-28', due: '2026-10-12',
      remain: '已闭环', overdue: false, cvss: '7.2',
      desc: '依赖 log4j-core 2.14.1，存在 JNDI 注入风险。',
      plan: '升级至 2.17.2；全量扫描其他服务依赖树。',
      fixLog: [
        { who: 'lin', time: '09-28 11:05', text: '扫描出 3 个服务受影响' },
        { who: 'lin', time: '10-09 16:40', text: '三个服务全部升级并回归' },
        { who: 'chen', time: '10-11 10:15', text: '复测通过，漏洞关闭' },
      ],
      retest: '通过（10-11）',
    },
    {
      id: 'VUL-05', title: '工单详情越权查看', source: '渗透测试', asset: '工单系统 · /api/ticket/{id}',
      type: '越权', level: '高', status: '待确认', owner: 'he', found: '2026-10-20', due: '2026-11-10',
      remain: '剩 10 天', overdue: false, cvss: '6.8',
      desc: '修改工单 id 可读取他人提交的工单与联系方式。',
      plan: '按提交人/处理人做数据级权限过滤；补充越权测试用例。',
      fixLog: [
        { who: 'he', time: '10-20 15:30', text: '收到渗透测试报告，待开发确认影响范围' },
      ],
      retest: '未开始',
    },
    {
      id: 'VUL-06', title: '视频网关 HTTP 明文传输', source: '等保测评', asset: '视频网关 · 8080',
      type: '传输安全', level: '中', status: '整改中', owner: 'lin', found: '2026-10-11', due: '2026-11-08',
      remain: '剩 8 天', overdue: false, cvss: '5.3',
      desc: '网关管理页面使用 HTTP，口令与视频流地址明文传输。',
      plan: '启用 HTTPS 并配置证书；强制跳转 443；同步更新对接方配置。',
      fixLog: [
        { who: 'lin', time: '10-11 10:00', text: '确认证书申请流程，等待甲方提供域名' },
        { who: 'lin', time: '10-29 14:20', text: '证书已签发，测试环境切换完成' },
      ],
      retest: '待整改完成',
    },
    {
      id: 'VUL-07', title: '日志留存不足 6 个月', source: '等保测评', asset: '平台整体 · 审计日志',
      type: '合规', level: '中', status: '待确认', owner: 'zhou', found: '2026-10-11', due: '2026-11-20',
      remain: '剩 25 天', overdue: false, cvss: '—',
      desc: '当前日志保留 30 天，不满足等保三级「不少于 6 个月」要求。',
      plan: '日志接入集中存储并设置 180 天保留策略；补充日志完整性校验。',
      fixLog: [
        { who: 'zhou', time: '10-11 09:30', text: '列入等保整改清单，评估存储容量' },
      ],
      retest: '未开始',
    },
    {
      id: 'VUL-08', title: '错误页泄露堆栈信息', source: '日常巡检', asset: '门户系统 · 500 页面',
      type: '信息泄露', level: '低', status: '已关闭', owner: 'su', found: '2026-09-30', due: '2026-10-15',
      remain: '已闭环', overdue: false, cvss: '3.1',
      desc: '生产环境异常时返回完整堆栈与框架版本。',
      plan: '关闭生产环境详细错误；统一错误页；接入异常监控。',
      fixLog: [
        { who: 'su', time: '09-30 17:45', text: '生产环境已关闭 Debug 模式' },
        { who: 'su', time: '10-14 11:20', text: '复测通过，关闭' },
      ],
      retest: '通过（10-14）',
    },
  ],

  reqbugs: [
    { id: 'REQ-01', type: '需求', title: '大屏驾驶舱增加能耗同比分析', module: '能耗监测', source: '甲方', prio: '高', status: '已确认', owner: 'zhou', version: 'V1.2', date: '2026-11-15', desc: '甲方希望在大屏上直接看到本月与去年同期的能耗对比，支持按楼栋下钻。', log: [{ who: 'zhou', time: '10-22 14:10', text: '甲方信息中心提出，列入 V1.2 范围' }, { who: 'lin', time: '10-25 10:30', text: '完成方案评估，工作量约 3 人日' }] },
    { id: 'REQ-02', type: '需求', title: '门禁记录支持按楼栋导出', module: '通行管理', source: '甲方', prio: '中', status: '开发中', owner: 'chen', version: 'V1.2', date: '2026-11-20', desc: '当前只能按时间导出全量记录，甲方需要按楼栋筛选后导出。', log: [{ who: 'chen', time: '10-18 09:20', text: '已排入 V1.2 开发计划' }] },
    { id: 'REQ-03', type: '需求', title: '移动端支持工单拍照上传', module: '工单系统', source: '内部', prio: '中', status: '待评估', owner: 'lin', version: '—', date: '待定', desc: '现场处理工单时需要拍照留证，目前在手机上无法上传。', log: [{ who: 'lin', time: '10-26 16:40', text: '记录为候选需求，待排期评估' }] },
    { id: 'REQ-04', type: '需求', title: '访客预约增加审批流', module: '通行管理', source: '甲方', prio: '高', status: '待评估', owner: 'zhou', version: '—', date: '待定', desc: '访客预约需要经过被访人确认，甲方希望支持两级审批。', log: [{ who: 'zhou', time: '10-28 11:05', text: '需确认审批层级与时效，待与甲方对齐' }] },
    { id: 'REQ-05', type: '需求', title: '能耗报表支持自定义时间范围', module: '能耗监测', source: '验收', prio: '低', status: '已确认', owner: 'he', version: 'V1.3', date: '2026-11-04', desc: '验收时甲方提出，报表固定周期不够用，希望自选起止日期。', log: [{ who: 'he', time: '10-20 15:00', text: '验收意见转需求，排入 V1.3' }] },
    { id: 'REQ-06', type: '需求', title: '视频巡检增加截图留存', module: '安防监控', source: '甲方', prio: '中', status: '已上线', owner: 'lin', version: 'V1.1', date: '2026-09-30', desc: '巡检发现问题时自动截图并归档到工单附件。', log: [{ who: 'lin', time: '09-30 17:20', text: 'V1.1 已上线，甲方确认可用' }] },
    { id: 'REQ-07', type: '需求', title: '短信通知模板可配置', module: '平台能力', source: '内部', prio: '低', status: '已拒绝', owner: 'zhou', version: '—', date: '—', desc: '希望运营可在后台编辑短信模板。', log: [{ who: 'zhou', time: '10-15 09:30', text: '本期不做：短信通道由运营商模板审核，配置化收益低' }] },
    { id: 'REQ-08', type: '需求', title: '支持第三方系统单点登录', module: '平台能力', source: '甲方', prio: '高', status: '开发中', owner: 'su', version: 'V1.3', date: '2026-12-20', desc: '甲方已有统一身份平台，希望实现 SSO 免密登录。', log: [{ who: 'su', time: '10-24 13:40', text: '完成对接方案，等待甲方开放测试环境' }] },

    { id: 'REQ-09', type: '需求', title: '大屏首页增加项目 Logo 与标语', module: '能耗监测', source: '验收', prio: '中', status: '已确认', owner: 'zhou', version: 'V1.2', date: '2026-10-29', desc: '验收遗留项：甲方要求大屏首页顶部展示项目 Logo 与验收标语，语气与字号需符合甲方 VI。', log: [{ who: 'zhou', time: '10-27 10:15', text: '验收遗留项转为需求，排入 V1.2' }, { who: 'lin', time: '10-28 16:40', text: '已拿到甲方 VI 素材，开发中' }] },

    { id: 'BUG-01', type: '缺陷', title: '能耗看板加载超过 8 秒（4K 大屏）', module: '能耗监测', source: '测试', level: '严重', status: '修复中', owner: 'lin', version: 'V1.2', date: '2026-10-31', desc: '4K 分辨率下首屏渲染超过 8 秒，图表数据一次性拉取过大。', log: [{ who: 'lin', time: '10-24 10:20', text: '定位为图表数据未分页，改为按需加载' }] },
    { id: 'BUG-02', type: '缺陷', title: '门禁记录导出缺少楼栋列', module: '通行管理', source: '验收', level: '一般', status: '待验证', owner: 'chen', version: 'V1.2', date: '2026-11-02', desc: '验收现场导出记录，Excel 中缺少楼栋字段，无法统计。', log: [{ who: 'chen', time: '10-29 16:10', text: '已补列，等待验收方复验' }] },
    { id: 'BUG-03', type: '缺陷', title: '工单审批后列表状态未刷新', module: '工单系统', source: '现场', level: '严重', status: '修复中', owner: 'he', version: 'V1.2', date: '2026-10-30', desc: '审批通过后返回列表仍显示「待审批」，需手动刷新。', log: [{ who: 'he', time: '10-27 09:30', text: '复现成功，为缓存未失效' }] },
    { id: 'BUG-04', type: '缺陷', title: '视频回放偶发黑屏 2 秒', module: '安防监控', source: '现场', level: '一般', status: '待确认', owner: 'lin', version: '—', date: '2026-11-05', desc: '回放切换码流时偶发黑屏，影响取证。', log: [{ who: 'lin', time: '10-26 14:00', text: '需现场复现，已联系甲方配合' }] },
    { id: 'BUG-05', type: '缺陷', title: '登录页在 Safari 16 下样式错位', module: '平台能力', source: '测试', level: '轻微', status: '已关闭', owner: 'su', version: 'V1.1', date: '2026-10-28', desc: 'Safari 16 下按钮与输入框间距异常。', log: [{ who: 'su', time: '10-28 11:30', text: '已修复并回归，关闭' }] },
    { id: 'BUG-06', type: '缺陷', title: '导出 CSV 中文乱码', module: '平台能力', source: '测试', level: '一般', status: '已关闭', owner: 'he', version: 'V1.1', date: '2026-10-24', desc: 'Excel 打开 CSV 中文显示为乱码，缺少 BOM。', log: [{ who: 'he', time: '10-24 15:40', text: '已加 UTF-8 BOM，关闭' }] },
  ],
};
