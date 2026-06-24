import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Clock, User, Briefcase, Zap, Settings, Download,
  AlertTriangle, Rocket, Trash2, Filter, Search, ChevronDown
} from 'lucide-react';
import { useActivityLog, type ActivityEntry } from '../data/ActivityLogContext';
import { useTheme } from '../data/ThemeContext';

const CATEGORY_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  BA:         { icon: User, color: '#3b82f6', bg: '#dbeafe' },
  Project:    { icon: Briefcase, color: '#8b5cf6', bg: '#ede9fe' },
  Allocation: { icon: Zap, color: '#f59e0b', bg: '#fef3c7' },
  Settings:   { icon: Settings, color: '#6b7280', bg: '#f3f4f6' },
  Export:     { icon: Download, color: '#10b981', bg: '#d1fae5' },
  System:     { icon: Rocket, color: '#06b6d4', bg: '#cffafe' },
};

function formatTimeAgo(ts: string): string {
  const diff = new Date(2026, 2, 7, 14, 0, 0).getTime() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatFullTime(ts: string): string {
  return new Date(ts).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function groupByDate(entries: ActivityEntry[]): { label: string; entries: ActivityEntry[] }[] {
  const groups = new Map<string, ActivityEntry[]>();
  const today = new Date(2026, 2, 7);
  const yesterday = new Date(2026, 2, 6);

  entries.forEach(e => {
    const d = new Date(e.timestamp);
    let label: string;
    if (d.toDateString() === today.toDateString()) label = 'Hôm nay';
    else if (d.toDateString() === yesterday.toDateString()) label = 'Hôm qua';
    else label = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(e);
  });

  return Array.from(groups.entries()).map(([label, entries]) => ({ label, entries }));
}

export function ActivityLogDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { entries, clearAll } = useActivityLog();
  const { isDark } = useTheme();
  const [filter, setFilter] = useState<string>('all');
  const [searchQ, setSearchQ] = useState('');
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const categories = useMemo(() => {
    const cats = new Set(entries.map(e => e.category));
    return ['all', ...Array.from(cats)];
  }, [entries]);

  const filtered = useMemo(() => {
    let result = entries;
    if (filter !== 'all') result = result.filter(e => e.category === filter);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      result = result.filter(e =>
        e.title.toLowerCase().includes(q) || e.detail.toLowerCase().includes(q)
      );
    }
    return result;
  }, [entries, filter, searchQ]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[200]"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={`fixed right-0 top-0 bottom-0 w-[440px] max-w-[90vw] z-[201] flex flex-col shadow-2xl ${
              isDark ? 'bg-gray-900' : 'bg-white'
            }`}
          >
            {/* Header */}
            <div className={`shrink-0 px-5 py-4 border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: '#006dc015', color: '#006dc0' }}>
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className={`text-[16px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Activity Log</h2>
                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{entries.length} hoạt động</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {entries.length > 0 && (
                    <button
                      onClick={() => setShowConfirmClear(true)}
                      className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-500' : 'hover:bg-gray-100 text-gray-400'}`}
                      title="Xóa lịch sử"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-400'}`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${
                isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'
              }`}>
                <Search className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                <input
                  type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)}
                  placeholder="Tìm hoạt động..."
                  className={`flex-1 bg-transparent outline-none text-[12px] ${isDark ? 'text-gray-200 placeholder:text-gray-600' : 'text-gray-700 placeholder:text-gray-400'}`}
                />
              </div>

              {/* Filter tabs */}
              <div className="flex gap-1 mt-2.5 flex-wrap">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] transition-colors ${
                      filter === cat
                        ? 'bg-[#006dc0] text-white'
                        : isDark
                          ? 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                    style={{ fontWeight: filter === cat ? 600 : 500 }}
                  >
                    {cat === 'all' ? 'Tất cả' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {grouped.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Clock className={`w-12 h-12 mb-3 ${isDark ? 'text-gray-700' : 'text-gray-200'}`} />
                  <p className={`text-[13px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Chưa có hoạt động nào</p>
                </div>
              ) : (
                grouped.map(group => (
                  <div key={group.label}>
                    <div className={`sticky top-0 px-5 py-2 text-[10px] ${
                      isDark ? 'bg-gray-900/95 text-gray-500 border-b border-gray-800' : 'bg-gray-50/95 text-gray-400 border-b border-gray-100'
                    }`} style={{ fontWeight: 600, backdropFilter: 'blur(8px)' }}>
                      {group.label}
                    </div>

                    {group.entries.map((entry, idx) => {
                      const cfg = CATEGORY_CONFIG[entry.category] || CATEGORY_CONFIG.System;
                      const Icon = cfg.icon;
                      return (
                        <div
                          key={entry.id}
                          className={`px-5 py-3 border-b transition-colors ${
                            isDark
                              ? 'border-gray-800/50 hover:bg-gray-800/30'
                              : 'border-gray-50 hover:bg-gray-50/50'
                          }`}
                        >
                          <div className="flex gap-3">
                            {/* Timeline dot */}
                            <div className="flex flex-col items-center pt-0.5">
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  background: isDark ? `${cfg.color}20` : cfg.bg,
                                  color: cfg.color
                                }}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              {idx < group.entries.length - 1 && (
                                <div className={`w-px flex-1 mt-1 ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`} />
                              )}
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                                  {entry.title}
                                </p>
                                <span className={`text-[9px] shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                  {formatTimeAgo(entry.timestamp)}
                                </span>
                              </div>
                              <p className={`text-[11px] mt-0.5 leading-relaxed ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {entry.detail}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span
                                  className="text-[9px] px-1.5 py-0.5 rounded"
                                  style={{
                                    background: isDark ? `${cfg.color}15` : cfg.bg,
                                    color: cfg.color,
                                    fontWeight: 600
                                  }}
                                >
                                  {entry.category}
                                </span>
                                <span className={`text-[9px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                  {formatFullTime(entry.timestamp)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className={`shrink-0 px-5 py-3 border-t text-center ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                Hiển thị {filtered.length} / {entries.length} hoạt động
              </p>
            </div>

            {/* Confirm clear modal */}
            <AnimatePresence>
              {showConfirmClear && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-10 p-6"
                  onClick={() => setShowConfirmClear(false)}
                >
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                    className={`rounded-2xl p-5 shadow-2xl max-w-[300px] w-full ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                    onClick={e => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2.5 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                        <Trash2 className="w-5 h-5 text-red-500" />
                      </div>
                      <div>
                        <p className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Xóa toàn bộ?</p>
                        <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Không thể hoàn tác</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowConfirmClear(false)}
                        className={`flex-1 px-3 py-2 rounded-lg text-[12px] ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'}`}
                        style={{ fontWeight: 500 }}
                      >
                        Hủy
                      </button>
                      <button
                        onClick={() => { clearAll(); setShowConfirmClear(false); }}
                        className="flex-1 px-3 py-2 rounded-lg bg-red-500 text-white text-[12px]"
                        style={{ fontWeight: 600 }}
                      >
                        Xóa
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
}
