import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Settings, Search, Plus, Trash2, ChevronRight, ChevronDown,
  GraduationCap, Briefcase, Users, Sliders, Check,
  BarChart3, Pencil, Database,
  Globe, Shield, Clock, AlertTriangle, UserPlus
} from 'lucide-react';
import type { BAProfile, Project, Skill } from '../data/mock-data';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';
import type { SkillCatalogItem, DomainCatalogItem, SeniorityItem, RoleItem, SystemThresholds, GeneralInfo, PhaseEffortProfile } from '../data/AppDataContext';

const PRIMARY = '#006dc0';
const AVATAR_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7',
  '#14b8a6', '#84cc16', '#e11d48', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#4f46e5'];
const SENIORITY_COLORS: Record<string, string> = { Lead: '#06b6d4', Senior: '#8b5cf6', Mid: '#3b82f6', Junior: '#f97316' };
const SENIORITY_LIST = ['Lead', 'Senior', 'Mid', 'Junior'] as const;

type SettingsSection = 'skills' | 'domains' | 'projects' | 'ba-roster' | 'thresholds' | 'seniority' | 'effort-profiles' | 'general';

const SECTIONS: { key: SettingsSection; label: string; icon: React.ElementType; desc: string }[] = [
  { key: 'skills', label: 'Danh mục Kỹ năng', icon: GraduationCap, desc: 'Thêm, sửa, xóa kỹ năng' },
  { key: 'domains', label: 'Danh mục Domain', icon: Globe, desc: 'Ngành nghề chuyên môn' },
  { key: 'projects', label: 'Quản lý Dự án', icon: Briefcase, desc: 'CRUD dự án & kỹ năng' },
  { key: 'ba-roster', label: 'Danh sách BA', icon: Users, desc: 'Thêm, sửa, xóa BA' },
  { key: 'seniority', label: 'Cấp bậc & Vai trò', icon: Shield, desc: 'CRUD seniority & roles' },
  { key: 'thresholds', label: 'Ngưỡng & Tham số', icon: Sliders, desc: 'Cấu hình hệ thống' },
  { key: 'effort-profiles', label: 'Effort Profile', icon: BarChart3, desc: 'Tải công việc theo phase' },
  { key: 'general', label: 'Thông tin chung', icon: Settings, desc: 'Tên team, metadata' },
];

const DOMAIN_ICONS = ['🏢', '🏥', '💰', '🛒', '🏦', '🚚', '💊', '🏪', '🎓', '💻', '📦', '📱', '🏭', '🏠', '🍔', '🌐', '⚡', '🎮'];

