const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  // 配置数据
  const depts = [
    { name: "中心本部", order: 0 },
    { name: "业管部", order: 1 },
    { name: "科信部", order: 2 },
    { name: "发展部", order: 3 },
    { name: "综合部", order: 4 },
  ];
  const deptRecords = {};
  for (const d of depts) {
    const rec = await prisma.deptConfig.upsert({
      where: { name: d.name },
      update: {},
      create: d,
    });
    deptRecords[d.name] = rec.id;
  }

  const projectTemplate = JSON.stringify({
    "01-立项": ["项目申请书", "可行性报告"],
    "02-实施": ["方案设计", "过程文档"],
    "03-验收": ["验收报告", "签字文件"],
    "04-归档": [],
  });
  const auditTemplate = JSON.stringify({
    "01-审计资料": ["财务数据", "业务数据"],
    "02-审计底稿": [],
    "03-整改材料": [],
    "04-其他": [],
  });
  const generalTemplate = JSON.stringify({
    "01-相关文件": [],
    "02-输出成果": [],
  });

  const cats = [
    { name: "项目管理", icon: "folder-kanban", template: projectTemplate, order: 0 },
    { name: "审计", icon: "shield-check", template: auditTemplate, order: 1 },
    { name: "常规事项", icon: "file-text", template: generalTemplate, order: 2 },
    { name: "会议/培训", icon: "presentation", template: generalTemplate, order: 3 },
    { name: "数据报送", icon: "bar-chart-3", template: generalTemplate, order: 4 },
  ];
  const catRecords = {};
  for (const c of cats) {
    const rec = await prisma.categoryConfig.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
    catRecords[c.name] = rec.id;
  }

  const tags = [
    { name: "加急", color: "#ef4444" },
    { name: "跨部门", color: "#3b82f6" },
    { name: "需汇报", color: "#f59e0b" },
    { name: "进行中", color: "#22c55e" },
  ];
  const tagRecords = {};
  for (const t of tags) {
    const rec = await prisma.tag.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
    tagRecords[t.name] = rec.id;
  }

  // 只在任务表为空时插入示例任务
  const taskCount = await prisma.task.count();
  if (taskCount > 0) {
    console.log("Tasks already exist, skipping sample data");
    return;
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const addDays = (d, n) => {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
  };

  const sampleTasks = [
    {
      title: "2026年度信息化建设项目立项",
      description: "完成本年度信息化建设项目的立项申请、可行性论证和初步方案设计。\n\n## 主要工作\n- 撰写立项申请书\n- 组织可行性论证会\n- 完成初步方案设计\n- 报中心本部审批",
      status: "in_progress",
      priority: "high",
      dueDate: addDays(today, 14),
      deptId: deptRecords["科信部"],
      categoryId: catRecords["项目管理"],
      tags: [tagRecords["跨部门"], tagRecords["进行中"]],
      subtasks: ["撰写立项申请书", "组织可行性论证会", "完成初步方案设计", "报中心本部审批"],
    },
    {
      title: "2026年第一季度内部审计配合",
      description: "配合业管部完成第一季度内部审计，包括准备审计资料、接待审计组、整改落实等。",
      status: "in_progress",
      priority: "urgent",
      dueDate: addDays(today, 3),
      deptId: deptRecords["业管部"],
      categoryId: catRecords["审计"],
      tags: [tagRecords["加急"], tagRecords["需汇报"]],
      subtasks: ["整理财务数据", "准备业务台账", "提交审计资料清单", "接待审计组现场检查", "撰写整改报告"],
    },
    {
      title: "月度经营数据报送（5月）",
      description: "按要求向中心本部报送5月份经营数据，包括业务量、收入、成本等关键指标。",
      status: "todo",
      priority: "medium",
      dueDate: addDays(today, 7),
      deptId: deptRecords["中心本部"],
      categoryId: catRecords["数据报送"],
      tags: [],
      subtasks: ["汇总各业务线数据", "核对数据准确性", "填写报送模板", "报分管领导审批后报送"],
    },
    {
      title: "网络安全培训组织工作",
      description: "组织本单位网络安全意识培训，协调培训场地、讲师、参训人员名单等。",
      status: "todo",
      priority: "low",
      dueDate: addDays(today, 21),
      deptId: deptRecords["科信部"],
      categoryId: catRecords["会议/培训"],
      tags: [],
      subtasks: ["确定培训时间", "联系讲师", "发布培训通知", "组织参训签到"],
    },
    {
      title: "固定资产盘点报告编制",
      description: "完成本季度固定资产盘点，编制盘点报告并上报综合部。",
      status: "done",
      priority: "medium",
      dueDate: addDays(today, -2),
      deptId: deptRecords["综合部"],
      categoryId: catRecords["常规事项"],
      tags: [tagRecords["需汇报"]],
      subtasks: ["现场实物盘点", "与账面核对", "编制盘点报告"],
    },
    {
      title: "二季度业务发展计划制定",
      description: "根据中心本部要求，制定二季度业务发展目标和具体措施。",
      status: "todo",
      priority: "high",
      dueDate: addDays(today, 10),
      deptId: deptRecords["发展部"],
      categoryId: catRecords["常规事项"],
      tags: [tagRecords["需汇报"], tagRecords["跨部门"]],
      subtasks: ["分析一季度数据", "确定季度目标", "制定具体措施", "报领导审批"],
    },
    {
      title: "OA系统升级项目验收",
      description: "对已完成开发的OA系统升级进行验收，组织用户测试，出具验收报告。",
      status: "in_progress",
      priority: "high",
      dueDate: addDays(today, 5),
      deptId: deptRecords["科信部"],
      categoryId: catRecords["项目管理"],
      tags: [tagRecords["跨部门"]],
      subtasks: ["组织用户测试", "收集反馈意见", "督促开发方修复问题", "出具验收报告", "签字确认"],
    },
    {
      title: "保密工作自查报告",
      description: "按照上级保密工作要求，开展保密自查并编写自查报告。",
      status: "todo",
      priority: "medium",
      dueDate: addDays(today, 12),
      deptId: deptRecords["综合部"],
      categoryId: catRecords["常规事项"],
      tags: [tagRecords["加急"]],
      subtasks: ["制定自查方案", "开展自查", "编写自查报告"],
    },
  ];

  for (const t of sampleTasks) {
    const task = await prisma.task.create({
      data: {
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        deptId: t.deptId,
        categoryId: t.categoryId,
        tags: { create: t.tags.map((tagId) => ({ tagId })) },
      },
    });

    // 创建子任务
    for (let i = 0; i < t.subtasks.length; i++) {
      await prisma.subtask.create({
        data: {
          title: t.subtasks[i],
          taskId: task.id,
          order: i,
          completed: t.status === "done",
        },
      });
    }
  }

  console.log(`Created ${sampleTasks.length} sample tasks with subtasks`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
