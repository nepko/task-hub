"use client";

import { useEffect, useState, useRef } from "react";
import { Bell, X, Clock, AlertTriangle } from "lucide-react";

interface NotificationTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  dept: { name: string } | null;
}

interface NotificationData {
  overdue: NotificationTask[];
  todayDue: NotificationTask[];
}

export default function NotificationBell() {
  const [data, setData] = useState<NotificationData | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const lastCountRef = useRef(0);

  // 请求通知权限
  useEffect(() => {
    if ("Notification" in window) {
      if (Notification.permission === "granted") {
        setHasPermission(true);
      } else if (Notification.permission !== "denied") {
        Notification.requestPermission().then((p) => {
          setHasPermission(p === "granted");
        });
      }
    }
  }, []);

  // 定期检查通知
  useEffect(() => {
    async function checkNotifications() {
      try {
        const res = await fetch("/api/notifications");
        if (!res.ok) return;
        const d: NotificationData = await res.json();
        setData(d);

        const totalCount = d.overdue.length + d.todayDue.length;

        // 如果有新通知且浏览器权限已授予，发送浏览器通知
        if (totalCount > 0 && totalCount > lastCountRef.current && hasPermission) {
          const messages: string[] = [];
          if (d.overdue.length > 0) {
            messages.push(`${d.overdue.length} 个逾期任务`);
          }
          if (d.todayDue.length > 0) {
            messages.push(`${d.todayDue.length} 个今日到期`);
          }

          try {
            new Notification("TaskHub 任务提醒", {
              body: messages.join("，"),
              icon: "/favicon.ico",
              tag: "taskhub-reminder",
            });
          } catch {}
        }

        lastCountRef.current = totalCount;
      } catch {}
    }

    checkNotifications();
    const interval = setInterval(checkNotifications, 5 * 60 * 1000); // 每5分钟检查
    return () => clearInterval(interval);
  }, [hasPermission]);

  const totalCount = (data?.overdue.length || 0) + (data?.todayDue.length || 0);

  const priorityColor: Record<string, string> = {
    urgent: "text-red-600", high: "text-orange-500",
    medium: "text-blue-500", low: "text-gray-400",
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowPanel(!showPanel)}
        className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
      >
        <Bell className="w-5 h-5" />
        {totalCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {totalCount > 9 ? "9+" : totalCount}
          </span>
        )}
      </button>

      {showPanel && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">任务提醒</h3>
            <button onClick={() => setShowPanel(false)} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          {!data || totalCount === 0 ? (
            <div className="px-4 py-8 text-center text-gray-400 text-sm">
              <Bell className="w-8 h-8 mx-auto mb-2 text-gray-200" />
              暂无待处理提醒
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {data.overdue.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-4 py-2 bg-red-50">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                    <span className="text-xs font-medium text-red-700">逾期任务 ({data.overdue.length})</span>
                  </div>
                  {data.overdue.map((t) => (
                    <a key={t.id} href={`/tasks/${t.id}`}
                      className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-gray-50 border-b border-gray-50">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">{t.title}</p>
                        <p className="text-[11px] text-red-500">
                          逾期 {t.dueDate ? t.dueDate.slice(0, 10) : ""}
                          {t.dept ? ` · ${t.dept.name}` : ""}
                        </p>
                      </div>
                      <span className={`text-[10px] ${priorityColor[t.priority] || ""}`}>
                        {t.priority === "urgent" ? "紧急" : t.priority === "high" ? "高" : ""}
                      </span>
                    </a>
                  ))}
                </div>
              )}

              {data.todayDue.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-4 py-2 bg-amber-50">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span className="text-xs font-medium text-amber-700">今日到期 ({data.todayDue.length})</span>
                  </div>
                  {data.todayDue.map((t) => (
                    <a key={t.id} href={`/tasks/${t.id}`}
                      className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-gray-50 border-b border-gray-50">
                      <Clock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">{t.title}</p>
                        <p className="text-[11px] text-amber-600">
                          今日到期{t.dept ? ` · ${t.dept.name}` : ""}
                        </p>
                      </div>
                      <span className={`text-[10px] ${priorityColor[t.priority] || ""}`}>
                        {t.priority === "urgent" ? "紧急" : t.priority === "high" ? "高" : ""}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
            <p className="text-[10px] text-gray-400 text-center">
              {hasPermission ? "浏览器通知已开启" : "点击浏览器地址栏允许通知以开启推送"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
