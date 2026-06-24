import { createContext, useContext, useState, useCallback, useMemo } from 'react';

export interface ActivityEntry {
  id: string;
  timestamp: string;
  type: 'ba-add' | 'ba-edit' | 'ba-delete' | 'proj-add' | 'proj-edit' | 'proj-delete' |
        'allocation' | 'gantt-resize' | 'settings' | 'export' | 'scenario' | 'system';
  category: 'BA' | 'Project' | 'Allocation' | 'Settings' | 'Export' | 'System';
  title: string;
  detail: string;
  icon: string;
  relatedId?: string;
}

interface ActivityLogContextType {
  entries: ActivityEntry[];
  addEntry: (entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => void;
  clearAll: () => void;
  entryCount: number;
}

const STORAGE_KEY = 'ba-hub-activity-log';

function loadEntries(): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return getDefaultEntries();
}

function getDefaultEntries(): ActivityEntry[] {
  const now = new Date(2026, 2, 7);
  return [
    { id: 'log-init-1', timestamp: new Date(now.getTime() - 86400000 * 3).toISOString(), type: 'system', category: 'System', title: 'Hệ thống khởi tạo', detail: 'BA Smart Hub v2.0 đã sẵn sàng với 20 BA profiles và 6 dự án.', icon: 'rocket' },
    { id: 'log-init-2', timestamp: new Date(now.getTime() - 86400000 * 2).toISOString(), type: 'allocation', category: 'Allocation', title: 'Phân bổ SmartBank Core', detail: 'Assign Vo Thi Em, Bui Minh Kha, Dinh Thi Ren vào phase Analysis.', icon: 'zap', relatedId: 'proj-04' },
    { id: 'log-init-3', timestamp: new Date(now.getTime() - 86400000 * 2 + 3600000).toISOString(), type: 'ba-edit', category: 'BA', title: 'Cập nhật skill Nguyen Van An', detail: 'Nâng SQL lên level 5, thêm Stakeholder Mgmt level 5.', icon: 'user', relatedId: 'ba-01' },
    { id: 'log-init-4', timestamp: new Date(now.getTime() - 86400000).toISOString(), type: 'proj-edit', category: 'Project', title: 'Update InsureFlow Digital', detail: 'Chuyển phase UAT sang Active. Deadline 15/03/2026.', icon: 'briefcase', relatedId: 'proj-03' },
    { id: 'log-init-5', timestamp: new Date(now.getTime() - 86400000 + 7200000).toISOString(), type: 'allocation', category: 'Allocation', title: 'Cảnh báo quá tải', detail: 'Vo Thi Em đang 95% utilization với 2 dự án Analysis cùng lúc.', icon: 'alert', relatedId: 'ba-05' },
    { id: 'log-init-6', timestamp: new Date(now.getTime() - 3600000 * 5).toISOString(), type: 'settings', category: 'Settings', title: 'Cập nhật ngưỡng hệ thống', detail: 'Overload threshold: 85%, Optimal range: 40-85%.', icon: 'settings' },
    { id: 'log-init-7', timestamp: new Date(now.getTime() - 3600000 * 2).toISOString(), type: 'ba-edit', category: 'BA', title: 'Tran Minh Ky nghỉ phép', detail: 'Đánh dấu on-leave cho BA Tran Minh Ky.', icon: 'user', relatedId: 'ba-11' },
  ];
}

function saveEntries(entries: ActivityEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {}
}

const ActivityLogContext = createContext<ActivityLogContextType | null>(null);

export function useActivityLog() {
  const ctx = useContext(ActivityLogContext);
  if (!ctx) throw new Error('useActivityLog must be used within ActivityLogProvider');
  return ctx;
}

export function ActivityLogProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<ActivityEntry[]>(loadEntries);

  const addEntry = useCallback((entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
    const newEntry: ActivityEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    setEntries(prev => {
      const updated = [newEntry, ...prev].slice(0, 200);
      saveEntries(updated);
      return updated;
    });
  }, []);

  const clearAll = useCallback(() => {
    setEntries([]);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }, []);

  const value = useMemo(() => ({
    entries,
    addEntry,
    clearAll,
    entryCount: entries.length,
  }), [entries, addEntry, clearAll]);

  return <ActivityLogContext.Provider value={value}>{children}</ActivityLogContext.Provider>;
}
