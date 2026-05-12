"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, GripVertical, Save, CheckCircle, XCircle, Wand2, Eye, EyeOff } from "lucide-react";

interface Dept { id: string; name: string; order: number; }
interface Category { id: string; name: string; icon: string | null; template: string | null; order: number; }
interface Tag { id: string; name: string; color: string | null; }

export default function SettingsPage() {
  const [depts, setDepts] = useState<Dept[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [newDept, setNewDept] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newTag, setNewTag] = useState("");
  const [newTagColor, setNewTagColor] = useState("#3b82f6");
  const [activeTab, setActiveTab] = useState<"depts" | "categories" | "tags" | "ai">("depts");

  // AI 配置状态
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [aiKeySet, setAiKeySet] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [aiTesting, setAiTesting] = useState(false);

  async function loadConfig() {
    const res = await fetch("/api/config");
    const data = await res.json();
    setDepts(data.depts || []);
    setCategories(data.categories || []);
    setTags(data.tags || []);
  }

  async function loadAIConfig() {
    const res = await fetch("/api/config/ai");
    const data = await res.json();
    setAiBaseUrl(data.baseUrl || "");
    setAiModel(data.model || "");
    setAiKeySet(data.apiKeySet || false);
    setAiApiKey(""); // 不回填 key
  }

  useEffect(() => { loadConfig(); loadAIConfig(); }, []);

  async function addDept() {
    if (!newDept.trim()) return;
    await fetch("/api/config/depts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newDept.trim() }),
    });
    setNewDept("");
    loadConfig();
  }

  async function deleteDept(id: string) {
    if (!confirm("确认删除此部门？")) return;
    await fetch(`/api/config/depts?id=${id}`, { method: "DELETE" });
    loadConfig();
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    await fetch("/api/config/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCategory.trim() }),
    });
    setNewCategory("");
    loadConfig();
  }

  async function deleteCategory(id: string) {
    if (!confirm("确认删除此类型？")) return;
    await fetch(`/api/config/categories?id=${id}`, { method: "DELETE" });
    loadConfig();
  }

  async function addTag() {
    if (!newTag.trim()) return;
    await fetch("/api/config/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTag.trim(), color: newTagColor }),
    });
    setNewTag("");
    loadConfig();
  }

  async function deleteTag(id: string) {
    if (!confirm("确认删除此标签？")) return;
    await fetch(`/api/config/tags?id=${id}`, { method: "DELETE" });
    loadConfig();
  }

  async function saveAIConfig() {
    setAiSaving(true);
    try {
      const body: Record<string, string> = {};
      if (aiBaseUrl) body.baseUrl = aiBaseUrl;
      if (aiApiKey) body.apiKey = aiApiKey;
      if (aiModel) body.model = aiModel;

      const res = await fetch("/api/config/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setAiKeySet(data.apiKeySet);
      setAiApiKey("");
      setAiTestResult(null);
    } finally {
      setAiSaving(false);
    }
  }

  async function testAI() {
    setAiTesting(true);
    setAiTestResult(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "summarize", taskTitle: "测试连接", taskDescription: "这是一条测试消息，请回复" }),
      });
      const data = await res.json();
      if (data.result && !data.error) {
        setAiTestResult({ ok: true, msg: `连接成功！模型回复：${data.result.slice(0, 100)}` });
      } else {
        setAiTestResult({ ok: false, msg: data.error || "AI 返回异常" });
      }
    } catch (e) {
      setAiTestResult({ ok: false, msg: `连接失败: ${e instanceof Error ? e.message : "未知错误"}` });
    } finally {
      setAiTesting(false);
    }
  }

  const tabs = [
    { key: "depts" as const, label: "来源部门" },
    { key: "categories" as const, label: "任务类型" },
    { key: "tags" as const, label: "标签" },
    { key: "ai" as const, label: "AI 配置" },
  ];

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-5">设置</h1>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-gray-100 p-1 rounded-lg w-fit">
        {tabs.map((tab) => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
              activeTab === tab.key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Dept Management */}
      {activeTab === "depts" && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-medium text-gray-700 mb-3">来源部门配置</h2>
          <div className="flex gap-2 mb-4">
            <input type="text" value={newDept} onChange={(e) => setNewDept(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addDept()}
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="输入部门名称" />
            <button onClick={addDept}
              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" /> 添加
            </button>
          </div>
          <div className="space-y-1.5">
            {depts.map((dept) => (
              <div key={dept.id} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 group">
                <GripVertical className="w-4 h-4 text-gray-300" />
                <span className="flex-1 text-sm text-gray-700">{dept.name}</span>
                <button onClick={() => deleteDept(dept.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Management */}
      {activeTab === "categories" && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-medium text-gray-700 mb-3">任务类型配置</h2>
          <div className="flex gap-2 mb-4">
            <input type="text" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCategory()}
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="输入类型名称" />
            <button onClick={addCategory}
              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" /> 添加
            </button>
          </div>
          <div className="space-y-1.5">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 group">
                <GripVertical className="w-4 h-4 text-gray-300" />
                <span className="flex-1 text-sm text-gray-700">{cat.name}</span>
                <span className="text-xs text-gray-400">{cat.template ? "有模板" : "无模板"}</span>
                <button onClick={() => deleteCategory(cat.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tag Management */}
      {activeTab === "tags" && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-medium text-gray-700 mb-3">标签配置</h2>
          <div className="flex gap-2 mb-4">
            <input type="text" value={newTag} onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTag()}
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="输入标签名称" />
            <input type="color" value={newTagColor} onChange={(e) => setNewTagColor(e.target.value)}
              className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer" />
            <button onClick={addTag}
              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" /> 添加
            </button>
          </div>
          <div className="space-y-1.5">
            {tags.map((tag) => (
              <div key={tag.id} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 group">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: tag.color || "#6b7280" }} />
                <span className="flex-1 text-sm text-gray-700">{tag.name}</span>
                <button onClick={() => deleteTag(tag.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Configuration */}
      {activeTab === "ai" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-medium text-gray-700 mb-1">AI 接口配置</h2>
            <p className="text-xs text-gray-400 mb-4">配置 OpenAI 兼容的 API 端点，用于任务拆解、文件管理等 AI 功能。</p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1.5">API Base URL</label>
                <input type="text" value={aiBaseUrl} onChange={(e) => setAiBaseUrl(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="http://localhost:8080/v1" />
                <p className="text-[11px] text-gray-400 mt-1">OpenAI 兼容的 API 地址，如 https://api.openai.com/v1 或本地端点</p>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1.5">API Key</label>
                <div className="relative">
                  <input type={showKey ? "text" : "password"} value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    className="w-full px-3 py-2 pr-10 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={aiKeySet ? "已设置（留空保持不变）" : "sk-..."} />
                  <button onClick={() => setShowKey(!showKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600">
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {aiKeySet && (
                  <p className="text-[11px] text-green-600 mt-1 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> API Key 已配置
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1.5">模型名称</label>
                <input type="text" value={aiModel} onChange={(e) => setAiModel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="grok-3" />
                <p className="text-[11px] text-gray-400 mt-1">如 gpt-4o、grok-3、deepseek-chat、claude-3-5-sonnet 等</p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button onClick={saveAIConfig} disabled={aiSaving}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  <Save className="w-4 h-4" />
                  {aiSaving ? "保存中..." : "保存配置"}
                </button>
                <button onClick={testAI} disabled={aiTesting || !aiKeySet}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 disabled:opacity-50">
                  <Wand2 className="w-4 h-4" />
                  {aiTesting ? "测试中..." : "测试连接"}
                </button>
              </div>

              {aiTestResult && (
                <div className={`p-3 rounded-lg text-sm ${aiTestResult.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                  <div className="flex items-center gap-2">
                    {aiTestResult.ok
                      ? <CheckCircle className="w-4 h-4 flex-shrink-0" />
                      : <XCircle className="w-4 h-4 flex-shrink-0" />}
                    <span>{aiTestResult.msg}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-medium text-gray-700 mb-1">AI 功能说明</h2>
            <div className="space-y-2 text-xs text-gray-500">
              <div className="flex items-start gap-2">
                <Wand2 className="w-3.5 h-3.5 text-purple-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-gray-700 font-medium">任务管理</p>
                  <p>拆解子任务、建议优先级、任务摘要</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Wand2 className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-gray-700 font-medium">文件管理</p>
                  <p>整理归档建议、智能重命名、文件内容摘要、分类建议、查重检测</p>
                </div>
              </div>
              <p className="text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                配置优先级：页面设置 &gt; .env.local 文件。需要 OpenAI 兼容的 API 端点。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
