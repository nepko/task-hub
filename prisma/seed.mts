import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const depts = [
    { name: "Engineering", order: 0 },
    { name: "Marketing", order: 1 },
    { name: "Sales", order: 2 },
    { name: "HR", order: 3 },
    { name: "Finance", order: 4 },
  ];
  for (const d of depts) {
    await prisma.deptConfig.upsert({
      where: { name: d.name },
      update: {},
      create: d,
    });
  }

  const projectTemplate = JSON.stringify({
    "01-Planning": ["Project Proposal", "Feasibility Report"],
    "02-Implementation": ["Design Docs", "Process Docs"],
    "03-Testing": ["Test Report", "QA Docs"],
    "04-Deployment": [],
  });
  const auditTemplate = JSON.stringify({
    "01-Audit Materials": ["Financial Data", "Business Data"],
    "02-Audit Working Papers": [],
    "03-Correction Materials": [],
    "04-Others": [],
  });
  const generalTemplate = JSON.stringify({
    "01-Related Files": [],
    "02-Deliverables": [],
  });

  const cats = [
    { name: "Development", icon: "folder-kanban", template: projectTemplate, order: 0 },
    { name: "Audit", icon: "shield-check", template: auditTemplate, order: 1 },
    { name: "General", icon: "file-text", template: generalTemplate, order: 2 },
    { name: "Meeting/Training", icon: "presentation", template: generalTemplate, order: 3 },
    { name: "Reporting", icon: "bar-chart-3", template: generalTemplate, order: 4 },
  ];
  for (const c of cats) {
    await prisma.categoryConfig.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
  }

  const tags = [
    { name: "Urgent", color: "#ef4444" },
    { name: "Cross-team", color: "#3b82f6" },
    { name: "Needs Review", color: "#f59e0b" },
    { name: "In Progress", color: "#22c55e" },
  ];
  for (const t of tags) {
    await prisma.tag.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
  }

  console.log("Seed data created successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
