import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Star, Plus, Trash2, Save, MapPin, Shield, Briefcase,
  User, ToggleLeft, ToggleRight, ChevronDown, Clock, AlertCircle,
  Check, Undo2, GraduationCap
} from 'lucide-react';
import type { BAProfile } from '../data/mock-data';
import type { Skill } from '../data/mock-data';
import { useTheme } from '../data/ThemeContext';
import { useAppData } from '../data/AppDataContext';
import { computeUtilizationRate } from '../utils/utilizationUtils';

const PRIMARY = '#006dc0';
const SENIORITY_COLORS: Record<string, string> = { Lead: '#06b6d4', Senior: '#8b5cf6', Mid: '#3b82f6', Junior: '#f97316' };
const SENIORITY_ORDER: BAProfile['seniority'][] = ['Junior', 'Mid', 'Senior', 'Lead'];

const SKILL_CATEGORIES: Skill['category'][] = ['technical', 'domain', 'soft'];

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(-2).join('');
}

// ─── Star Rating ──────────────────────────────────────────────
function StarRating({ value, onChange, size = 16 }: { value: number; onChange: (v: number) => void; size?: number }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => {
        const level = i + 1;
        const active = level <= (hover || value);
        return (
          <button key={i} type="button"
            onMouseEnter={() => setHover(level)} onMouseLeave={() => setHover(0)}
            onClick={() => onChange(level)}
            className="transition-transform hover:scale-110">
            <Star style={{ width: size, height: size, color: active ? '#f59e0b' : '#e5e7eb', fill: active ? '#f59e0b' : 'none', transition: 'all 0.15s' }} />
          </button>
        );
      })}
    </div>
  );
}

// ─── Section Header ───────────────────────────────────────────
function SectionHeader({ icon: Icon, title, count }: { icon: React.ElementType; title: string; count?: number }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-4 h-4" style={{ color: PRIMARY }} />
      <span className="text-[12px] text-gray-700" style={{ fontWeight: 700 }}>{title}</span>
      {count !== undefined && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500" style={{ fontWeight: 600 }}>{count}</span>
      )}
    </div>
  );
}

// ─── Toast Component ──────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return createPortal(
    <motion.div initial={{ opacity: 0, y: -20, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -20, x: '-50%' }}
      className="fixed top-20 left-1/2 z-[200] px-4 py-3 rounded-xl shadow-xl border"
      style={{
        background: type === 'success' ? '#f0fdf4' : '#fef2f2',
        borderColor: type === 'success' ? '#86efac' : '#fca5a5',
      }}>
      <div className="flex items-center gap-2">
        {type === 'success' ? <Check className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-red-500" />}
        <span className="text-[12px]" style={{ fontWeight: 600, color: type === 'success' ? '#059669' : '#dc2626' }}>{message}</span>
      </div>
    </motion.div>,
    document.body
  );
}

