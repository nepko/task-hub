import { NextRequest, NextResponse } from "next/server";
import { getAI, getModel } from "@/lib/ai";
import prisma from "@/lib/db";
import { readFile } from "fs/promises";
import { join, extname } from "path";

// POST /api/ai/files - AI 文件管理场景
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { action, taskId, fileIds } = body;

  const ai = getAI();
  const model = getModel();

  // 获取任务和文件信息
  const task = taskId ? await prisma.task.findUnique({
    where: { id: taskId },
    include: { dept: true, category: true },
  }) : null;

  const files = fileIds && fileIds.length > 0
    ? await prisma.taskFile.findMany({ where: { id: { in: fileIds } } })
    : taskId
      ? await prisma.taskFile.findMany({ where: { taskId } })
      : [];

  const fileList = files.map((f) => `- ${f.filename} (${formatSize(f.size)}) [${f.folderPath || "根目录"}]`).join("\n");

  let systemPrompt = "你是一个专业的文件管理助手。请用简洁的中文回复，给出实用的建议。";
  let userPrompt = "";

  switch (action) {
    case "organize":
      userPrompt = `请为以下任务的文件制定一个合理的整理方案：

任务：${task?.title || "未知"}
类型：${task?.category?.name || "未知"}

当前文件列表：
${fileList || "暂无文件"}

请给出：
1. 建议的文件夹结构
2. 每个文件应该移动到哪个文件夹
3. 是否有需要重命名的文件
4. 整理建议`;

      break;

    case "rename-suggest":
      userPrompt = `请为以下文件建议规范的命名（直接给出原名→建议名的对照表）：

任务：${task?.title || "未知"}

文件列表：
${fileList}

要求：
- 使用有意义的中文名称
- 包含日期或序号便于排序
- 保留原始文件扩展名`;

      break;

    case "summarize":
      // 尝试读取文本文件内容
      const textContents: string[] = [];
      for (const f of files.slice(0, 5)) {
        const ext = extname(f.filename).toLowerCase();
        if ([".txt", ".md", ".csv", ".json", ".xml", ".log"].includes(ext)) {
          try {
            const content = await readFile(join(process.cwd(), "uploads", f.path), "utf-8");
            textContents.push(`=== ${f.filename} ===\n${content.slice(0, 2000)}\n`);
          } catch {}
        }
      }

      userPrompt = `请为以下文件生成摘要：

任务：${task?.title || "未知"}

文件列表：
${fileList}

${textContents.length > 0 ? `可读取的文件内容：\n${textContents.join("\n")}` : "（无可读取的文本文件内容）"}

请给出：
1. 文件整体概要
2. 关键信息提取
3. 文件间的关联性分析`;

      break;

    case "classify":
      userPrompt = `请对以下文件进行分类建议：

任务：${task?.title || "未知"}
类型：${task?.category?.name || "未知"}

文件列表：
${fileList}

请给出：
1. 按文件类型/用途分类
2. 建议的文件夹名称
3. 是否有重复或可删除的文件`;

      break;

    case "duplicate-check":
      userPrompt = `请检查以下文件是否有重复或相似的：

文件列表：
${fileList}

请列出可能重复的文件对，并建议保留哪个。`;

      break;

    default:
      return NextResponse.json({ error: "未知操作" }, { status: 400 });
  }

  try {
    const completion = await ai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    });

    const result = completion.choices[0]?.message?.content || "AI 未返回结果";
    return NextResponse.json({ result });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json({ error: `AI 请求失败: ${errMsg}` }, { status: 500 });
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