// ─── Delete Confirm Modal ───────────────────────────────────
function DeleteConfirmModal({ isOpen, title, description, itemLabel, onConfirm, onCancel }: {
  isOpen: boolean; title: string; description: string; itemLabel: string;
  onConfirm: () => void; onCancel: () => void;
}) {
  const { isDark } = useTheme();
  if (!isOpen) return null;
  return createPortal(
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]" onClick={onCancel} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] rounded-2xl shadow-2xl z-[201] overflow-hidden ${isDark ? 'bg-gray-900' : 'bg-white'}`}>
        <div className="p-6 text-center space-y-3">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${isDark ? 'bg-red-900/30' : 'bg-red-50'}`}>
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>
          <h3 className={`text-[16px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{title}</h3>
          <p className={`text-[13px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            Bạn sắp xóa <span style={{ fontWeight: 700, color: '#ef4444' }}>{itemLabel}</span>.
          </p>
          <p className={`text-[12px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{description}</p>
        </div>
        <div className={`px-6 py-4 border-t flex justify-end gap-2 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
          <button onClick={onCancel}
            className={`px-4 py-2.5 rounded-xl text-[12px] border transition-colors ${isDark ? 'border-gray-700 text-gray-400 hover:bg-gray-800' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
            style={{ fontWeight: 600 }}>Hủy bỏ</button>
          <button onClick={onConfirm}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12px] text-white bg-red-500 hover:bg-red-600 shadow-md transition-all"
            style={{ fontWeight: 700 }}>
            <Trash2 className="w-3.5 h-3.5" /> Xác nhận xóa
          </button>
        </div>
      </motion.div>
    </>,
    document.body
  );
}

// ─── Toast ──────────────────────────────────────────────────
function SettingsToast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 2500); return () => clearTimeout(t); }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
      className={`fixed top-20 left-1/2 -translate-x-1/2 z-[210] px-4 py-2.5 rounded-xl shadow-xl border ${document.documentElement.classList.contains('dark') ? 'bg-emerald-900/80 border-emerald-700' : 'bg-emerald-50 border-emerald-200'}`}>
      <div className="flex items-center gap-2">
        <Check className="w-4 h-4 text-emerald-600" />
        <span className="text-emerald-700 text-[12px]" style={{ fontWeight: 600 }}>{message}</span>
      </div>
    </motion.div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Skill Catalog Section ────────────────────────────────
// ════════════════════════════════════════════════════════════
function SkillCatalogSection({ skills, onUpdate, onToast }: { skills: SkillCatalogItem[]; onUpdate: (items: SkillCatalogItem[]) => void; onToast: (m: string) => void }) {
  const { isDark } = useTheme();
  const { baProfiles: defaultBAs } = useAppData();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | Skill['category']>('all');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<Skill['category']>('technical');
  const [newDesc, setNewDesc] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = skills.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'all' || s.category === catFilter;
    return matchSearch && matchCat;
  });
  const catCounts = useMemo(() => ({
    all: skills.length,
    technical: skills.filter(s => s.category === 'technical').length,
    domain: skills.filter(s => s.category === 'domain').length,
    soft: skills.filter(s => s.category === 'soft').length,
  }), [skills]);

  const addSkill = () => {
    if (!newName.trim() || skills.some(s => s.name.toLowerCase() === newName.trim().toLowerCase())) return;
    onUpdate([...skills, { name: newName.trim(), category: newCat, description: newDesc.trim() }].sort((a, b) => a.name.localeCompare(b.name)));
    setNewName(''); setNewDesc(''); setAdding(false);
    onToast(`Đã thêm skill "${newName.trim()}"`);
  };
  const removeSkill = (name: string) => {
    onUpdate(skills.filter(s => s.name !== name));
    setDeleting(null);
    onToast(`Đã xóa skill "${name}"`);
  };
  const updateSkill = (idx: number, updates: Partial<SkillCatalogItem>) => {
    const newList = [...skills]; newList[idx] = { ...newList[idx], ...updates }; onUpdate(newList);
  };

  const catLabel = (c: Skill['category']) => c === 'technical' ? 'Technical' : c === 'soft' ? 'Soft Skill' : 'Domain';
  const catColor = (c: Skill['category']) => c === 'technical' ? { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' } : c === 'soft' ? { bg: '#faf5ff', text: '#7c3aed', border: '#ddd6fe' } : { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Danh mục Kỹ năng</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Khai báo tất cả kỹ năng có thể gán cho BA.</p>
        </div>
        <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all" style={{ background: PRIMARY, fontWeight: 600 }}>
          <Plus className="w-3.5 h-3.5" /> Thêm skill
        </button>
      </div>

      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 border flex-1 max-w-xs focus-within:border-blue-300 transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:bg-gray-800' : 'bg-gray-50 border-gray-200 focus-within:bg-white'}`}>
          <Search className="w-3.5 h-3.5 text-gray-400" />
          <input type="text" placeholder="Tìm kỹ năng..." value={search} onChange={e => setSearch(e.target.value)} className={`bg-transparent outline-none text-[12px] w-full placeholder:text-gray-400 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} />
        </div>
        {(['all', 'technical', 'domain', 'soft'] as const).map(c => (
          <button key={c} onClick={() => setCatFilter(c)}
            className={`px-2.5 py-1.5 rounded-lg text-[10px] border transition-all ${catFilter === c ? 'bg-blue-50 border-blue-200 text-blue-600' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`} style={{ fontWeight: 600 }}>
            {c === 'all' ? 'Tất cả' : catLabel(c as Skill['category'])} ({catCounts[c]})
          </button>
        ))}
      </div>

      <AnimatePresence>
        {adding && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/30'}`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN KỸ NĂNG *</label>
                  <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ví dụ: React, Docker..."
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>LOẠI</label>
                  <div className="flex gap-1.5">
                    {(['technical', 'domain', 'soft'] as const).map(c => (
                      <button key={c} onClick={() => setNewCat(c)}
                        className={`flex-1 py-2 rounded-lg text-[10px] border transition-all ${newCat === c ? 'shadow-sm' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-white border-gray-200 text-gray-500'}`}
                        style={{ fontWeight: newCat === c ? 700 : 500, background: newCat === c ? catColor(c).bg : undefined, borderColor: newCat === c ? catColor(c).border : undefined, color: newCat === c ? catColor(c).text : undefined }}>
                        {catLabel(c)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÔ TẢ (tùy chọn)</label>
                <input type="text" value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Mô tả ngắn..."
                  className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setAdding(false)} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={addSkill} disabled={!newName.trim()} className="px-4 py-1.5 rounded-lg text-[11px] text-white disabled:opacity-40" style={{ background: PRIMARY, fontWeight: 600 }}>Thêm</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-1 max-h-[420px] overflow-y-auto pr-1">
        {filtered.map((skill) => {
          const realIdx = skills.indexOf(skill);
          const col = catColor(skill.category);
          const usedBy = defaultBAs.filter(b => b.skills.some(s => s.name === skill.name)).length;
          const isEdit = editingIdx === realIdx;
          return (
            <motion.div key={skill.name} layout className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${isEdit ? (isDark ? 'border-blue-700 bg-blue-900/20' : 'border-blue-300 bg-blue-50/30') : isDark ? 'border-gray-700 bg-gray-800 hover:bg-gray-700' : 'border-gray-100 bg-white hover:bg-gray-50'}`}>
              <div className="flex-1 min-w-0">
                {isEdit ? (
                  <div className="space-y-2">
                    <input type="text" value={skill.name} onChange={e => updateSkill(realIdx, { name: e.target.value })} className={`w-full px-2 py-1.5 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200'}`} style={{ fontWeight: 600 }} />
                    <div className="flex gap-1.5">
                      {(['technical', 'domain', 'soft'] as const).map(c => (
                        <button key={c} onClick={() => updateSkill(realIdx, { category: c })}
                          className={`px-2 py-1 rounded text-[9px] border transition-all ${skill.category === c ? '' : isDark ? 'bg-gray-800 border-gray-700 text-gray-500' : 'bg-white border-gray-200 text-gray-400'}`}
                          style={skill.category === c ? { background: catColor(c).bg, borderColor: catColor(c).border, color: catColor(c).text, fontWeight: 600 } : { fontWeight: 500 }}>
                          {catLabel(c)}
                        </button>
                      ))}
                    </div>
                    <input type="text" value={skill.description} onChange={e => updateSkill(realIdx, { description: e.target.value })} placeholder="Mô tả..."
                      className={`w-full px-2 py-1 rounded-lg border text-[11px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-400' : 'border-gray-200 text-gray-500'}`} />
                    <button onClick={() => { setEditingIdx(null); onToast(`Đã cập nhật "${skill.name}"`); }} className="text-[10px] px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 border border-blue-200" style={{ fontWeight: 600 }}>Xong</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{skill.name}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full border" style={{ background: col.bg, color: col.text, borderColor: col.border, fontWeight: 600 }}>{catLabel(skill.category)}</span>
                    {skill.description && <span className="text-gray-400 truncate max-w-[200px] text-[10px]">{skill.description}</span>}
                  </div>
                )}
              </div>
              {!isEdit && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-gray-400 text-[10px]" style={{ fontWeight: 500 }}>{usedBy} BA</span>
                  <button onClick={() => setEditingIdx(realIdx)} className="p-1.5 rounded-lg hover:bg-blue-50 transition-all"><Pencil className="w-3 h-3 text-gray-300 hover:text-blue-500" /></button>
                  <button onClick={() => setDeleting(skill.name)} className="p-1.5 rounded-lg hover:bg-red-50 transition-all"><Trash2 className="w-3 h-3 text-gray-300 hover:text-red-500" /></button>
                </div>
              )}
            </motion.div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-8"><GraduationCap className="w-8 h-8 text-gray-200 mx-auto mb-2" /><p className="text-gray-400 text-[11px]">Không tìm thấy kỹ năng</p></div>
        )}
      </div>

      <AnimatePresence>
        {deleting && <DeleteConfirmModal isOpen title="Xóa kỹ năng?" description="Kỹ năng sẽ bị xóa khỏi danh mục. BA đã có skill này sẽ không bị ảnh hưởng." itemLabel={deleting} onConfirm={() => removeSkill(deleting)} onCancel={() => setDeleting(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Domain Catalog Section ───────────────────────────────
// ════════════════════════════════════════════════════════════
function DomainCatalogSection({ domains, onUpdate, onToast }: { domains: DomainCatalogItem[]; onUpdate: (items: DomainCatalogItem[]) => void; onToast: (m: string) => void }) {
  const { isDark } = useTheme();
  const { baProfiles: defaultBAs, projects: defaultProjects } = useAppData();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🏢');
  const [newDesc, setNewDesc] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editData, setEditData] = useState<DomainCatalogItem>({ name: '', description: '', icon: '🏢' });
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = domains.filter(d => d.name.toLowerCase().includes(search.toLowerCase()) || d.description.toLowerCase().includes(search.toLowerCase()));

  const addDomain = () => {
    if (!newName.trim() || domains.some(d => d.name.toLowerCase() === newName.trim().toLowerCase())) return;
    onUpdate([...domains, { name: newName.trim(), description: newDesc.trim(), icon: newIcon }].sort((a, b) => a.name.localeCompare(b.name)));
    setNewName(''); setNewDesc(''); setNewIcon('🏢'); setAdding(false);
    onToast(`Đã thêm domain "${newName.trim()}"`);
  };
  const removeDomain = (name: string) => {
    onUpdate(domains.filter(d => d.name !== name));
    setDeleting(null);
    onToast(`Đã xóa domain "${name}"`);
  };
  const startEdit = (idx: number) => {
    setEditingIdx(idx);
    setEditData({ ...domains[idx] });
  };
  const saveEdit = () => {
    if (editingIdx === null) return;
    const newList = [...domains];
    newList[editingIdx] = { ...editData };
    onUpdate(newList);
    onToast(`Đã cập nhật domain "${editData.name}"`);
    setEditingIdx(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Danh mục Domain</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Ngành nghề chuyên môn. Domain dùng trong Profile BA và Gap Analysis.</p>
        </div>
        <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all" style={{ background: '#059669', fontWeight: 600 }}>
          <Plus className="w-3.5 h-3.5" /> Thêm domain
        </button>
      </div>

      {/* Search */}
      <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 border max-w-xs focus-within:border-emerald-300 transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:bg-gray-800' : 'bg-gray-50 border-gray-200 focus-within:bg-white'}`}>
        <Search className="w-3.5 h-3.5 text-gray-400" />
        <input type="text" placeholder="Tìm domain..." value={search} onChange={e => setSearch(e.target.value)} className={`bg-transparent outline-none text-[12px] w-full placeholder:text-gray-400 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} />
      </div>

      {/* Add form */}
      <AnimatePresence>
        {adding && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-emerald-800 bg-emerald-900/10' : 'border-emerald-200 bg-emerald-50/30'}`}>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN DOMAIN *</label>
                  <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ví dụ: Automotive, Gaming..."
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-emerald-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                </div>
                <div className="w-[120px]">
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>ICON</label>
                  <div className="flex flex-wrap gap-1">
                    {DOMAIN_ICONS.slice(0, 8).map(ic => (
                      <button key={ic} onClick={() => setNewIcon(ic)} className={`w-7 h-7 rounded-lg text-[14px] flex items-center justify-center border transition-all ${newIcon === ic ? 'border-emerald-400 bg-emerald-50' : isDark ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-200 hover:bg-gray-50'}`}>{ic}</button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÔ TẢ (tùy chọn)</label>
                <input type="text" value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Mô tả ngắn về domain..."
                  className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-emerald-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setAdding(false); setNewName(''); setNewDesc(''); setNewIcon('🏢'); }} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={addDomain} disabled={!newName.trim()} className="px-4 py-1.5 rounded-lg text-[11px] text-white disabled:opacity-40" style={{ background: '#059669', fontWeight: 600 }}>Thêm</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Domain list */}
      <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
        {filtered.map((d) => {
          const realIdx = domains.indexOf(d);
          const isEditing = editingIdx === realIdx;
          const usedBy = defaultBAs.filter(b => b.domains.includes(d.name)).length;
          const projCount = defaultProjects.filter(p => p.domain === d.name).length;
          return (
            <motion.div key={d.name} layout className={`p-3 rounded-xl border transition-all ${isEditing ? (isDark ? 'border-emerald-700 bg-emerald-900/20 col-span-2' : 'border-emerald-300 bg-emerald-50/20 col-span-2') : isDark ? 'border-gray-700 bg-gray-800 hover:bg-gray-700' : 'border-gray-100 bg-white hover:bg-gray-50'}`}
              style={isEditing ? { gridColumn: 'span 2' } : undefined}>
              {isEditing ? (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN DOMAIN</label>
                      <input type="text" value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })}
                        className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-emerald-300 ${isDark ? 'border-emerald-800 bg-gray-800 text-gray-200' : 'border-emerald-200 bg-white'}`} style={{ fontWeight: 600 }} />
                    </div>
                    <div className="w-[160px]">
                      <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>ICON</label>
                      <div className="flex flex-wrap gap-1">
                        {DOMAIN_ICONS.map(ic => (
                          <button key={ic} onClick={() => setEditData({ ...editData, icon: ic })}
                            className={`w-7 h-7 rounded-lg text-[14px] flex items-center justify-center border transition-all ${editData.icon === ic ? 'border-emerald-400 bg-emerald-50' : isDark ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-200 hover:bg-gray-50'}`}>{ic}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÔ TẢ</label>
                    <input type="text" value={editData.description} onChange={e => setEditData({ ...editData, description: e.target.value })} placeholder="Mô tả ngắn..."
                      className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-emerald-300 ${isDark ? 'border-emerald-800 bg-gray-800 text-gray-400' : 'border-emerald-200 bg-white text-gray-500'}`} style={{ fontWeight: 500 }} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingIdx(null)} className={`px-3 py-1.5 rounded-lg text-[10px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                    <button onClick={saveEdit} className="px-3 py-1.5 rounded-lg text-[10px] text-white" style={{ background: '#059669', fontWeight: 600 }}>Lưu</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 group">
                  <span className="text-[20px] shrink-0">{d.icon}</span>
                  <div className="flex-1 min-w-0">
                    <span className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{d.name}</span>
                    {d.description && <p className="text-gray-400 truncate text-[10px] mt-0.5">{d.description}</p>}
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-gray-400 text-[9px]">{usedBy} BA</span>
                      <span className="text-gray-300 text-[9px]">•</span>
                      <span className="text-gray-400 text-[9px]">{projCount} dự án</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => startEdit(realIdx)} className={`p-1.5 rounded-lg transition-all ${isDark ? 'hover:bg-gray-600' : 'hover:bg-blue-50'}`}><Pencil className="w-3 h-3 text-gray-300 hover:text-blue-500" /></button>
                    <button onClick={() => setDeleting(d.name)} className={`p-1.5 rounded-lg transition-all ${isDark ? 'hover:bg-gray-600' : 'hover:bg-red-50'}`}><Trash2 className="w-3 h-3 text-gray-300 hover:text-red-500" /></button>
                  </div>
                </div>
              )}
            </motion.div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-2 text-center py-8"><Globe className="w-8 h-8 text-gray-200 mx-auto mb-2" /><p className="text-gray-400 text-[11px]">Không tìm thấy domain</p></div>
        )}
      </div>
      <AnimatePresence>
        {deleting && <DeleteConfirmModal isOpen title="Xóa domain?" description="Domain sẽ bị xóa khỏi danh mục hệ thống." itemLabel={deleting} onConfirm={() => removeDomain(deleting)} onCancel={() => setDeleting(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Project Management Section (CRUD) ────────────────────
// ════════════════════════════════════════════════════════════
const PROJECT_STATUSES: Project['status'][] = ['Planning', 'In Progress', 'UAT', 'Completed', 'On Hold'];

function ProjectSection({ projectList, onUpdate, onToast }: { projectList: Project[]; onUpdate: (p: Project[]) => void; onToast: (m: string) => void }) {
  const { isDark } = useTheme();
  const { baProfiles: defaultBAs, skillCatalog, domainCatalog, effortProfiles } = useAppData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Project['status']>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deletingProj, setDeletingProj] = useState<Project | null>(null);

  // Add form state
  const [newName, setNewName] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newStatus, setNewStatus] = useState<Project['status']>('Planning');
  const [newSkillsArr, setNewSkillsArr] = useState<string[]>([]);
  const [newStartDate, setNewStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newEndDate, setNewEndDate] = useState(new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0]);

  const filteredProjects = useMemo(() => {
    return projectList.filter(p => {
      const matchSearch = search === '' || p.name.toLowerCase().includes(search.toLowerCase()) || p.client.toLowerCase().includes(search.toLowerCase()) || p.domain.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [projectList, search, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: projectList.length };
    PROJECT_STATUSES.forEach(s => { counts[s] = projectList.filter(p => p.status === s).length; });
    return counts;
  }, [projectList]);

  // Edit state
  const [editData, setEditData] = useState<Partial<Project>>({});

  const statusColor = (s: Project['status']) => {
    if (s === 'In Progress') return { bg: '#f0fdf4', text: '#059669', border: '#a7f3d0' };
    if (s === 'UAT') return { bg: '#fffbeb', text: '#d97706', border: '#fde68a' };
    if (s === 'Planning') return { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' };
    if (s === 'Completed') return { bg: '#f9fafb', text: '#6b7280', border: '#e5e7eb' };
    return { bg: '#fef2f2', text: '#ef4444', border: '#fecaca' };
  };

  const handleAdd = () => {
    if (!newName.trim()) return;
    const start = newStartDate;
    const end = newEndDate;
    // Auto-distribute 4 phases across the date range
    const startMs = new Date(start).getTime();
    const endMs = new Date(end).getTime();
    const span = endMs - startMs;
    const d = (frac: number) => new Date(startMs + span * frac).toISOString().split('T')[0];
    const newProj: Project = {
      id: `proj-new-${Date.now()}`,
      name: newName.trim(),
      client: newClient.trim() || 'N/A',
      domain: newDomain.trim() || 'General',
      status: newStatus,
      startDate: start,
      endDate: end,
      currentPhase: 'Analysis',
      assignedBAs: [],
      requiredSkills: newSkillsArr,
      phases: (() => {
        // Default workloadPercent from effort profiles; fall back to sensible hardcoded values
        const effortMap = Object.fromEntries(effortProfiles.map(p => [p.phase, Math.round((p.min + p.max) / 2)]));
        return [
          { name: 'Analysis',    startDate: d(0),    endDate: d(0.35), workloadPercent: effortMap['Analysis']    ?? 90, status: 'Upcoming' as const },
          { name: 'Development', startDate: d(0.36), endDate: d(0.70), workloadPercent: effortMap['Development'] ?? 25, status: 'Upcoming' as const },
          { name: 'UAT',         startDate: d(0.71), endDate: d(0.90), workloadPercent: effortMap['UAT']         ?? 80, status: 'Upcoming' as const },
          { name: 'Handover',    startDate: d(0.91), endDate: d(1),    workloadPercent: effortMap['Handover']    ?? 67, status: 'Upcoming' as const },
        ];
      })(),
      bugsReduced: 0,
      roi: 0,
    };
    onUpdate([...projectList, newProj]);
    setNewName(''); setNewClient(''); setNewDomain(''); setNewSkillsArr([]); setNewStatus('Planning');
    setNewStartDate(new Date().toISOString().split('T')[0]);
    setNewEndDate(new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0]);
    setAdding(false);
    onToast(`Đã thêm dự án "${newProj.name}"`);
  };

  const startEdit = (proj: Project) => {
    setEditData({ name: proj.name, client: proj.client, domain: proj.domain, status: proj.status, requiredSkills: proj.requiredSkills, startDate: proj.startDate, endDate: proj.endDate, currentPhase: proj.currentPhase });
    setEditingId(proj.id);
    setExpandedId(proj.id);
  };

  const saveEdit = (projId: string) => {
    onUpdate(projectList.map(p => p.id === projId ? { ...p, ...editData, requiredSkills: editData.requiredSkills || p.requiredSkills } : p));
    setEditingId(null); setEditData({});
    onToast('Đã cập nhật dự án');
  };

  const deleteProject = (proj: Project) => {
    onUpdate(projectList.filter(p => p.id !== proj.id));
    setDeletingProj(null);
    onToast(`Đã xóa dự án "${proj.name}"`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Quản lý Dự án</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Thêm, sửa, xóa dự án. Dữ liệu ảnh hưởng Gap Analysis & Allocation.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] px-2 py-1 rounded-full border ${isDark ? 'text-gray-400 bg-gray-800 border-gray-700' : 'text-gray-400 bg-gray-50 border-gray-200'}`} style={{ fontWeight: 600 }}>{projectList.length} dự án</span>
          <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all" style={{ background: PRIMARY, fontWeight: 600 }}>
            <Plus className="w-3.5 h-3.5" /> Thêm dự án
          </button>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 border flex-1 min-w-[180px] max-w-xs focus-within:border-blue-300 transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:bg-gray-800' : 'bg-gray-50 border-gray-200 focus-within:bg-white'}`}>
          <Search className="w-3.5 h-3.5 text-gray-400" />
          <input type="text" placeholder="Tìm dự án, client, domain..." value={search} onChange={e => setSearch(e.target.value)} className={`bg-transparent outline-none text-[12px] w-full placeholder:text-gray-400 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} />
        </div>
        {(['all', ...PROJECT_STATUSES] as const).map(s => (
          <button key={s} onClick={() => setStatusFilter(s as typeof statusFilter)}
            className={`px-2 py-1.5 rounded-lg text-[10px] border transition-all ${statusFilter === s ? (isDark ? 'bg-blue-900/30 border-blue-700 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600') : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`} style={{ fontWeight: 600 }}>
            {s === 'all' ? 'Tất cả' : s === 'In Progress' ? 'Active' : s} ({statusCounts[s] || 0})
          </button>
        ))}
      </div>

      {/* Add form */}
      <AnimatePresence>
        {adding && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/30'}`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN DỰ ÁN *</label>
                  <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ví dụ: SmartPay App..."
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>KHÁCH HÀNG</label>
                  <input type="text" value={newClient} onChange={e => setNewClient(e.target.value)} placeholder="Tên công ty..."
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>DOMAIN</label>
                  <select value={newDomain} onChange={e => setNewDomain(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`}>
                    <option value="">-- Chọn domain --</option>
                    {domainCatalog.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TRẠNG THÁI</label>
                  <div className="flex gap-1">
                    {PROJECT_STATUSES.map(s => {
                      const sc = statusColor(s);
                      return (
                        <button key={s} onClick={() => setNewStatus(s)} className={`flex-1 py-1.5 rounded-lg text-[9px] border transition-all ${newStatus === s ? 'shadow-sm' : isDark ? 'bg-gray-800 border-gray-700 text-gray-500' : 'bg-white border-gray-200 text-gray-400'}`}
                          style={newStatus === s ? { background: sc.bg, borderColor: sc.border, color: sc.text, fontWeight: 700 } : { fontWeight: 500 }}>
                          {s === 'In Progress' ? 'Active' : s}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>NGÀY BẮT ĐẦU</label>
                  <input type="date" value={newStartDate} onChange={e => setNewStartDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>NGÀY KẾT THÚC</label>
                  <input type="date" value={newEndDate} onChange={e => setNewEndDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                </div>
              </div>
              <div>
                <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>REQUIRED SKILLS</label>
                <div className={`flex flex-wrap gap-1.5 mb-2 min-h-[28px] p-2 rounded-lg border ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-gray-50'}`}>
                  {newSkillsArr.map(sk => (
                    <span key={sk} className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200" style={{ fontWeight: 600 }}>
                      {sk}
                      <button type="button" onClick={() => setNewSkillsArr(prev => prev.filter(s => s !== sk))} className="hover:text-red-500 ml-0.5">×</button>
                    </span>
                  ))}
                  {newSkillsArr.length === 0 && <span className="text-[10px] text-gray-400">Chưa chọn skill nào</span>}
                </div>
                <select onChange={e => { if (e.target.value && !newSkillsArr.includes(e.target.value)) { setNewSkillsArr(prev => [...prev, e.target.value]); } e.target.value = ''; }}
                  className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`}>
                  <option value="">+ Thêm skill từ catalog...</option>
                  {skillCatalog.filter(s => !newSkillsArr.includes(s.name)).map(s => <option key={s.name} value={s.name}>{s.name} ({s.category})</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setAdding(false)} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={handleAdd} disabled={!newName.trim()} className="px-4 py-1.5 rounded-lg text-[11px] text-white disabled:opacity-40" style={{ background: PRIMARY, fontWeight: 600 }}>Tạo dự án</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Project list */}
      <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
        {filteredProjects.map(proj => {
          const isExpanded = expandedId === proj.id;
          const isEditing = editingId === proj.id;
          const sc = statusColor(proj.status);
          const assignedBAs = proj.assignedBAs.map(id => defaultBAs.find(b => b.id === id)).filter(Boolean) as BAProfile[];
          return (
            <div key={proj.id} className={`border rounded-xl overflow-hidden ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-100 bg-white'}`}>
              <div className={`flex items-center gap-3 p-3.5 transition-colors ${isDark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50/50'}`}>
                <button onClick={() => setExpandedId(isExpanded ? null : proj.id)} className="flex items-center gap-3 flex-1 text-left min-w-0">
                  <Briefcase className="w-4 h-4 shrink-0" style={{ color: PRIMARY }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-[12px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{proj.name}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full border shrink-0" style={{ background: sc.bg, color: sc.text, borderColor: sc.border, fontWeight: 600 }}>{proj.status}</span>
                    </div>
                    <p className={`mt-0.5 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{proj.client} • {proj.domain} • {assignedBAs.length} BA</p>
                  </div>
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-300 shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => isEditing ? saveEdit(proj.id) : startEdit(proj)} className={`p-1.5 rounded-lg transition-all ${isEditing ? 'bg-emerald-50 hover:bg-emerald-100' : 'hover:bg-blue-50'}`} title={isEditing ? 'Lưu' : 'Sửa'}>
                    {isEditing ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Pencil className="w-3.5 h-3.5 text-gray-400 hover:text-blue-500" />}
                  </button>
                  <button onClick={() => setDeletingProj(proj)} className="p-1.5 rounded-lg hover:bg-red-50 transition-all" title="Xóa">
                    <Trash2 className="w-3.5 h-3.5 text-gray-400 hover:text-red-500" />
                  </button>
                </div>
              </div>
              <AnimatePresence>
                {isExpanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className={`px-4 pb-4 space-y-3 border-t pt-3 ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN DỰ ÁN</label>
                              <input type="text" value={editData.name || ''} onChange={e => setEditData({ ...editData, name: e.target.value })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`} style={{ fontWeight: 600 }} />
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>KHÁCH HÀNG</label>
                              <input type="text" value={editData.client || ''} onChange={e => setEditData({ ...editData, client: e.target.value })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`} style={{ fontWeight: 500 }} />
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>DOMAIN</label>
                              <select value={editData.domain || ''} onChange={e => setEditData({ ...editData, domain: e.target.value })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`}>
                                <option value="">-- Chọn domain --</option>
                                {domainCatalog.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TRẠNG THÁI</label>
                              <div className="flex gap-1">
                                {PROJECT_STATUSES.map(s => {
                                  const ssc = statusColor(s);
                                  return (
                                    <button key={s} onClick={() => setEditData({ ...editData, status: s })}
                                      className={`flex-1 py-1.5 rounded-lg text-[8px] border transition-all ${editData.status === s ? 'shadow-sm' : isDark ? 'bg-gray-800 border-gray-700 text-gray-500' : 'bg-white border-gray-200 text-gray-400'}`}
                                      style={editData.status === s ? { background: ssc.bg, borderColor: ssc.border, color: ssc.text, fontWeight: 700 } : { fontWeight: 500 }}>
                                      {s === 'In Progress' ? 'Active' : s}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>NGÀY BẮT ĐẦU</label>
                              <input type="date" value={editData.startDate || ''} onChange={e => setEditData({ ...editData, startDate: e.target.value })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`} />
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>NGÀY KẾT THÚC</label>
                              <input type="date" value={editData.endDate || ''} onChange={e => setEditData({ ...editData, endDate: e.target.value })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`} />
                            </div>
                            <div>
                              <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>PHASE HIỆN TẠI</label>
                              <select value={editData.currentPhase || ''} onChange={e => setEditData({ ...editData, currentPhase: e.target.value as Project['currentPhase'] })}
                                className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`}>
                                {(['Analysis', 'Development', 'UAT', 'Handover'] as const).map(p => <option key={p} value={p}>{p}</option>)}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>REQUIRED SKILLS</label>
                            <div className={`flex flex-wrap gap-1.5 mb-2 min-h-[28px] p-2 rounded-lg border ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/20'}`}>
                              {(editData.requiredSkills || []).map(sk => (
                                <span key={sk} className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200" style={{ fontWeight: 600 }}>
                                  {sk}
                                  <button type="button" onClick={() => setEditData({ ...editData, requiredSkills: (editData.requiredSkills || []).filter(s => s !== sk) })} className="hover:text-red-500 ml-0.5">×</button>
                                </span>
                              ))}
                              {(editData.requiredSkills || []).length === 0 && <span className="text-[10px] text-gray-400">Chưa có skill</span>}
                            </div>
                            <select onChange={e => { if (e.target.value && !(editData.requiredSkills || []).includes(e.target.value)) { setEditData({ ...editData, requiredSkills: [...(editData.requiredSkills || []), e.target.value] }); } e.target.value = ''; }}
                              className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-blue-800 bg-blue-900/10 text-gray-200' : 'border-blue-200 bg-blue-50/30'}`}>
                              <option value="">+ Thêm skill từ catalog...</option>
                              {skillCatalog.filter(s => !(editData.requiredSkills || []).includes(s.name)).map(s => <option key={s.name} value={s.name}>{s.name} ({s.category})</option>)}
                            </select>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button onClick={() => { setEditingId(null); setEditData({}); }} className="px-3 py-1.5 rounded-lg text-[11px] text-gray-500 hover:bg-gray-100" style={{ fontWeight: 500 }}>Hủy</button>
                            <button onClick={() => saveEdit(proj.id)} className="px-4 py-1.5 rounded-lg text-[11px] text-white" style={{ background: PRIMARY, fontWeight: 600 }}>Lưu</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-3 gap-2">
                            {[{ label: 'Bắt đầu', value: proj.startDate }, { label: 'Kết thúc', value: proj.endDate }, { label: 'Phase', value: proj.currentPhase }].map(item => (
                              <div key={item.label} className={`p-2 rounded-lg border ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                                <p className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>{item.label}</p>
                                <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{item.value}</p>
                              </div>
                            ))}
                          </div>
                          <div>
                            <p className="text-gray-400 mb-1.5 text-[10px]" style={{ fontWeight: 600 }}>REQUIRED SKILLS</p>
                            <div className="flex flex-wrap gap-1.5">
                              {proj.requiredSkills.map(sk => <span key={sk} className="text-[10px] px-2 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100" style={{ fontWeight: 500 }}>{sk}</span>)}
                              {proj.requiredSkills.length === 0 && <span className="text-gray-400 text-[10px]">Chưa khai báo</span>}
                            </div>
                          </div>
                          <div>
                            <p className="text-gray-400 mb-1.5 text-[10px]" style={{ fontWeight: 600 }}>ASSIGNED BAs ({assignedBAs.length})</p>
                            <div className="flex flex-wrap gap-1.5">
                              {assignedBAs.map(ba => (
                                <span key={ba.id} className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-full border ${isDark ? 'bg-gray-900 border-gray-700 text-gray-300' : 'bg-gray-50 border-gray-200'}`} style={{ fontWeight: 500 }}>
                                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[7px]" style={{ background: ba.avatar, fontWeight: 700 }}>{ba.name.split(' ').pop()?.[0]}</span>
                                  {ba.name.split(' ').slice(-2).join(' ')}
                                </span>
                              ))}
                              {assignedBAs.length === 0 && <span className="text-gray-400 text-[10px]">Chưa assign</span>}
                            </div>
                          </div>
                          <div className={`flex gap-3 pt-2 border-t ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-100 text-center flex-1">
                              <p className="text-emerald-600 text-[14px]" style={{ fontWeight: 800 }}>{proj.bugsReduced}%</p>
                              <p className="text-emerald-500 text-[8px]" style={{ fontWeight: 500 }}>Bug Reduced</p>
                            </div>
                            <div className="p-2 rounded-lg bg-blue-50 border border-blue-100 text-center flex-1">
                              <p className="text-blue-600 text-[14px]" style={{ fontWeight: 800 }}>{proj.roi}%</p>
                              <p className="text-blue-500 text-[8px]" style={{ fontWeight: 500 }}>ROI</p>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
        {filteredProjects.length === 0 && (
          <div className="text-center py-8"><Briefcase className="w-8 h-8 text-gray-200 mx-auto mb-2" /><p className="text-gray-400 text-[11px]">{projectList.length === 0 ? 'Chưa có dự án nào' : 'Không tìm thấy dự án phù hợp'}</p></div>
        )}
      </div>

      <AnimatePresence>
        {deletingProj && <DeleteConfirmModal isOpen title="Xóa dự án?" description="Dự án sẽ bị xóa khỏi hệ thống. BA đã assign sẽ được giải phóng." itemLabel={deletingProj.name} onConfirm={() => deleteProject(deletingProj)} onCancel={() => setDeletingProj(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── BA Roster Section (CRUD) ─────────────────────────────
// ════════════════════════════════════════════════════════════
function BARosterSection({ baList, onUpdate, onToast }: { baList: BAProfile[]; onUpdate: (list: BAProfile[]) => void; onToast: (m: string) => void }) {
  const { isDark } = useTheme();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingBA, setDeletingBA] = useState<BAProfile | null>(null);

  // Add form
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Business Analyst');
  const [newSeniority, setNewSeniority] = useState<BAProfile['seniority']>('Mid');

  // Edit state
  const [editData, setEditData] = useState<{ name: string; role: string; seniority: BAProfile['seniority']; onLeave: boolean }>({ name: '', role: '', seniority: 'Mid', onLeave: false });

  const filtered = baList.filter(b => b.name.toLowerCase().includes(search.toLowerCase()) || b.role.toLowerCase().includes(search.toLowerCase()));

  const handleAdd = () => {
    if (!newName.trim()) return;
    const newBA: BAProfile = {
      id: `ba-new-${Date.now()}`, name: newName.trim(), avatar: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      role: newRole, seniority: newSeniority,
      skills: [{ name: 'SQL', level: 2, category: 'technical' }, { name: 'Communication', level: 3, category: 'soft' }],
      domains: [], utilizationRate: 0, currentProjects: [], netCapacity: 40, totalCapacity: 40, onLeave: false,
      joinDate: new Date().toISOString().split('T')[0],
    };
    onUpdate([...baList, newBA]);
    setNewName(''); setNewRole('Business Analyst'); setNewSeniority('Mid'); setAdding(false);
    onToast(`Đã thêm BA "${newBA.name}"`);
  };

  const startEdit = (ba: BAProfile) => {
    setEditData({ name: ba.name, role: ba.role, seniority: ba.seniority, onLeave: ba.onLeave });
    setEditingId(ba.id);
  };

  const saveEdit = (baId: string) => {
    onUpdate(baList.map(b => b.id === baId ? { ...b, name: editData.name, role: editData.role, seniority: editData.seniority, onLeave: editData.onLeave } : b));
    setEditingId(null);
    onToast('Đã cập nhật BA');
  };

  const deleteBA = (ba: BAProfile) => {
    onUpdate(baList.filter(b => b.id !== ba.id));
    setDeletingBA(null);
    onToast(`Đã xóa BA "${ba.name}"`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Danh sách BA</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Thêm, sửa, xóa nhân sự BA. Chỉnh skill chi tiết tại module Năng lực.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] px-2 py-1 rounded-full border ${isDark ? 'text-gray-400 bg-gray-800 border-gray-700' : 'text-gray-400 bg-gray-50 border-gray-200'}`} style={{ fontWeight: 600 }}>{baList.length} BA</span>
          <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all" style={{ background: PRIMARY, fontWeight: 600 }}>
            <UserPlus className="w-3.5 h-3.5" /> Thêm BA
          </button>
        </div>
      </div>

      {/* Search */}
      <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 border max-w-xs focus-within:border-blue-300 transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:bg-gray-800' : 'bg-gray-50 border-gray-200 focus-within:bg-white'}`}>
        <Search className="w-3.5 h-3.5 text-gray-400" />
        <input type="text" placeholder="Tìm BA..." value={search} onChange={e => setSearch(e.target.value)} className={`bg-transparent outline-none text-[12px] w-full placeholder:text-gray-400 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} />
      </div>

      {/* Add form */}
      <AnimatePresence>
        {adding && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/30'}`}>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>HỌ VÀ TÊN *</label>
                  <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nguyen Van X..."
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>VAI TRÒ</label>
                  <input type="text" value={newRole} onChange={e => setNewRole(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>CẤP BẬC</label>
                  <div className="flex gap-1">
                    {SENIORITY_LIST.map(s => (
                      <button key={s} onClick={() => setNewSeniority(s)} className={`flex-1 py-2 rounded-lg text-[10px] border transition-all ${newSeniority === s ? 'shadow-sm' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-white border-gray-200 text-gray-500'}`}
                        style={{ fontWeight: newSeniority === s ? 700 : 500, background: newSeniority === s ? `${SENIORITY_COLORS[s]}15` : undefined, borderColor: newSeniority === s ? SENIORITY_COLORS[s] : undefined, color: newSeniority === s ? SENIORITY_COLORS[s] : undefined }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className={`p-3 rounded-xl text-[10px] ${isDark ? 'text-gray-400 bg-gray-900' : 'text-gray-400 bg-gray-50'}`}>💡 BA mới sẽ có skill cơ bản (SQL, Communication). Chỉnh sửa chi tiết sau qua module Năng lực.</p>
              <div className="flex justify-end gap-2">
                <button onClick={() => setAdding(false)} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={handleAdd} disabled={!newName.trim()} className="px-4 py-1.5 rounded-lg text-[11px] text-white disabled:opacity-40" style={{ background: PRIMARY, fontWeight: 600 }}>Tạo BA</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BA list */}
      <div className="grid grid-cols-1 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
        {filtered.map(ba => {
          const isEditing = editingId === ba.id;
          const avgSkill = ba.skills.length > 0 ? (ba.skills.reduce((a, s) => a + s.level, 0) / ba.skills.length).toFixed(1) : '0';
          return (
            <div key={ba.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${isEditing ? (isDark ? 'border-blue-700 bg-blue-900/20' : 'border-blue-300 bg-blue-50/20') : isDark ? 'border-gray-700 bg-gray-800 hover:bg-gray-700' : 'border-gray-100 bg-white hover:bg-gray-50'}`}>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] shrink-0"
                style={{ background: ba.avatar, fontWeight: 700 }}>{ba.name.split(' ').map(w => w[0]).slice(-2).join('')}</div>

              {isEditing ? (
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input type="text" value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })}
                      className={`px-2 py-1.5 rounded-lg border text-[12px] outline-none ${isDark ? 'border-blue-800 bg-gray-800 text-gray-200' : 'border-blue-200 bg-white'}`} style={{ fontWeight: 600 }} />
                    <input type="text" value={editData.role} onChange={e => setEditData({ ...editData, role: e.target.value })}
                      className={`px-2 py-1.5 rounded-lg border text-[12px] outline-none ${isDark ? 'border-blue-800 bg-gray-800 text-gray-200' : 'border-blue-200 bg-white'}`} style={{ fontWeight: 500 }} />
                    <div className="flex gap-0.5">
                      {SENIORITY_LIST.map(s => (
                        <button key={s} onClick={() => setEditData({ ...editData, seniority: s })}
                          className={`flex-1 py-1 rounded text-[8px] border transition-all ${editData.seniority === s ? '' : isDark ? 'bg-gray-800 border-gray-700 text-gray-500' : 'bg-white border-gray-200 text-gray-400'}`}
                          style={editData.seniority === s ? { background: `${SENIORITY_COLORS[s]}15`, borderColor: SENIORITY_COLORS[s], color: SENIORITY_COLORS[s], fontWeight: 700 } : { fontWeight: 500 }}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={editData.onLeave} onChange={e => setEditData({ ...editData, onLeave: e.target.checked })} className="rounded" />
                      <span className="text-gray-500 text-[10px]" style={{ fontWeight: 500 }}>Đang nghỉ phép</span>
                    </label>
                    <div className="flex gap-1.5">
                      <button onClick={() => setEditingId(null)} className="px-2.5 py-1 rounded-lg text-[10px] text-gray-500 hover:bg-gray-100" style={{ fontWeight: 500 }}>Hủy</button>
                      <button onClick={() => saveEdit(ba.id)} className="px-3 py-1 rounded-lg text-[10px] text-white" style={{ background: PRIMARY, fontWeight: 600 }}>Lưu</button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{ba.name}</span>
                      {ba.onLeave && <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700" style={{ fontWeight: 600 }}>Nghỉ phép</span>}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: `${SENIORITY_COLORS[ba.seniority]}12`, color: SENIORITY_COLORS[ba.seniority], fontWeight: 600 }}>{ba.seniority}</span>
                      <span className="text-gray-400 text-[9px]">{ba.role}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-center"><p className="text-[12px]" style={{ fontWeight: 700, color: '#8b5cf6' }}>{avgSkill}</p><p className="text-gray-400 text-[8px]">Avg</p></div>
                    <div className="text-center"><p className="text-[12px]" style={{ fontWeight: 700, color: ba.utilizationRate > 85 ? '#ef4444' : ba.utilizationRate >= 40 ? '#059669' : '#d97706' }}>{ba.utilizationRate}%</p><p className="text-gray-400 text-[8px]">Util</p></div>
                    <button onClick={() => startEdit(ba)} className="p-1.5 rounded-lg hover:bg-blue-50 transition-all"><Pencil className="w-3.5 h-3.5 text-gray-400 hover:text-blue-500" /></button>
                    <button onClick={() => setDeletingBA(ba)} className="p-1.5 rounded-lg hover:bg-red-50 transition-all"><Trash2 className="w-3.5 h-3.5 text-gray-400 hover:text-red-500" /></button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className={`flex items-center gap-3 p-3 rounded-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
        <Database className="w-4 h-4 text-gray-400" />
        <div className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
          <p style={{ fontWeight: 600 }}>Tổng: {baList.length} BA • {baList.filter(b => !b.onLeave).length} active • {baList.filter(b => b.onLeave).length} nghỉ phép</p>
          <p className={`mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Seniority: {SENIORITY_LIST.map(s => `${s}: ${baList.filter(b => b.seniority === s).length}`).join(' • ')}</p>
        </div>
      </div>

      <AnimatePresence>
        {deletingBA && <DeleteConfirmModal isOpen title="Xóa BA?" description="BA sẽ bị xóa khỏi danh sách hệ thống. Hành động không thể hoàn tác trong session này." itemLabel={deletingBA.name} onConfirm={() => deleteBA(deletingBA)} onCancel={() => setDeletingBA(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Seniority & Roles Section (CRUD) ─────────────────────
// ════════════════════════════════════════════════════════════
const LEVEL_COLORS = ['#06b6d4', '#8b5cf6', '#3b82f6', '#f97316', '#ec4899', '#22c55e', '#ef4444', '#eab308'];

function SenioritySection({ seniorityList, onUpdateSeniority, roleList, onUpdateRoles, baList, onToast }: {
  seniorityList: SeniorityItem[]; onUpdateSeniority: (list: SeniorityItem[]) => void;
  roleList: RoleItem[]; onUpdateRoles: (list: RoleItem[]) => void;
  baList: BAProfile[]; onToast: (m: string) => void;
}) {
  const { isDark } = useTheme();
  const [addingSeniority, setAddingSeniority] = useState(false);
  const [newSenName, setNewSenName] = useState('');
  const [newSenDesc, setNewSenDesc] = useState('');
  const [newSenYears, setNewSenYears] = useState(0);
  const [editingSenIdx, setEditingSenIdx] = useState<number | null>(null);
  const [editSenData, setEditSenData] = useState<SeniorityItem>({ name: '', color: '', desc: '', minYears: 0 });
  const [deletingSen, setDeletingSen] = useState<SeniorityItem | null>(null);

  const [addingRole, setAddingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [deletingRole, setDeletingRole] = useState<string | null>(null);

  const handleAddSeniority = () => {
    if (!newSenName.trim() || seniorityList.some(s => s.name.toLowerCase() === newSenName.trim().toLowerCase())) return;
    const color = LEVEL_COLORS[seniorityList.length % LEVEL_COLORS.length];
    onUpdateSeniority([...seniorityList, { name: newSenName.trim(), color, desc: newSenDesc.trim(), minYears: newSenYears }]);
    setNewSenName(''); setNewSenDesc(''); setNewSenYears(0); setAddingSeniority(false);
    onToast(`Đã thêm cấp bậc "${newSenName.trim()}"`);
  };

  const startEditSeniority = (idx: number) => {
    setEditingSenIdx(idx);
    setEditSenData({ ...seniorityList[idx] });
  };

  const saveEditSeniority = () => {
    if (editingSenIdx === null) return;
    const newList = [...seniorityList];
    newList[editingSenIdx] = editSenData;
    onUpdateSeniority(newList);
    setEditingSenIdx(null);
    onToast(`Đã cập nhật "${editSenData.name}"`);
  };

  const deleteSeniority = (item: SeniorityItem) => {
    const usedByBAs = baList.filter(b => b.seniority === item.name);
    if (usedByBAs.length > 0) {
      setDeletingSen(null);
      onToast(`Không thể xóa "${item.name}" — đang được dùng bởi ${usedByBAs.length} BA`);
      return;
    }
    onUpdateSeniority(seniorityList.filter(s => s.name !== item.name));
    setDeletingSen(null);
    onToast(`Đã xóa cấp bậc "${item.name}"`);
  };

  const addRole = () => {
    if (!newRoleName.trim() || roleList.some(r => r.name.toLowerCase() === newRoleName.trim().toLowerCase())) return;
    onUpdateRoles([...roleList, { name: newRoleName.trim() }].sort((a, b) => a.name.localeCompare(b.name)));
    setNewRoleName(''); setAddingRole(false);
    onToast(`Đã thêm vai trò "${newRoleName.trim()}"`);
  };

  const removeRole = (name: string) => {
    onUpdateRoles(roleList.filter(r => r.name !== name));
    setDeletingRole(null);
    onToast(`Đã xóa vai trò "${name}"`);
  };

  return (
    <div className="space-y-6">
      {/* ─── Seniority Levels ────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Cấp bậc Seniority</h3>
            <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Ảnh hưởng đến đánh giá năng lực và phân bổ.</p>
          </div>
          <button onClick={() => setAddingSeniority(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all" style={{ background: PRIMARY, fontWeight: 600 }}>
            <Plus className="w-3.5 h-3.5" /> Thêm cấp bậc
          </button>
        </div>

        <AnimatePresence>
          {addingSeniority && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-3">
              <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/30'}`}>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN CẤP BẬC *</label>
                    <input type="text" value={newSenName} onChange={e => setNewSenName(e.target.value)} placeholder="Ví dụ: Principal..."
                      className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                  </div>
                  <div>
                    <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÔ TẢ</label>
                    <input type="text" value={newSenDesc} onChange={e => setNewSenDesc(e.target.value)} placeholder="Trách nhiệm..."
                      className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
                  </div>
                  <div>
                    <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>SỐ NĂM TỐI THIỂU</label>
                    <input type="number" min={0} value={newSenYears} onChange={e => setNewSenYears(Number(e.target.value))}
                      className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setAddingSeniority(false)} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                  <button onClick={handleAddSeniority} disabled={!newSenName.trim()} className="px-4 py-1.5 rounded-lg text-[11px] text-white disabled:opacity-40" style={{ background: PRIMARY, fontWeight: 600 }}>Thêm</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          {seniorityList.map((level, idx) => {
            const isEditing = editingSenIdx === idx;
            const count = baList.filter(b => b.seniority === level.name).length;
            return (
              <div key={level.name + idx} className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${isEditing ? (isDark ? 'border-blue-700 bg-blue-900/20' : 'border-blue-300 bg-blue-50/20') : isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-100 bg-white'}`}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-[12px] shrink-0" style={{ background: level.color, fontWeight: 800 }}>
                  {level.name[0]}
                </div>
                {isEditing ? (
                  <div className="flex-1 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <input type="text" value={editSenData.name} onChange={e => setEditSenData({ ...editSenData, name: e.target.value })}
                        className={`px-2 py-1.5 rounded-lg border text-[12px] outline-none ${isDark ? 'border-blue-800 bg-gray-800 text-gray-200' : 'border-blue-200 bg-white'}`} style={{ fontWeight: 600 }} />
                      <input type="text" value={editSenData.desc} onChange={e => setEditSenData({ ...editSenData, desc: e.target.value })} placeholder="Mô tả..."
                        className={`px-2 py-1.5 rounded-lg border text-[11px] outline-none ${isDark ? 'border-blue-800 bg-gray-800 text-gray-400' : 'border-blue-200 bg-white text-gray-500'}`} />
                      <input type="number" min={0} value={editSenData.minYears} onChange={e => setEditSenData({ ...editSenData, minYears: Number(e.target.value) })}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] outline-none ${isDark ? 'border-blue-800 bg-gray-800 text-gray-200' : 'border-blue-200 bg-white'}`} />
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button onClick={() => setEditingSenIdx(null)} className="px-2.5 py-1 rounded-lg text-[10px] text-gray-500 hover:bg-gray-100" style={{ fontWeight: 500 }}>Hủy</button>
                      <button onClick={saveEditSeniority} className="px-3 py-1 rounded-lg text-[10px] text-white" style={{ background: PRIMARY, fontWeight: 600 }}>Lưu</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[13px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{level.name}</span>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full ${isDark ? 'text-gray-400 bg-gray-700' : 'text-gray-500 bg-gray-100'}`} style={{ fontWeight: 600 }}>{count} BA</span>
                    </div>
                    <p className="text-gray-400 mt-0.5 text-[11px]">{level.desc}</p>
                    <p className="text-gray-300 mt-0.5 text-[10px]">Tối thiểu: {level.minYears > 0 ? `${level.minYears} năm` : 'Mới ra trường'}</p>
                  </div>
                )}
                {!isEditing && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => startEditSeniority(idx)} className="p-1.5 rounded-lg hover:bg-blue-50 transition-all"><Pencil className="w-3.5 h-3.5 text-gray-400 hover:text-blue-500" /></button>
                    <button onClick={() => setDeletingSen(level)} className="p-1.5 rounded-lg hover:bg-red-50 transition-all"><Trash2 className="w-3.5 h-3.5 text-gray-400 hover:text-red-500" /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Roles ────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>Vai trò đang dùng</h4>
          <button onClick={() => setAddingRole(true)} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] border transition-all ${isDark ? 'border-gray-700 text-gray-400 hover:bg-gray-700' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`} style={{ fontWeight: 600 }}>
            <Plus className="w-3 h-3" /> Thêm
          </button>
        </div>

        <AnimatePresence>
          {addingRole && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-3">
              <div className={`flex items-center gap-2 p-3 rounded-xl border-2 border-dashed ${isDark ? 'border-gray-700 bg-gray-900/30' : 'border-gray-200 bg-gray-50/30'}`}>
                <input type="text" value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="Tên vai trò mới..."
                  className={`flex-1 px-3 py-1.5 rounded-lg border text-[12px] outline-none focus:border-blue-300 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} style={{ fontWeight: 500 }} autoFocus />
                <button onClick={() => setAddingRole(false)} className="px-2.5 py-1.5 rounded-lg text-[10px] text-gray-500 hover:bg-gray-100" style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={addRole} disabled={!newRoleName.trim()} className="px-3 py-1.5 rounded-lg text-[10px] text-white disabled:opacity-40" style={{ background: PRIMARY, fontWeight: 600 }}>Thêm</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap gap-2">
          {roleList.map(r => {
            const count = baList.filter(b => b.role === r.name).length;
            return (
              <span key={r.name} className={`inline-flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-full border group transition-all ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-white'}`} style={{ fontWeight: 500 }}>
                {r.name} <span className="text-gray-400" style={{ fontWeight: 600 }}>({count})</span>
                <button onClick={() => setDeletingRole(r.name)} className="p-0.5 rounded-full hover:bg-red-100 transition-all opacity-0 group-hover:opacity-100 -mr-1">
                  <X className="w-3 h-3 text-gray-400 hover:text-red-500" />
                </button>
              </span>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {deletingSen && <DeleteConfirmModal isOpen title="Xóa cấp bậc?" description="Cấp bậc sẽ bị xóa. BA hiện có cấp bậc này cần được cập nhật thủ công." itemLabel={deletingSen.name} onConfirm={() => deleteSeniority(deletingSen)} onCancel={() => setDeletingSen(null)} />}
        {deletingRole && <DeleteConfirmModal isOpen title="Xóa vai trò?" description="Vai trò sẽ bị xóa khỏi danh mục hệ thống." itemLabel={deletingRole} onConfirm={() => removeRole(deletingRole)} onCancel={() => setDeletingRole(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Thresholds Section ───────────────────────────────────
// ════════════════════════════════════════════════════════════
function ThresholdsSection({ thresholds, onUpdate }: { thresholds: SystemThresholds; onUpdate: (t: SystemThresholds) => void }) {
  const { isDark } = useTheme();
  const update = (key: keyof SystemThresholds, value: number) => onUpdate({ ...thresholds, [key]: value });
  return (
    <div className="space-y-6">
      <div>
        <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Ngưỡng & Tham số hệ thống</h3>
        <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Cấu hình ngưỡng utilization, capacity mặc định, và các tham số phân bổ.</p>
      </div>
      <div className={`p-4 rounded-xl border space-y-4 ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'}`}>
        <div className="flex items-center gap-2"><BarChart3 className="w-4 h-4" style={{ color: PRIMARY }} /><span className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>Ngưỡng Utilization</span></div>
        {[
          { key: 'overloadPercent' as const, label: 'Quá tải (Overload)', desc: 'BA trên ngưỡng này → cảnh báo đỏ', color: '#ef4444', icon: '🔴' },
          { key: 'optimalMaxPercent' as const, label: 'Tối ưu (max)', desc: 'Giới hạn trên vùng tối ưu', color: '#059669', icon: '✅' },
          { key: 'optimalMinPercent' as const, label: 'Tối ưu (min)', desc: 'Giới hạn dưới vùng tối ưu', color: '#059669', icon: '✅' },
          { key: 'idlePercent' as const, label: 'Nhàn rỗi (Idle)', desc: 'Dưới ngưỡng → nhàn rỗi', color: '#d97706', icon: '💤' },
        ].map(item => (
          <div key={item.key} className="flex items-center gap-4">
            <span className="text-[16px]">{item.icon}</span>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[12px] ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 600 }}>{item.label}</span>
                <span className="text-[14px]" style={{ fontWeight: 800, color: item.color }}>{thresholds[item.key]}%</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={thresholds[item.key]} onChange={e => update(item.key, Number(e.target.value))}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer" style={{ background: `linear-gradient(to right, ${item.color} ${thresholds[item.key]}%, ${isDark ? '#374151' : '#e5e7eb'} ${thresholds[item.key]}%)` }} />
              <p className="text-gray-400 mt-0.5 text-[10px]">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className={`p-4 rounded-xl border space-y-4 ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'}`}>
        <div className="flex items-center gap-2"><Clock className="w-4 h-4" style={{ color: PRIMARY }} /><span className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>Capacity & Quy tắc phân bổ</span></div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { key: 'defaultCapacityHours' as const, label: 'Capacity mặc định (h/tuần)', min: 20, max: 60, step: 2, icon: '⏱️' },
            { key: 'maxProjectsPerBA' as const, label: 'Max dự án / BA', min: 1, max: 8, step: 1, icon: '📁' },
            { key: 'minSkillLevelForAssign' as const, label: 'Min skill level để assign', min: 1, max: 5, step: 1, icon: '⭐' },
          ].map(item => (
            <div key={item.key} className={`p-3 rounded-xl border text-center ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
              <span className="text-[16px]">{item.icon}</span>
              <p className="mt-1 text-[22px]" style={{ fontWeight: 800, color: PRIMARY }}>{thresholds[item.key]}</p>
              <p className="text-gray-500 mt-1 text-[9px]" style={{ fontWeight: 500 }}>{item.label}</p>
              <input type="range" min={item.min} max={item.max} step={item.step} value={thresholds[item.key]} onChange={e => update(item.key, Number(e.target.value))}
                className="w-full h-1 rounded-full appearance-none cursor-pointer mt-2"
                style={{ background: `linear-gradient(to right, ${PRIMARY} ${((thresholds[item.key] - item.min) / (item.max - item.min)) * 100}%, ${isDark ? '#374151' : '#e5e7eb'} ${((thresholds[item.key] - item.min) / (item.max - item.min)) * 100}%)` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Effort Profile Section ───────────────────────────────
// ════════════════════════════════════════════════════════════
const PHASE_COLOR_OPTIONS = [
  { value: 'bg-blue-500',    label: 'Xanh dương', dot: '#3b82f6' },
  { value: 'bg-emerald-500', label: 'Xanh lá',    dot: '#10b981' },
  { value: 'bg-amber-500',   label: 'Vàng',        dot: '#f59e0b' },
  { value: 'bg-purple-500',  label: 'Tím',          dot: '#a855f7' },
  { value: 'bg-red-500',     label: 'Đỏ',           dot: '#ef4444' },
  { value: 'bg-cyan-500',    label: 'Xanh ngọc',   dot: '#06b6d4' },
  { value: 'bg-orange-500',  label: 'Cam',          dot: '#f97316' },
  { value: 'bg-pink-500',    label: 'Hồng',         dot: '#ec4899' },
];

const EMPTY_PROFILE: PhaseEffortProfile = { phase: '', label: '', min: 20, max: 80, color: 'bg-blue-500', desc: '' };

function EffortProfileSection({ profiles, onUpdate, onToast }: {
  profiles: PhaseEffortProfile[];
  onUpdate: (p: PhaseEffortProfile[]) => void;
  onToast: (m: string) => void;
}) {
  const { isDark } = useTheme();
  // null = closed, 'new' = add form, phase key = edit form
  const [mode, setMode] = useState<string | null>(null);
  const [draft, setDraft] = useState<PhaseEffortProfile>({ ...EMPTY_PROFILE });
  const [deletingPhase, setDeletingPhase] = useState<string | null>(null);

  const isEditing = mode !== null && mode !== 'new';
  const isAdding = mode === 'new';

  const openEdit = (p: PhaseEffortProfile) => { setDraft({ ...p }); setMode(p.phase); };
  const openAdd  = () => { setDraft({ ...EMPTY_PROFILE }); setMode('new'); };
  const closeForm = () => { setMode(null); setDraft({ ...EMPTY_PROFILE }); };

  const patchDraft = (patch: Partial<PhaseEffortProfile>) => setDraft(prev => ({ ...prev, ...patch }));

  const save = () => {
    const min = Number(draft.min);
    const max = Number(draft.max);
    if (!draft.label.trim()) { onToast('Vui lòng nhập tên hiển thị'); return; }
    if (isNaN(min) || isNaN(max) || min < 0 || max > 100 || min >= max) {
      onToast('Min phải < Max và trong khoảng 0 – 100'); return;
    }
    if (isAdding) {
      const phaseKey = draft.label.trim().replace(/\s+/g, '_');
      if (profiles.some(p => p.phase === phaseKey)) { onToast('Phase này đã tồn tại'); return; }
      onUpdate([...profiles, { ...draft, phase: phaseKey, min, max }]);
      onToast('Đã thêm Effort Profile mới');
    } else {
      onUpdate(profiles.map(p => p.phase === mode ? { ...draft, min, max } : p));
      onToast('Đã cập nhật Effort Profile');
    }
    closeForm();
  };

  const confirmDelete = () => {
    if (!deletingPhase) return;
    onUpdate(profiles.filter(p => p.phase !== deletingPhase));
    setDeletingPhase(null);
    onToast('Đã xóa Effort Profile');
  };

  const dotOf = (color: string) => PHASE_COLOR_OPTIONS.find(c => c.value === color)?.dot || '#6b7280';

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Effort Profile Template</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
            Khai báo % workload BA cho từng phase. Dùng bởi Smart Allocation và Workload Forecast.
          </p>
        </div>
        {!mode && (
          <button onClick={openAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] text-white shrink-0"
            style={{ background: PRIMARY, fontWeight: 600 }}>
            <Plus className="w-3.5 h-3.5" /> Thêm phase
          </button>
        )}
      </div>

      {/* Profile cards */}
      <div className="grid grid-cols-2 gap-3">
        {profiles.map(p => (
          <div key={p.phase} className={`relative p-4 rounded-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
            <div className="w-2.5 h-2.5 rounded-full mb-2" style={{ background: dotOf(p.color) }} />
            <p className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{p.label}</p>
            <p className="text-[20px] mt-0.5" style={{ fontWeight: 800, color: PRIMARY }}>{p.min}% – {p.max}%</p>
            <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{p.desc}</p>
            <div className="absolute top-2.5 right-2.5 flex gap-1">
              <button onClick={() => openEdit(p)}
                className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-700 text-gray-500' : 'hover:bg-gray-200 text-gray-400'}`}
                title="Chỉnh sửa">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setDeletingPhase(p.phase)}
                className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-red-900/30 text-gray-500 hover:text-red-400' : 'hover:bg-red-50 text-gray-400 hover:text-red-500'}`}
                title="Xóa">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Delete confirm inline */}
      <AnimatePresence>
        {deletingPhase && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-4 rounded-xl border-2 flex items-center justify-between gap-3 ${isDark ? 'border-red-800 bg-red-900/10' : 'border-red-200 bg-red-50'}`}>
              <p className={`text-[12px] ${isDark ? 'text-red-300' : 'text-red-700'}`}>
                Xóa phase <strong>"{profiles.find(p => p.phase === deletingPhase)?.label}"</strong>?
              </p>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => setDeletingPhase(null)} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`}>Hủy</button>
                <button onClick={confirmDelete} className="px-3 py-1.5 rounded-lg text-[11px] text-white bg-red-500 hover:bg-red-600" style={{ fontWeight: 600 }}>Xóa</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit form */}
      <AnimatePresence>
        {mode && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`p-5 rounded-xl border-2 space-y-4 ${isDark ? 'border-blue-800 bg-blue-900/10' : 'border-blue-200 bg-blue-50/30'}`}>
              <div className="flex items-center justify-between">
                <span className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
                  {isAdding ? 'Thêm Phase mới' : `Chỉnh sửa: ${draft.label}`}
                </span>
                <button onClick={closeForm} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-gray-700 text-gray-500' : 'hover:bg-gray-100 text-gray-400'}`}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Label + Desc */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>TÊN HIỂN THỊ *</label>
                  <input type="text" value={draft.label} onChange={e => patchDraft({ label: e.target.value })}
                    placeholder="VD: Analysis"
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-400 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                </div>
                <div>
                  <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÔ TẢ NGẮN</label>
                  <input type="text" value={draft.desc} onChange={e => patchDraft({ desc: e.target.value })}
                    placeholder="VD: Elicitation, Workshops"
                    className={`w-full px-3 py-2 rounded-lg border text-[12px] outline-none focus:border-blue-400 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                </div>
              </div>

              {/* Min / Max — slider + number input side by side */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block mb-2 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>
                    % MIN
                  </label>
                  <div className="flex items-center gap-2">
                    <input type="range" min={0} max={100} step={5} value={draft.min}
                      onChange={e => patchDraft({ min: Number(e.target.value) })}
                      className="flex-1 h-2 rounded-full cursor-pointer accent-[#006dc0]" />
                    <input type="number" min={0} max={100} value={draft.min}
                      onChange={e => patchDraft({ min: Math.min(100, Math.max(0, Number(e.target.value))) })}
                      className={`w-14 px-2 py-1 rounded-lg border text-[12px] text-center outline-none focus:border-blue-400 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                  </div>
                </div>
                <div>
                  <label className={`block mb-2 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>
                    % MAX
                  </label>
                  <div className="flex items-center gap-2">
                    <input type="range" min={0} max={100} step={5} value={draft.max}
                      onChange={e => patchDraft({ max: Number(e.target.value) })}
                      className="flex-1 h-2 rounded-full cursor-pointer accent-[#006dc0]" />
                    <input type="number" min={0} max={100} value={draft.max}
                      onChange={e => patchDraft({ max: Math.min(100, Math.max(0, Number(e.target.value))) })}
                      className={`w-14 px-2 py-1 rounded-lg border text-[12px] text-center outline-none focus:border-blue-400 ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200' : 'border-gray-200 bg-white'}`} />
                  </div>
                </div>
              </div>

              {/* Color picker */}
              <div>
                <label className={`block mb-2 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MÀU SẮC</label>
                <div className="flex gap-2 flex-wrap">
                  {PHASE_COLOR_OPTIONS.map(c => (
                    <button key={c.value} onClick={() => patchDraft({ color: c.value })} title={c.label}
                      className={`w-7 h-7 rounded-full border-2 transition-all ${draft.color === c.value ? 'border-gray-700 scale-110 shadow-md' : 'border-transparent hover:scale-105'}`}
                      style={{ background: c.dot }} />
                  ))}
                </div>
              </div>

              {/* Live preview */}
              <div className={`p-3 rounded-lg border ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
                <p className={`text-[10px] mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>PREVIEW</p>
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: dotOf(draft.color) }} />
                  <div>
                    <p className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{draft.label || '—'}</p>
                    <p className="text-[16px]" style={{ fontWeight: 800, color: PRIMARY }}>{draft.min}% – {draft.max}%</p>
                    <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{draft.desc || '—'}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button onClick={closeForm} className={`px-3 py-1.5 rounded-lg text-[11px] ${isDark ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`} style={{ fontWeight: 500 }}>Hủy</button>
                <button onClick={save} className="px-4 py-1.5 rounded-lg text-[11px] text-white flex items-center gap-1.5" style={{ background: PRIMARY, fontWeight: 600 }}>
                  <Check className="w-3.5 h-3.5" /> {isAdding ? 'Thêm mới' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Info box */}
      <div className={`p-4 rounded-xl border text-[11px] space-y-1 ${isDark ? 'border-blue-900 bg-blue-900/10 text-blue-400' : 'border-blue-100 bg-blue-50 text-blue-600'}`}>
        <p style={{ fontWeight: 700 }}>Effort Profile được sử dụng ở:</p>
        <ul className="list-disc pl-4 space-y-0.5">
          <li><strong>Smart Allocation</strong> — tính toán requiredHours và projectedUtilization</li>
          <li><strong>Workload Forecast</strong> — hiển thị thẻ tham khảo Effort Profile Template</li>
        </ul>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── General Info Section ─────────────────────────────────
// ════════════════════════════════════════════════════════════
function GeneralSection({ baList, projectList, generalInfo, onUpdateGeneral, onResetDefaults }: { baList: BAProfile[]; projectList: Project[]; generalInfo: GeneralInfo; onUpdateGeneral: (info: GeneralInfo) => void; onResetDefaults?: () => void }) {
  const { isDark } = useTheme();
  const [saved, setSaved] = useState(false);

  const handleFieldChange = (key: keyof GeneralInfo, value: string) => {
    onUpdateGeneral({ ...generalInfo, [key]: value });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Thông tin chung</h3>
          <p className={`mt-0.5 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Cấu hình metadata hiển thị trên hệ thống. Tự động lưu vào localStorage.</p>
        </div>
        {saved && (
          <span className="flex items-center gap-1 text-emerald-600 text-[10px]" style={{ fontWeight: 600 }}>
            <Check className="w-3 h-3" /> Đã lưu
          </span>
        )}
      </div>
      <div className="space-y-4">
        {([
          { label: 'TÊN TEAM', key: 'teamName' as const, value: generalInfo.teamName },
          { label: 'TỔ CHỨC', key: 'orgName' as const, value: generalInfo.orgName },
          { label: 'LEAD BA / PM', key: 'leadName' as const, value: generalInfo.leadName },
        ]).map(field => (
          <div key={field.label}>
            <label className={`block mb-1 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600, letterSpacing: '0.05em' }}>{field.label}</label>
            <input type="text" value={field.value} onChange={e => handleFieldChange(field.key, e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-[12px] outline-none focus:border-blue-300 transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200 focus:bg-gray-800' : 'border-gray-200 bg-gray-50 text-gray-700 focus:bg-white'}`} style={{ fontWeight: 500 }} />
          </div>
        ))}
      </div>
      <div className={`p-4 rounded-xl border space-y-2 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
        <div className="flex items-center gap-2 mb-2"><Database className="w-4 h-4 text-gray-400" /><span className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-600'}`} style={{ fontWeight: 700 }}>Thống kê hệ thống</span></div>
        {[
          { label: 'Tổng BA', value: `${baList.length} người` },
          { label: 'Tổng dự án', value: `${projectList.length} dự án` },
          { label: 'Skills đang dùng', value: `${new Set(baList.flatMap(b => b.skills.map(s => s.name))).size} kỹ năng` },
          { label: 'Domains', value: `${new Set([...baList.flatMap(b => b.domains), ...projectList.map(p => p.domain)]).size} ngành` },
          { label: 'Phiên bản', value: 'v2.0.0 — BA Smart Hub' },
          { label: 'Cập nhật cuối', value: new Date().toLocaleDateString('vi-VN') },
          { label: 'LocalStorage', value: 'Tự động lưu' },
        ].map(info => (
          <div key={info.label} className="flex items-center justify-between text-[11px]">
            <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>{info.label}</span>
            <span className={isDark ? 'text-gray-200' : 'text-gray-700'} style={{ fontWeight: 600 }}>{info.value}</span>
          </div>
        ))}
      </div>

      {/* Reset to Defaults */}
      <div className={`p-4 rounded-xl border-2 border-dashed space-y-3 ${isDark ? 'border-red-800 bg-red-900/20' : 'border-red-200 bg-red-50/50'}`}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          <span className="text-red-700 text-[12px]" style={{ fontWeight: 700 }}>Vùng nguy hiểm</span>
        </div>
        <p className="text-[11px] text-red-500">Reset toàn bộ dữ liệu về trạng thái ban đầu. Mọi thay đổi đã lưu trong localStorage sẽ bị xóa.</p>
        <button
          onClick={() => { if (onResetDefaults) onResetDefaults(); }}
          className={`px-4 py-2 rounded-xl border text-[11px] transition-colors ${isDark ? 'border-red-800 bg-gray-800 text-red-400 hover:bg-red-900/30' : 'border-red-300 bg-white text-red-600 hover:bg-red-50'}`}
          style={{ fontWeight: 600 }}
        >
          Reset về mặc định
        </button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ─── Main System Settings Component ───────────────────────
// ════════════════════════════════════════════════════════════
export function SystemSettings({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [activeSection, setActiveSection] = useState<SettingsSection>('skills');
  const [toast, setToast] = useState<string | null>(null);
  const { isDark } = useTheme();

  // Read/write from global context
  const ctx = useAppData();
  const { skillCatalog, domainCatalog, seniorityList, roleList, thresholds, generalInfo, effortProfiles } = ctx;
  const baList = ctx.baProfiles;
  const projectList = ctx.projects;

  const showToast = (msg: string) => setToast(msg);

  const handleSkillUpdate = (items: SkillCatalogItem[]) => ctx.setSkillCatalog(items);
  const handleDomainUpdate = (items: DomainCatalogItem[]) => ctx.setDomainCatalog(items);
  const handleProjectUpdate = (list: Project[]) => ctx.setProjects(list);
  const handleBAUpdate = (list: BAProfile[]) => ctx.setBaProfiles(list);
  const handleSeniorityUpdate = (list: SeniorityItem[]) => ctx.setSeniorityList(list);
  const handleRoleUpdate = (list: RoleItem[]) => ctx.setRoleList(list);
  const handleThresholdsUpdate = (t: SystemThresholds) => ctx.setThresholds(t);
  const handleEffortProfilesUpdate = (p: PhaseEffortProfile[]) => ctx.setEffortProfiles(p);
  const handleGeneralUpdate = (info: GeneralInfo) => ctx.setGeneralInfo(info);

  if (!isOpen) return null;

  return createPortal(
    <>
      <AnimatePresence>
        {toast && <SettingsToast message={toast} onClose={() => setToast(null)} />}
      </AnimatePresence>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[100]" onClick={onClose} />

      <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={`fixed right-0 top-0 h-full w-[70vw] max-w-[900px] min-w-[320px] md:min-w-[600px] shadow-2xl z-[101] flex flex-col md:flex-row ${isDark ? 'bg-gray-900' : 'bg-white'}`}>

        {/* Sidebar */}
        <div className={`w-full md:w-[220px] border-b md:border-b-0 md:border-r flex md:flex-col shrink-0 overflow-x-auto md:overflow-x-visible ${isDark ? 'bg-gray-950 border-gray-800' : 'bg-gray-50/80 border-gray-200'}`}>
          <div className={`hidden md:block px-5 py-5 border-b ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${PRIMARY}12`, color: PRIMARY }}><Settings className="w-5 h-5" /></div>
              <div>
                <h2 className={`text-[16px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 800 }}>Cài đặt</h2>
                <p className={`text-[12px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Cấu hình hệ thống</p>
              </div>
            </div>
          </div>
          <nav className="flex md:flex-col flex-1 p-2 md:space-y-0.5 gap-1 md:gap-0 overflow-x-auto md:overflow-y-auto">
            {SECTIONS.map(sec => {
              const isActive = activeSection === sec.key;
              return (
                <button key={sec.key} onClick={() => setActiveSection(sec.key)}
                  className={`w-full shrink-0 md:shrink flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all ${isActive ? (isDark ? 'bg-gray-800 shadow-sm border border-gray-700' : 'bg-white shadow-sm border border-gray-200') : (isDark ? 'hover:bg-gray-800/60' : 'hover:bg-white/60')}`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isActive ? '' : 'bg-transparent'}`}
                    style={isActive ? { background: `${PRIMARY}12`, color: PRIMARY } : { color: '#9ca3af' }}>
                    <sec.icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className={`truncate text-[13px] ${isActive ? (isDark ? 'text-gray-100' : 'text-gray-800') : (isDark ? 'text-gray-400' : 'text-gray-600')}`} style={{ fontWeight: isActive ? 700 : 500 }}>{sec.label}</p>
                    <p className={`truncate text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{sec.desc}</p>
                  </div>
                </button>
              );
            })}
          </nav>
          <div className={`hidden md:block p-3 border-t ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
            <button onClick={onClose} className={`w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-[12px] border transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-400 hover:bg-gray-700' : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'}`} style={{ fontWeight: 600 }}>
              <X className="w-3.5 h-3.5" /> Đóng cài đặt
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className={`sticky top-0 z-10 border-b px-6 py-3 flex items-center justify-between ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
            <div className="flex items-center gap-2">
              {(() => { const sec = SECTIONS.find(s => s.key === activeSection)!; return <sec.icon className="w-4 h-4" style={{ color: PRIMARY }} />; })()}
              <span className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{SECTIONS.find(s => s.key === activeSection)?.label}</span>
            </div>
            <button onClick={onClose} className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}><X className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} /></button>
          </div>
          <div className="p-6">
            <AnimatePresence mode="wait">
              <motion.div key={activeSection} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                {activeSection === 'skills' && <SkillCatalogSection skills={skillCatalog} onUpdate={handleSkillUpdate} onToast={showToast} />}
                {activeSection === 'domains' && <DomainCatalogSection domains={domainCatalog} onUpdate={handleDomainUpdate} onToast={showToast} />}
                {activeSection === 'projects' && <ProjectSection projectList={projectList} onUpdate={handleProjectUpdate} onToast={showToast} />}
                {activeSection === 'ba-roster' && <BARosterSection baList={baList} onUpdate={handleBAUpdate} onToast={showToast} />}
                {activeSection === 'seniority' && <SenioritySection seniorityList={seniorityList} onUpdateSeniority={handleSeniorityUpdate} roleList={roleList} onUpdateRoles={handleRoleUpdate} baList={baList} onToast={showToast} />}
                {activeSection === 'thresholds' && <ThresholdsSection thresholds={thresholds} onUpdate={handleThresholdsUpdate} />}
                {activeSection === 'effort-profiles' && <EffortProfileSection profiles={effortProfiles} onUpdate={handleEffortProfilesUpdate} onToast={showToast} />}
                {activeSection === 'general' && <GeneralSection baList={baList} projectList={projectList} generalInfo={generalInfo} onUpdateGeneral={handleGeneralUpdate} onResetDefaults={() => { ctx.resetToDefaults(); showToast('Đã reset toàn bộ dữ liệu về mặc định!'); }} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </>,
    document.body
  );
}
