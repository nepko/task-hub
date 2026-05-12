import { NextRequest, NextResponse } from "next/server";
import { getAI, getModel } from "@/lib/ai";

// POST /api/ai
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { action, taskId, taskTitle, taskDescription, files } = body;

  const ai = getAI();
  const model = getModel();

  const systemPrompt = "你是一个任务管理助手，帮助用户管理任务和文件。请用简洁的中文回复。";

  let userPrompt = "";

  switch (action) {
    case "decompose-task":
      userPrompt = `请将以下任务拆解为具体的子任务（最多8个），直接列出子任务名称，每行一个：\n任务：${taskTitle}\n描述：${taskDescription || "无"}`;
      break;

    case "suggest-priority":
      userPrompt = `根据以下任务信息，建议优先级（low/medium/high/urgent）并简述理由（一句话）：\n任务：${taskTitle}\n描述：${taskDescription || "无"}`;
      break;

    case "summarize":
      userPrompt = `请对以下任务生成一段简短摘要（50字以内）：\n任务：${taskTitle}\n描述：${taskDescription || "无"}`;
      break;

    case "organize-files":
      userPrompt = `以下是一个任务的文件列表，请建议合理的分类方案（直接给出分类结果）：\n任务：${taskTitle}\n文件：\n${(files || []).map((f: string) => "- " + f).join("\n")}`;
      break;

    case "rename-suggest":
      userPrompt = `以下是一个任务的文件列表，请建议规范的命名方式，列出每个文件的建议新名称（原名 → 建议名）：\n任务：${taskTitle}\n文件：\n${(files || []).map((f: string) => "- " + f).join("\n")}`;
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
      max_tokens: 500,
      temperature: 0.7,
    });

    const result = completion.choices[0]?.message?.content || "AI 未返回结果";
    return NextResponse.json({ result });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json({ error: `AI 请求失败: ${errMsg}` }, { status: 500 });
  }
}