// ─── Main Edit Modal ──────────────────────────────────────────
export function EditBAModal({ ba, isOpen, onClose, onSave }: {
  ba: BAProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: BAProfile) => void;
}) {
  const { isDark } = useTheme();
  const { skillCatalog, domainCatalog } = useAppData();
  const [draft, setDraft] = useState<BAProfile | null>(null);
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<Skill['category']>('technical');
  const [showAddDomain, setShowAddDomain] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ba && isOpen) {
      setDraft(JSON.parse(JSON.stringify(ba)));
      setHasChanges(false);
      setShowAddSkill(false);
      setShowAddDomain(false);
    }
  }, [ba, isOpen]);

  if (!draft || !isOpen) return null;

  const updateDraft = (partial: Partial<BAProfile>) => {
    setDraft(prev => prev ? { ...prev, ...partial } : prev);
    setHasChanges(true);
  };

  const updateSkillLevel = (skillName: string, level: number) => {
    const skills = draft.skills.map(s => s.name === skillName ? { ...s, level } : s);
    updateDraft({ skills });
  };

  const removeSkill = (skillName: string) => {
    updateDraft({ skills: draft.skills.filter(s => s.name !== skillName) });
  };

  const addSkill = () => {
    if (!newSkillName.trim()) return;
    if (draft.skills.some(s => s.name === newSkillName)) {
      setToast({ message: `Skill "${newSkillName}" đã tồn tại!`, type: 'error' });
      return;
    }
    // Inherit category from catalog if available, otherwise use selected
    const catalogEntry = skillCatalog.find(s => s.name === newSkillName.trim());
    const category = catalogEntry ? catalogEntry.category : newSkillCategory;
    updateDraft({ skills: [...draft.skills, { name: newSkillName.trim(), level: 1, category }] });
    setNewSkillName('');
    setShowAddSkill(false);
    setToast({ message: `Đã thêm skill "${newSkillName}"`, type: 'success' });
  };

  const removeDomain = (domain: string) => {
    updateDraft({ domains: draft.domains.filter(d => d !== domain) });
  };

  const addDomain = () => {
    if (!newDomain.trim()) return;
    if (draft.domains.includes(newDomain)) {
      setToast({ message: `Domain "${newDomain}" đã tồn tại!`, type: 'error' });
      return;
    }
    updateDraft({ domains: [...draft.domains, newDomain.trim()] });
    setNewDomain('');
    setShowAddDomain(false);
  };

  const handleSave = () => {
    if (!draft) return;
    const finalDraft = {
      ...draft,
      utilizationRate: computeUtilizationRate(draft.totalCapacity, draft.netCapacity),
    };
    onSave(finalDraft);
    setHasChanges(false);
    setToast({ message: `Đã cập nhật hồ sơ ${draft.name}`, type: 'success' });
    setTimeout(onClose, 800);
  };

  const handleReset = () => {
    if (ba) {
      setDraft(JSON.parse(JSON.stringify(ba)));
      setHasChanges(false);
    }
  };

  const availableSkillsToAdd = skillCatalog.map(s => s.name).filter(s => !draft.skills.some(sk => sk.name === s));
  const availableDomainsToAdd = domainCatalog.map(d => d.name).filter(d => !draft.domains.includes(d));

  return createPortal(
    <>
      <AnimatePresence>
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </AnimatePresence>

      {/* Backdrop */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[100]" onClick={onClose} />

      {/* Drawer */}
      <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={`fixed right-0 top-0 h-full w-[50vw] min-w-[400px] shadow-2xl z-[101] flex flex-col ${isDark ? 'bg-gray-900' : 'bg-white'}`}>
        
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center gap-4 shrink-0 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-[15px] shadow-md"
            style={{ background: draft.avatar, fontWeight: 800 }}>
            {getInitials(draft.name)}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className={`text-[16px] truncate ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 800 }}>Chỉnh sửa hồ sơ</h2>
            <p className={`text-[12px] truncate ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{draft.name} • {draft.role}</p>
          </div>
          {hasChanges && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="text-[9px] px-2 py-1 rounded-full bg-amber-100 text-amber-700 shrink-0" style={{ fontWeight: 600 }}>
              Chưa lưu
            </motion.span>
          )}
          <button onClick={onClose} className={`p-2 rounded-lg transition-colors shrink-0 ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}>
            <X className={`w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          
          {/* ─── Section 1: Basic Info ──────────────────────── */}
          <div>
            <SectionHeader icon={User} title="Thông tin cơ bản" />
            <div className="space-y-3">
              {/* Role */}
              <div>
                <label className="block text-[10px] text-gray-400 mb-1" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>VAI TRÒ</label>
                <input type="text" value={draft.role} onChange={e => updateDraft({ role: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border text-[12px] outline-none transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-200 focus:border-blue-500 focus:bg-gray-800' : 'border-gray-200 bg-gray-50 text-gray-700 focus:border-blue-300 focus:bg-white'}`}
                  style={{ fontWeight: 500 }} />
              </div>

              {/* Seniority */}
              <div>
                <label className="block text-[10px] text-gray-400 mb-1.5" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>CẤP BẬT</label>
                <div className="flex gap-2">
                  {SENIORITY_ORDER.map(s => (
                    <button key={s} type="button" onClick={() => updateDraft({ seniority: s })}
                      className={`flex-1 py-2.5 rounded-xl text-[11px] border-2 transition-all ${
                        draft.seniority === s
                          ? 'shadow-sm'
                          : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'
                      }`}
                      style={{
                        fontWeight: draft.seniority === s ? 700 : 500,
                        background: draft.seniority === s ? `${SENIORITY_COLORS[s]}12` : undefined,
                        borderColor: draft.seniority === s ? SENIORITY_COLORS[s] : undefined,
                        color: draft.seniority === s ? SENIORITY_COLORS[s] : undefined,
                      }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* On Leave Toggle */}
              <div className={`flex items-center justify-between p-3 rounded-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
                <div>
                  <p className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>Trạng thái nghỉ phép</p>
                  <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{draft.onLeave ? 'Đang nghỉ phép — không khả dụng' : 'Đang làm việc — có thể assign'}</p>
                </div>
                <button type="button" onClick={() => updateDraft({ onLeave: !draft.onLeave })}
                  className="transition-colors">
                  {draft.onLeave
                    ? <ToggleRight className="w-8 h-8" style={{ color: '#f59e0b' }} />
                    : <ToggleLeft className="w-8 h-8 text-gray-300" />
                  }
                </button>
              </div>
            </div>
          </div>

          {/* ─── Section 2: Skills ─────────────────────────── */}
          <div>
            <SectionHeader icon={GraduationCap} title="Kỹ năng" count={draft.skills.length} />
            <div className="space-y-2">
              {draft.skills.map((skill, idx) => (
                <motion.div key={skill.name} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  className={`flex items-center gap-3 p-3 rounded-xl border group transition-all ${isDark ? 'bg-gray-800 border-gray-700 hover:border-gray-600' : 'bg-gray-50 border-gray-200 hover:border-gray-300'}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-[12px] truncate ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{skill.name}</span>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded-full ${
                        skill.category === 'technical' ? 'bg-blue-100 text-blue-600' :
                        skill.category === 'soft' ? 'bg-purple-100 text-purple-600' :
                        'bg-emerald-100 text-emerald-600'
                      }`} style={{ fontWeight: 600 }}>
                        {skill.category === 'technical' ? 'Tech' : skill.category === 'soft' ? 'Soft' : 'Domain'}
                      </span>
                    </div>
                  </div>
                  <StarRating value={skill.level} onChange={(v) => updateSkillLevel(skill.name, v)} size={14} />
                  <span className="text-[11px] w-[24px] text-center" style={{ fontWeight: 800, color: PRIMARY }}>{skill.level}</span>
                  <button type="button" onClick={() => removeSkill(skill.name)}
                    className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all">
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </motion.div>
              ))}
            </div>

            {/* Add Skill */}
            <AnimatePresence>
              {showAddSkill ? (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden">
                  <div className="mt-3 p-3.5 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/30 space-y-3">
                    <div className="flex items-center gap-2">
                      <select value={newSkillName} onChange={e => setNewSkillName(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-[12px] outline-none focus:border-blue-300 text-gray-700"
                        style={{ fontWeight: 500 }}>
                        <option value="">Chọn skill...</option>
                        {availableSkillsToAdd.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <span className="text-[10px] text-gray-400">hoặc</span>
                      <input type="text" placeholder="Nhập tên mới..." value={!availableSkillsToAdd.includes(newSkillName) ? newSkillName : ''}
                        onChange={e => setNewSkillName(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-[12px] outline-none focus:border-blue-300 text-gray-700"
                        style={{ fontWeight: 500 }} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Category:</span>
                      {SKILL_CATEGORIES.map(cat => (
                        <button key={cat} type="button" onClick={() => setNewSkillCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] border transition-all ${
                            newSkillCategory === cat ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-gray-200 text-gray-500'
                          }`} style={{ fontWeight: 600 }}>
                          {cat === 'technical' ? 'Technical' : cat === 'soft' ? 'Soft' : 'Domain'}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowAddSkill(false)}
                        className="px-3 py-1.5 rounded-lg text-[11px] text-gray-500 hover:bg-gray-100 transition-colors" style={{ fontWeight: 500 }}>Hủy</button>
                      <button type="button" onClick={addSkill} disabled={!newSkillName.trim()}
                        className="px-3 py-1.5 rounded-lg text-[11px] text-white transition-colors disabled:opacity-40"
                        style={{ background: PRIMARY, fontWeight: 600 }}>Thêm skill</button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <button type="button" onClick={() => setShowAddSkill(true)}
                  className="mt-3 w-full py-2.5 rounded-xl border-2 border-dashed border-gray-200 text-[11px] text-gray-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/30 transition-all flex items-center justify-center gap-1.5"
                  style={{ fontWeight: 600 }}>
                  <Plus className="w-3.5 h-3.5" /> Thêm kỹ năng mới
                </button>
              )}
            </AnimatePresence>
          </div>

          {/* ─── Section 3: Domains ────────────────────────── */}
          <div>
            <SectionHeader icon={MapPin} title="Domain Knowledge" count={draft.domains.length} />
            <div className="flex flex-wrap gap-2">
              {draft.domains.map(d => (
                <motion.span key={d} layout
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] group"
                  style={{ fontWeight: 500 }}>
                  <MapPin className="w-3 h-3" />{d}
                  <button type="button" onClick={() => removeDomain(d)} className="ml-0.5 p-0.5 rounded-full hover:bg-emerald-100 transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                </motion.span>
              ))}
            </div>
            <AnimatePresence>
              {showAddDomain ? (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden">
                  <div className="mt-3 p-3 rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/30">
                    <div className="flex gap-2 mb-2">
                      <select value={newDomain} onChange={e => setNewDomain(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-[12px] outline-none focus:border-emerald-300 text-gray-700" style={{ fontWeight: 500 }}>
                        <option value="">Chọn domain...</option>
                        {availableDomainsToAdd.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                      <input type="text" placeholder="Hoặc nhập..." value={!availableDomainsToAdd.includes(newDomain) ? newDomain : ''}
                        onChange={e => setNewDomain(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-[12px] outline-none focus:border-emerald-300 text-gray-700" style={{ fontWeight: 500 }} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowAddDomain(false)}
                        className="px-3 py-1.5 rounded-lg text-[11px] text-gray-500 hover:bg-gray-100 transition-colors" style={{ fontWeight: 500 }}>Hủy</button>
                      <button type="button" onClick={addDomain} disabled={!newDomain.trim()}
                        className="px-3 py-1.5 rounded-lg text-[11px] text-white transition-colors disabled:opacity-40"
                        style={{ background: '#059669', fontWeight: 600 }}>Thêm domain</button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <button type="button" onClick={() => setShowAddDomain(true)}
                  className="mt-3 w-full py-2.5 rounded-xl border-2 border-dashed border-gray-200 text-[11px] text-gray-400 hover:border-emerald-300 hover:text-emerald-500 hover:bg-emerald-50/30 transition-all flex items-center justify-center gap-1.5"
                  style={{ fontWeight: 600 }}>
                  <Plus className="w-3.5 h-3.5" /> Thêm domain
                </button>
              )}
            </AnimatePresence>
          </div>

          {/* ─── Section 4: Capacity ───────────────────────── */}
          <div>
            <SectionHeader icon={Clock} title="Capacity & Workload" />
            <div className="space-y-4">
              {/* Total Capacity */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] text-gray-400" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>TỔNG CAPACITY (h/tuần)</label>
                  <span className="text-[14px]" style={{ fontWeight: 800, color: PRIMARY }}>{draft.totalCapacity}h</span>
                </div>
                <input type="range" min={20} max={60} step={2} value={draft.totalCapacity}
                  onChange={e => {
                    const total = Number(e.target.value);
                    const net = Math.min(draft.netCapacity, total);
                    updateDraft({ totalCapacity: total, netCapacity: net });
                  }}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(to right, ${PRIMARY} ${(draft.totalCapacity - 20) / 40 * 100}%, #e5e7eb ${(draft.totalCapacity - 20) / 40 * 100}%)` }} />
                <div className="flex justify-between text-[9px] text-gray-300 mt-0.5">
                  <span>20h</span><span>40h</span><span>60h</span>
                </div>
              </div>

              {/* Net Capacity (Available) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] text-gray-400" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>NET CAPACITY KHẢ DỤNG (h/tuần)</label>
                  <span className="text-[14px]" style={{
                    fontWeight: 800,
                    color: draft.netCapacity > 16 ? '#059669' : draft.netCapacity > 8 ? '#d97706' : '#ef4444'
                  }}>{draft.netCapacity}h</span>
                </div>
                <input type="range" min={0} max={draft.totalCapacity} step={1} value={draft.netCapacity}
                  onChange={e => updateDraft({ netCapacity: Number(e.target.value) })}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(to right, #059669 ${draft.netCapacity / draft.totalCapacity * 100}%, #e5e7eb ${draft.netCapacity / draft.totalCapacity * 100}%)` }} />
                <div className="flex justify-between text-[9px] text-gray-300 mt-0.5">
                  <span>0h</span><span>{Math.round(draft.totalCapacity / 2)}h</span><span>{draft.totalCapacity}h</span>
                </div>
              </div>

              {/* Calculated Stats */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Đã sử dụng', value: `${draft.totalCapacity - draft.netCapacity}h`, color: '#6b7280' },
                  { label: 'Utilization', value: `${computeUtilizationRate(draft.totalCapacity, draft.netCapacity)}%`,
                    color: computeUtilizationRate(draft.totalCapacity, draft.netCapacity) > 85 ? '#ef4444' :
                      computeUtilizationRate(draft.totalCapacity, draft.netCapacity) >= 40 ? '#059669' : '#d97706' },
                  { label: 'Trạng thái', value:
                    computeUtilizationRate(draft.totalCapacity, draft.netCapacity) > 90 ? 'Quá tải' :
                    computeUtilizationRate(draft.totalCapacity, draft.netCapacity) > 85 ? 'Cao' :
                    computeUtilizationRate(draft.totalCapacity, draft.netCapacity) >= 60 ? 'Tối ưu' :
                    computeUtilizationRate(draft.totalCapacity, draft.netCapacity) >= 40 ? 'Thấp' : 'Nhàn rỗi',
                    color: computeUtilizationRate(draft.totalCapacity, draft.netCapacity) > 85 ? '#ef4444' :
                      computeUtilizationRate(draft.totalCapacity, draft.netCapacity) >= 40 ? '#059669' : '#d97706' },
                ].map(s => (
                  <div key={s.label} className={`p-2.5 rounded-xl border text-center ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                    <p className="text-[14px]" style={{ fontWeight: 800, color: s.color }}>{s.value}</p>
                    <p className="text-[9px] text-gray-400" style={{ fontWeight: 500 }}>{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={`px-6 py-4 border-t flex items-center gap-3 shrink-0 ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-white'}`}>
          <button type="button" onClick={handleReset} disabled={!hasChanges}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12px] border transition-colors disabled:opacity-30 ${isDark ? 'border-gray-700 text-gray-400 hover:bg-gray-800' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
            style={{ fontWeight: 600 }}>
            <Undo2 className="w-3.5 h-3.5" /> Reset
          </button>
          <div className="flex-1" />
          <button type="button" onClick={onClose}
            className={`px-4 py-2.5 rounded-xl text-[12px] border transition-colors ${isDark ? 'border-gray-700 text-gray-400 hover:bg-gray-800' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
            style={{ fontWeight: 600 }}>Hủy</button>
          <button type="button" onClick={handleSave} disabled={!hasChanges}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-[12px] text-white shadow-md hover:shadow-lg transition-all disabled:opacity-40"
            style={{ background: PRIMARY, fontWeight: 700 }}>
            <Save className="w-4 h-4" /> Lưu thay đổi
          </button>
        </div>
      </motion.div>
    </>,
    document.body
  );
}