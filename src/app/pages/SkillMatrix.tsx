import { useState, useMemo, useRef, useEffect, Fragment, createContext, useContext } from 'react';
import { NavLink } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Star, MapPin, Calendar, ChevronDown, ChevronUp, ChevronRight, Users, Briefcase,
  Target, AlertTriangle, Eye, BarChart3, Grid3X3,
  X, UserCheck, BookOpen,
  Clock, Award, Filter as FilterIcon,
  Pencil, History, Trash2, UserPlus, Download, CheckSquare,
  Zap
} from 'lucide-react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, CartesianGrid, Legend
} from 'recharts';
import type { BAProfile, Skill } from '../data/mock-data';
import { useAppData } from '../data/AppDataContext';
import { useActivityLog } from '../data/ActivityLogContext';
import { useTheme } from '../data/ThemeContext';
import { EditBAModal } from '../components/EditBAModal';

// ─── BA Data Context ─────────────────────────────────────────
interface BAContextType {
  baData: BAProfile[];
  onEditBA: (ba: BAProfile) => void;
  onDeleteBA: (baId: string) => void;
  onBulkDeleteBA: (baIds: string[]) => void;
  onUpdateBAField: (baId: string, field: string, value: any) => void;
  onUpdateSkillLevel: (baId: string, skillName: string, level: number) => void;
  onAddSkillToBA: (baId: string, skill: Skill) => void;
  editLog: EditLogEntry[];
}
interface EditLogEntry {
  baId: string;
  baName: string;
  field: string;
  timestamp: Date;
}
const BAContext = createContext<BAContextType>({
  baData: [],
  onEditBA: () => {},
  onDeleteBA: () => {},
  onBulkDeleteBA: () => {},
  onUpdateBAField: () => {},
  onUpdateSkillLevel: () => {},
  onAddSkillToBA: () => {},
  editLog: [],
});
const useBA = () => useContext(BAContext);

const PRIMARY = '#006dc0';
const PRIMARY_DARK = '#005a9e';
const PRIMARY_LIGHT = '#e8f4fd';

const SENIORITY_COLORS: Record<string, string> = { Lead: '#06b6d4', Senior: '#8b5cf6', Mid: '#3b82f6', Junior: '#f97316' };
const SENIORITY_ORDER = ['Lead', 'Senior', 'Mid', 'Junior'];

type TabKey = 'overview' | 'profiles' | 'heatmap' | 'gap' | 'calendar';

const TABS: { key: TabKey; label: string; icon: React.ElementType; desc: string }[] = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, desc: 'KPI & Phân tích' },
  { key: 'profiles', label: 'Profile 360°', icon: Users, desc: 'Hồ sơ chi tiết' },
  { key: 'heatmap', label: 'Skill Heatmap', icon: Grid3X3, desc: 'Ma trận kỹ năng' },
  { key: 'gap', label: 'Gap Analysis', icon: Target, desc: 'Phân tích thiếu hụt' },
  { key: 'calendar', label: 'Availability', icon: Calendar, desc: 'Lịch khả dụng' },
];

// ─── Utility Helpers ─────────────────────────────────────────
function getUtilColor(rate: number) {
  if (rate > 90) return '#ef4444';
  if (rate > 85) return '#f97316';
  if (rate >= 60) return '#059669';
  if (rate >= 40) return '#3b82f6';
  return '#d97706';
}

function getUtilLabel(rate: number) {
  if (rate > 90) return 'Quá tải';
  if (rate > 85) return 'Cao';
  if (rate >= 60) return 'Tối ưu';
  if (rate >= 40) return 'Thấp';
  return 'Nhàn rỗi';
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).slice(-2).join('');
}

function daysSince(dateStr: string) {
  return Math.round((Date.now() - new Date(dateStr).getTime()) / 86400000);
}

// ─── KPI Card ────────────────────────────────────────────────
function KPICard({ icon: Icon, label, value, sub, color, delay }: {
  icon: React.ElementType; label: string; value: string | number; sub: string; color: string; delay: number;
}) {
  const { isDark } = useTheme();
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay }}
      className={`rounded-2xl border p-5 transition-all duration-300 ${isDark ? 'bg-gray-900 border-gray-700 hover:shadow-lg hover:border-gray-600' : 'bg-white border-gray-200/80 hover:shadow-lg hover:border-gray-300/80'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}12`, color }}>
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: `${color}10`, color, fontWeight: 600 }}>{sub}</span>
      </div>
      <p className={`text-[28px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 800, letterSpacing: '-0.02em' }}>{value}</p>
      <p className={`text-[11px] mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 500 }}>{label}</p>
    </motion.div>
  );
}

// ─── Mini Radar (for profile cards) ──────────────────────────
function MiniRadar({ skills, size = 120 }: { skills: { name: string; level: number }[]; size?: number }) {
  const { isDark } = useTheme();
  const data = skills.slice(0, 6).map(s => ({ subject: s.name.length > 8 ? s.name.slice(0, 7) + '…' : s.name, A: s.level, fullMark: 5 }));
  return (
    <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%" width={size} height={size}>
      <PolarGrid key="grid" stroke={isDark ? '#334155' : '#e5e7eb'} />
      <PolarAngleAxis key="angle" dataKey="subject" tick={{ fontSize: 8, fill: isDark ? '#94a3b8' : '#9ca3af' }} />
      <PolarRadiusAxis key="radius" angle={90} domain={[0, 5]} tick={false} axisLine={false} />
      <Radar key="radar-a" dataKey="A" stroke={PRIMARY} fill={PRIMARY} fillOpacity={0.2} strokeWidth={1.5} />
    </RadarChart>
  );
}

// ─── Circular Progress ───────────────────────────────────────
function CircularProgress({ value, size = 52, strokeWidth = 4, color }: { value: number; size?: number; strokeWidth?: number; color: string }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-gray-200 dark:text-gray-700" />
        <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeLinecap="round" initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, delay: 0.3 }} style={{ strokeDasharray: circumference }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[12px]" style={{ fontWeight: 800, color }}>{value}%</span>
      </div>
    </div>
  );
}

// ─── Overview Tab ────────────────────────────────────────────
function OverviewTab() {
  const { isDark } = useTheme();
  const { baData: baProfiles, onEditBA } = useBA();
  const activeBAs = baProfiles.filter(b => !b.onLeave).length;
  const avgUtil = Math.round(baProfiles.reduce((a, b) => a + b.utilizationRate, 0) / baProfiles.length);
  const allSkills: Record<string, { total: number; count: number }> = {};
  baProfiles.forEach(b => b.skills.forEach(s => {
    if (!allSkills[s.name]) allSkills[s.name] = { total: 0, count: 0 };
    allSkills[s.name].total += s.level;
    allSkills[s.name].count++;
  }));
  const skillList = Object.entries(allSkills).map(([name, { total, count }]) => ({
    name, avg: Math.round(total / count * 10) / 10, count, coverage: Math.round(count / baProfiles.length * 100)
  })).sort((a, b) => b.count - a.count);
  const avgSkillScore = Math.round(skillList.reduce((a, s) => a + s.avg, 0) / skillList.length * 10) / 10;
  const allDomains = Array.from(new Set(baProfiles.flatMap(b => b.domains)));
  const domainData = allDomains.map(d => ({ name: d, count: baProfiles.filter(b => b.domains.includes(d)).length })).sort((a, b) => b.count - a.count);
  const seniorityData = SENIORITY_ORDER.map(s => ({ name: s, value: baProfiles.filter(b => b.seniority === s).length, color: SENIORITY_COLORS[s] }));
  const overloaded = baProfiles.filter(b => b.utilizationRate > 85).length;
  const idle = baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave).length;

  // Top performers
  const topPerformers = [...baProfiles].filter(b => !b.onLeave && b.utilizationRate >= 60 && b.utilizationRate <= 85)
    .sort((a, b) => b.skills.reduce((s, sk) => s + sk.level, 0) - a.skills.reduce((s, sk) => s + sk.level, 0)).slice(0, 5);

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KPICard icon={Users} label="Tổng BA" value={baProfiles.length} sub={`${activeBAs} active`} color={PRIMARY} delay={0} />
        <KPICard icon={Star} label="Avg Skill Score" value={avgSkillScore} sub="/5.0" color="#8b5cf6" delay={0.05} />
        <KPICard icon={BookOpen} label="Skills tracked" value={skillList.length} sub={`${Math.round(skillList.filter(s => s.coverage > 50).length / skillList.length * 100)}% phổ biến`} color="#059669" delay={0.1} />
        <KPICard icon={MapPin} label="Domains" value={allDomains.length} sub="ngành" color="#d97706" delay={0.15} />
        <KPICard icon={AlertTriangle} label="Quá tải" value={overloaded} sub="BA >85%" color="#ef4444" delay={0.2} />
        <KPICard icon={Clock} label="Nhàn rỗi" value={idle} sub="BA <40%" color="#f97316" delay={0.25} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Skill Coverage */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className={`lg:col-span-2 rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Phân bố kỹ năng đội ngũ</h3>
              <p className="text-[11px] text-gray-400 mt-0.5">Số BA sở hữu & mức trung bình</p>
            </div>
            <span className="text-[10px] px-2 py-1 rounded-full bg-gray-50 border border-gray-100 text-gray-500" style={{ fontWeight: 500 }}>
              {skillList.length} skills
            </span>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillList.slice(0, 12)} layout="vertical" margin={{ left: 0, right: 20 }}>
                <CartesianGrid key="grid" strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#f3f4f6'} horizontal={false} />
                <XAxis key="x" type="number" domain={[0, 20]} tick={{ fontSize: 10, fill: isDark ? '#64748b' : '#9ca3af' }} axisLine={false} />
                <YAxis key="y" type="category" dataKey="name" width={90} tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#6b7280' }} axisLine={false} />
                <Tooltip key="tooltip" contentStyle={{ fontSize: 11, borderRadius: 12, border: `1px solid ${isDark ? '#334155' : '#e5e7eb'}`, background: isDark ? '#1e293b' : '#fff', color: isDark ? '#e2e8f0' : '#334155' }}
                  formatter={(val: number, name: string) => [name === 'count' ? `${val} BA` : `${val}/5`, name === 'count' ? 'Số BA' : 'Avg Level']} />
                <Bar key="bar-count" dataKey="count" fill={PRIMARY} radius={[0, 6, 6, 0]} barSize={14} name="Số BA" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Seniority Donut */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
          <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Cơ cấu Seniority</h3>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie key="pie-seniority" data={seniorityData} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={4} dataKey="value" stroke="none">
                  {seniorityData.map((entry, i) => <Cell key={`cell-${i}`} fill={entry.color} />)}
                </Pie>
                <Tooltip key="tooltip" contentStyle={{ fontSize: 11, borderRadius: 12, border: `1px solid ${isDark ? '#334155' : '#e5e7eb'}`, background: isDark ? '#1e293b' : '#fff', color: isDark ? '#e2e8f0' : '#334155' }}
                  formatter={(v: number) => [`${v} BA`, 'Số lượng']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-2 justify-center">
            {seniorityData.map(s => (
              <div key={s.name} className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{s.name}: {s.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Domain Map */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className={`lg:col-span-2 rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
          <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Domain Coverage Map</h3>
          <div className="space-y-2.5">
            {domainData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-3">
                <span className={`text-[11px] w-[80px] truncate ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{d.name}</span>
                <div className={`flex-1 h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${d.count / baProfiles.length * 100}%` }}
                    transition={{ duration: 0.6, delay: 0.4 + i * 0.04 }}
                    className="h-full rounded-full" style={{ background: `hsl(${210 + i * 15}, 70%, 50%)` }} />
                </div>
                <span className="text-[11px] text-gray-400 w-[40px] text-right" style={{ fontWeight: 600 }}>{d.count} BA</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Top Performers */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}
          className={`lg:col-span-3 rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Top Performers</h3>
              <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>BA có skill score cao + utilization tối ưu (60-85%)</p>
            </div>
            <Award className="w-5 h-5" style={{ color: '#d97706' }} />
          </div>
          <div className="space-y-2">
            {topPerformers.map((ba, i) => {
              const totalSkill = ba.skills.reduce((a, s) => a + s.level, 0);
              const avgSk = Math.round(totalSkill / ba.skills.length * 10) / 10;
              return (
                <motion.div key={ba.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.06 }}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-colors border ${isDark ? 'border-transparent hover:bg-gray-800 hover:border-gray-700' : 'border-transparent hover:bg-gray-50 hover:border-gray-100'}`}>
                  <span className="text-[14px] w-6 text-center" style={{ fontWeight: 800, color: i === 0 ? '#d97706' : i === 1 ? '#9ca3af' : i === 2 ? '#b45309' : '#d1d5db' }}>
                    {i + 1}
                  </span>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[11px] shrink-0"
                    style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
                  <div className="flex-1 min-w-0">
                    <NavLink to={`/ba/${ba.id}`} className={`text-[12px] truncate hover:underline block ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 600 }}>{ba.name}</NavLink>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${SENIORITY_COLORS[ba.seniority]}15`, color: SENIORITY_COLORS[ba.seniority], fontWeight: 600 }}>{ba.seniority}</span>
                      <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{ba.skills.length} skills</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-center">
                      <p className="text-[14px]" style={{ fontWeight: 700, color: '#8b5cf6' }}>{avgSk}</p>
                      <p className="text-[8px] text-gray-400">Avg Skill</p>
                    </div>
                    <CircularProgress value={ba.utilizationRate} size={40} strokeWidth={3} color={getUtilColor(ba.utilizationRate)} />
                    <button onClick={() => onEditBA(ba)}
                      className="p-1.5 rounded-lg hover:bg-blue-50 transition-all group/qe" title="Chỉnh sửa nhanh">
                      <Pencil className="w-3.5 h-3.5 text-gray-300 group-hover/qe:text-blue-500 transition-colors" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Needs Attention — Quick Actions */}
      {(baProfiles.filter(b => b.utilizationRate > 85).length > 0 || baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave).length > 0) && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
          className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5" style={{ color: '#ef4444' }} />
            <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Cần xử lý ngay</h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-50 text-red-500 border border-red-100" style={{ fontWeight: 600 }}>
              {baProfiles.filter(b => b.utilizationRate > 85).length + baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave).length} BA
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Overloaded BAs */}
            {baProfiles.filter(b => b.utilizationRate > 85).map(ba => (
              <div key={ba.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${isDark ? 'bg-red-900/10 border-red-900/30 hover:bg-red-900/20' : 'bg-red-50/50 border-red-100 hover:bg-red-50'}`}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] shrink-0"
                  style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
                <div className="flex-1 min-w-0">
                  <NavLink to={`/ba/${ba.id}`} className={`text-[12px] truncate hover:underline block ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 600 }}>{ba.name}</NavLink>
                  <p className="text-[10px] text-red-500" style={{ fontWeight: 500 }}>🔴 Quá tải — {ba.utilizationRate}% utilization, trống {ba.netCapacity}h</p>
                </div>
                <button onClick={() => onEditBA(ba)}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] bg-white text-red-600 hover:bg-red-100 transition-all border border-red-200 shadow-sm"
                  style={{ fontWeight: 600 }}>
                  <Pencil className="w-3 h-3" /> Điều chỉnh
                </button>
              </div>
            ))}
            {/* Idle BAs */}
            {baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave).map(ba => (
              <div key={ba.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${isDark ? 'bg-amber-900/10 border-amber-900/30 hover:bg-amber-900/20' : 'bg-amber-50/50 border-amber-100 hover:bg-amber-50'}`}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] shrink-0"
                  style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
                <div className="flex-1 min-w-0">
                  <NavLink to={`/ba/${ba.id}`} className={`text-[12px] truncate hover:underline block ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 600 }}>{ba.name}</NavLink>
                  <p className="text-[10px] text-amber-600" style={{ fontWeight: 500 }}>💤 Nhàn rỗi — {ba.utilizationRate}% utilization, trống {ba.netCapacity}h</p>
                </div>
                <button onClick={() => onEditBA(ba)}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] bg-white text-amber-600 hover:bg-amber-100 transition-all border border-amber-200 shadow-sm"
                  style={{ fontWeight: 600 }}>
                  <Pencil className="w-3 h-3" /> Phân bổ
                </button>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ─── Profile Card (Enhanced) ─────────────────────────────────
function ProfileCard({ ba, isExpanded, onToggle, isCompareMode, isSelected, onSelect }: {
  ba: BAProfile; isExpanded: boolean; onToggle: () => void;
  isCompareMode: boolean; isSelected: boolean; onSelect: () => void;
}) {
  const { onEditBA, onDeleteBA } = useBA();
  const { projects } = useAppData();
  const { isDark } = useTheme();
  const projList = ba.currentProjects.map(pid => projects.find(p => p.id === pid)).filter(Boolean);
  const totalSkillScore = ba.skills.reduce((a, s) => a + s.level, 0);
  const avgSkill = Math.round(totalSkillScore / ba.skills.length * 10) / 10;
  const tenure = Math.round(daysSince(ba.joinDate) / 365 * 10) / 10;
  const techSkills = ba.skills.filter(s => s.category === 'technical');
  const softSkills = ba.skills.filter(s => s.category === 'soft');

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className={`rounded-2xl border overflow-hidden transition-all duration-300 ${
        isDark ? 'bg-gray-900' : 'bg-white'
      } ${
        isSelected ? 'border-blue-300 ring-2 ring-blue-100 shadow-lg' : isDark ? 'border-gray-700 hover:shadow-md hover:border-gray-600' : 'border-gray-200/80 hover:shadow-md hover:border-gray-300/80'
      }`}>
      {/* Header */}
      <div className="p-4 cursor-pointer" onClick={isCompareMode ? onSelect : onToggle}>
        <div className="flex items-center gap-3">
          {isCompareMode && (
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
              isSelected ? 'bg-blue-500 border-blue-500' : 'border-gray-300'}`}>
              {isSelected && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-2.5 h-2.5 rounded-full bg-white" />}
            </div>
          )}
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white text-[13px] shrink-0 shadow-sm"
            style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <NavLink to={`/ba/${ba.id}`} onClick={(e) => e.stopPropagation()} className={`text-[13px] truncate hover:underline ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{ba.name}</NavLink>
              {ba.onLeave && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700" style={{ fontWeight: 600 }}>Nghỉ phép</span>}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: `${SENIORITY_COLORS[ba.seniority]}12`, color: SENIORITY_COLORS[ba.seniority], fontWeight: 600 }}>{ba.seniority} • {ba.role}</span>
              <span className="text-[10px] text-gray-300">•</span>
              <span className="text-[10px] text-gray-400">{tenure}y kinh nghiệm</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!isCompareMode && (
              <>
                <button onClick={(e) => { e.stopPropagation(); onEditBA(ba); }}
                  className={`p-2 rounded-xl transition-all group/edit ${isDark ? 'hover:bg-blue-900/30' : 'hover:bg-blue-50'}`} title="Chỉnh sửa hồ sơ">
                  <Pencil className={`w-4 h-4 group-hover/edit:text-blue-500 transition-colors ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                </button>
                <button onClick={(e) => { e.stopPropagation(); onDeleteBA(ba.id); }}
                  className={`p-2 rounded-xl transition-all group/del ${isDark ? 'hover:bg-red-900/30' : 'hover:bg-red-50'}`} title="Xóa BA">
                  <Trash2 className={`w-4 h-4 group-hover/del:text-red-500 transition-colors ${isDark ? 'text-gray-600' : 'text-gray-200'}`} />
                </button>
              </>
            )}
            <CircularProgress value={ba.utilizationRate} size={44} strokeWidth={3.5} color={getUtilColor(ba.utilizationRate)} />
            {!isCompareMode && (isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />)}
          </div>
        </div>

        {/* Quick Tags */}
        <div className="flex items-center gap-1.5 mt-3 overflow-x-auto pb-0.5">
          {ba.skills.slice(0, 4).map(s => (
            <span key={s.name} className={`shrink-0 text-[9px] px-2 py-1 rounded-full border ${isDark ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-gray-50 border-gray-100 text-gray-500'}`} style={{ fontWeight: 500 }}>
              {s.name} <span style={{ color: PRIMARY, fontWeight: 700 }}>{s.level}</span>
            </span>
          ))}
          {ba.skills.length > 4 && <span className="shrink-0 text-[9px] px-2 py-1 rounded-full bg-blue-50 text-blue-500" style={{ fontWeight: 500 }}>+{ba.skills.length - 4}</span>}
          <span className="mx-1 text-gray-200">|</span>
          {ba.domains.slice(0, 2).map(d => (
            <span key={d} className="shrink-0 text-[9px] px-2 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600" style={{ fontWeight: 500 }}>{d}</span>
          ))}
        </div>
      </div>

      {/* Expanded Detail */}
      <AnimatePresence>
        {isExpanded && !isCompareMode && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }} className="overflow-hidden">
            <div className={`border-t p-4 space-y-5 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Left: Radar */}
                <div>
                  <p className={`text-[11px] mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>Biểu đồ kỹ năng</p>
                  <div className="flex justify-center">
                    <MiniRadar skills={ba.skills} size={180} />
                  </div>
                  <div className="flex items-center justify-center gap-4 mt-2">
                    <div className="text-center">
                      <p className="text-[18px]" style={{ fontWeight: 800, color: '#8b5cf6' }}>{avgSkill}</p>
                      <p className="text-[9px] text-gray-400">Avg Score</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[18px]" style={{ fontWeight: 800, color: PRIMARY }}>{ba.skills.length}</p>
                      <p className="text-[9px] text-gray-400">Skills</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[18px]" style={{ fontWeight: 800, color: '#059669' }}>{ba.skills.filter(s => s.level >= 4).length}</p>
                      <p className="text-[9px] text-gray-400">Expert (4+)</p>
                    </div>
                  </div>
                </div>

                {/* Right: Details */}
                <div className="space-y-4">
                  {/* Technical Skills */}
                  <div>
                    <p className="text-[10px] text-gray-400 mb-2" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>KỸ NĂNG CHUYÊN MÔN</p>
                    <div className="space-y-1.5">
                      {techSkills.map(s => (
                        <div key={s.name} className="flex items-center gap-2">
                          <span className={`text-[11px] w-[100px] truncate ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 500 }}>{s.name}</span>
                          <div className={`flex-1 h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                            <motion.div initial={{ width: 0 }} animate={{ width: `${s.level / 5 * 100}%` }} transition={{ duration: 0.6 }}
                              className="h-full rounded-full" style={{ background: s.level >= 4 ? PRIMARY : s.level >= 3 ? '#3b82f6' : '#93c5fd' }} />
                          </div>
                          <div className="flex gap-0.5">
                            {Array.from({ length: 5 }, (_, i) => (
                              <Star key={i} className="w-2.5 h-2.5" style={{ color: i < s.level ? '#f59e0b' : '#e5e7eb', fill: i < s.level ? '#f59e0b' : 'none' }} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Soft Skills */}
                  {softSkills.length > 0 && (
                    <div>
                      <p className="text-[10px] text-gray-400 mb-2" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>KỸ NĂNG MỀM</p>
                      <div className="flex flex-wrap gap-1.5">
                        {softSkills.map(s => (
                          <span key={s.name} className="text-[10px] px-2.5 py-1 rounded-full border" style={{
                            fontWeight: 500,
                            background: s.level >= 4 ? '#fef3c7' : '#f9fafb',
                            borderColor: s.level >= 4 ? '#fde68a' : '#e5e7eb',
                            color: s.level >= 4 ? '#92400e' : '#6b7280',
                          }}>
                            {s.name} {'⭐'.repeat(Math.min(s.level, 3))}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Domains */}
                  <div>
                    <p className="text-[10px] text-gray-400 mb-2" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>DOMAIN EXPERTISE</p>
                    <div className="flex flex-wrap gap-1.5">
                      {ba.domains.map(d => (
                        <span key={d} className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100" style={{ fontWeight: 500 }}>
                          <MapPin className="w-3 h-3 inline mr-1" />{d}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Capacity & Projects */}
              <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                {/* Capacity */}
                <div>
                  <p className={`text-[10px] mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600, letterSpacing: '0.05em' }}>CAPACITY HIỆN TẠI</p>
                  <div className={`flex items-center gap-4 p-3 rounded-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                    <CircularProgress value={ba.utilizationRate} size={56} strokeWidth={4} color={getUtilColor(ba.utilizationRate)} />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Trạng thái</span>
                        <span className="px-2 py-0.5 rounded-full" style={{
                          background: `${getUtilColor(ba.utilizationRate)}15`,
                          color: getUtilColor(ba.utilizationRate), fontWeight: 600, fontSize: 10
                        }}>{getUtilLabel(ba.utilizationRate)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Đã dùng</span>
                        <span style={{ fontWeight: 600 }}>{ba.totalCapacity - ba.netCapacity}h / {ba.totalCapacity}h</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Còn trống</span>
                        <span style={{ fontWeight: 700, color: ba.netCapacity > 16 ? '#059669' : ba.netCapacity > 8 ? '#d97706' : '#ef4444' }}>{ba.netCapacity}h/tuần</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Current Projects */}
                <div>
                  <p className="text-[10px] text-gray-400 mb-2" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>DỰ ÁN HIỆN TẠI ({projList.length})</p>
                  {projList.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-center">
                      <p className="text-[11px] text-amber-700" style={{ fontWeight: 500 }}>Chưa được assign dự án</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {projList.map(p => p && (
                        <div key={p.id} className={`flex items-center gap-2 p-2.5 rounded-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                          <Briefcase className="w-3.5 h-3.5 shrink-0" style={{ color: PRIMARY }} />
                          <div className="flex-1 min-w-0">
                            <p className={`text-[11px] truncate ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{p.name}</p>
                            <p className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{p.client} • {p.currentPhase}</p>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full shrink-0" style={{
                            background: p.status === 'In Progress' ? '#f0fdf4' : p.status === 'UAT' ? '#fffbeb' : '#f9fafb',
                            color: p.status === 'In Progress' ? '#059669' : p.status === 'UAT' ? '#d97706' : '#6b7280', fontWeight: 600
                          }}>{p.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Meta */}
              <div className={`flex items-center gap-4 text-[10px] pt-2 border-t ${isDark ? 'text-gray-500 border-gray-800' : 'text-gray-400 border-gray-100'}`}>
                <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Tham gia: {new Date(ba.joinDate).toLocaleDateString('vi-VN')}</span>
                <span>({tenure} năm)</span>
                <span className="flex items-center gap-1">{ba.onLeave ? '🏖️ Đang nghỉ phép' : '🟢 Đang làm việc'}</span>
                <NavLink to={`/ba/${ba.id}`} onClick={(e) => e.stopPropagation()}
                  className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] transition-all hover:bg-blue-50 hover:shadow-sm"
                  style={{ color: PRIMARY, fontWeight: 600 }}>
                  <Eye className="w-3 h-3" /> Xem chi tiết
                  <ChevronRight className="w-3 h-3" />
                </NavLink>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Compare Panel ───────────────────────────────────────────
function ComparePanel({ bas, onClose }: { bas: BAProfile[]; onClose: () => void }) {
  const { isDark } = useTheme();
  if (bas.length !== 2) return null;
  const [a, b] = bas;
  const avgA = Math.round(a.skills.reduce((s, sk) => s + sk.level, 0) / a.skills.length * 10) / 10;
  const avgB = Math.round(b.skills.reduce((s, sk) => s + sk.level, 0) / b.skills.length * 10) / 10;
  const allSkillNames = Array.from(new Set([...a.skills.map(s => s.name), ...b.skills.map(s => s.name)]));
  const radarData = allSkillNames.slice(0, 8).map(name => ({
    subject: name.length > 7 ? name.slice(0, 6) + '…' : name,
    A: a.skills.find(s => s.name === name)?.level || 0,
    B: b.skills.find(s => s.name === name)?.level || 0,
    fullMark: 5,
  }));

  const metrics = [
    { label: 'Utilization', a: `${a.utilizationRate}%`, b: `${b.utilizationRate}%`, winner: a.utilizationRate <= 85 && a.utilizationRate >= 60 ? (b.utilizationRate > 85 || b.utilizationRate < 60 ? 'a' : 'tie') : (b.utilizationRate <= 85 && b.utilizationRate >= 60 ? 'b' : 'tie') },
    { label: 'Avg Skill', a: String(avgA), b: String(avgB), winner: avgA > avgB ? 'a' : avgB > avgA ? 'b' : 'tie' },
    { label: 'Số skills', a: String(a.skills.length), b: String(b.skills.length), winner: a.skills.length > b.skills.length ? 'a' : b.skills.length > a.skills.length ? 'b' : 'tie' },
    { label: 'Capacity trống', a: `${a.netCapacity}h`, b: `${b.netCapacity}h`, winner: a.netCapacity > b.netCapacity ? 'a' : b.netCapacity > a.netCapacity ? 'b' : 'tie' },
    { label: 'Dự án', a: String(a.currentProjects.length), b: String(b.currentProjects.length), winner: 'tie' },
    { label: 'Domains', a: String(a.domains.length), b: String(b.domains.length), winner: a.domains.length > b.domains.length ? 'a' : b.domains.length > a.domains.length ? 'b' : 'tie' },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
      className={`rounded-2xl border shadow-xl p-6 mb-6 ${isDark ? 'bg-gray-900 border-blue-800' : 'bg-white border-blue-200'}`}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Eye className="w-5 h-5" style={{ color: PRIMARY }} />
          <h3 className={`text-[15px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>So sánh 2 BA</h3>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"><X className="w-4 h-4 text-gray-400" /></button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Radar */}
        <div className="flex flex-col items-center">
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid key="grid" stroke="#e5e7eb" />
                <PolarAngleAxis key="angle" dataKey="subject" tick={{ fontSize: 9, fill: '#6b7280' }} />
                <PolarRadiusAxis key="radius" angle={90} domain={[0, 5]} tick={false} axisLine={false} />
                <Radar key="radar-a" dataKey="A" stroke={a.avatar} fill={a.avatar} fillOpacity={0.15} strokeWidth={2} name={a.name.split(' ').pop()} />
                <Radar key="radar-b" dataKey="B" stroke={b.avatar} fill={b.avatar} fillOpacity={0.15} strokeWidth={2} name={b.name.split(' ').pop()} />
                <Legend key="legend" iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Metrics Table */}
        <div className="lg:col-span-2">
          <div className="grid grid-cols-[auto_1fr_auto_1fr_auto] gap-y-2 gap-x-3 items-center">
            {/* Header */}
            <div />
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[9px]" style={{ background: a.avatar, fontWeight: 700 }}>{getInitials(a.name)}</div>
              <span className="text-[11px] text-gray-700" style={{ fontWeight: 600 }}>{a.name.split(' ').pop()}</span>
            </div>
            <div className="text-[10px] text-gray-300 text-center">VS</div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[9px]" style={{ background: b.avatar, fontWeight: 700 }}>{getInitials(b.name)}</div>
              <span className="text-[11px] text-gray-700" style={{ fontWeight: 600 }}>{b.name.split(' ').pop()}</span>
            </div>
            <div />

            {metrics.map(m => (
              <Fragment key={m.label}>
                <span className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>{m.label}</span>
                <span className={`text-[13px] text-center ${m.winner === 'a' ? 'text-emerald-600' : 'text-gray-600'}`} style={{ fontWeight: m.winner === 'a' ? 700 : 500 }}>{m.a}</span>
                <span className="text-[8px] text-gray-200 text-center">—</span>
                <span className={`text-[13px] text-center ${m.winner === 'b' ? 'text-emerald-600' : 'text-gray-600'}`} style={{ fontWeight: m.winner === 'b' ? 700 : 500 }}>{m.b}</span>
                <span className="text-[10px]">{m.winner === 'a' ? '✅' : m.winner === 'b' ? '✅' : '🤝'}</span>
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}



// ─── Profiles Tab ────────────────────────────────────────────
function ProfilesTab() {
  const { isDark } = useTheme();
  const { baData: baProfiles, onEditBA, onDeleteBA, onBulkDeleteBA, onUpdateBAField } = useBA();
  const [searchTerm, setSearchTerm] = useState('');
  const [seniorityFilter, setSeniorityFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'util' | 'skill' | 'capacity'>('name');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkMode, setIsBulkMode] = useState(false);

  const allDomains = useMemo(() => Array.from(new Set(baProfiles.flatMap(b => b.domains))).sort(), [baProfiles]);

  const filtered = useMemo(() => {
    let list = baProfiles.filter(ba => {
      const matchSearch = ba.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ba.skills.some(s => s.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        ba.domains.some(d => d.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchSeniority = seniorityFilter === 'all' || ba.seniority === seniorityFilter;
      const matchDomain = domainFilter === 'all' || ba.domains.includes(domainFilter);
      const matchStatus = statusFilter === 'all' ||
        (statusFilter === 'overloaded' && ba.utilizationRate > 85) ||
        (statusFilter === 'optimal' && ba.utilizationRate >= 40 && ba.utilizationRate <= 85) ||
        (statusFilter === 'idle' && ba.utilizationRate < 40 && !ba.onLeave) ||
        (statusFilter === 'leave' && ba.onLeave);
      return matchSearch && matchSeniority && matchDomain && matchStatus;
    });
    switch (sortBy) {
      case 'util': list.sort((a, b) => b.utilizationRate - a.utilizationRate); break;
      case 'skill': list.sort((a, b) => b.skills.reduce((s, sk) => s + sk.level, 0) / b.skills.length - a.skills.reduce((s, sk) => s + sk.level, 0) / a.skills.length); break;
      case 'capacity': list.sort((a, b) => b.netCapacity - a.netCapacity); break;
      default: list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [searchTerm, seniorityFilter, domainFilter, statusFilter, sortBy, baProfiles]);

  const toggleCompare = (id: string) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 2 ? [...prev, id] : prev);
  };

  const compareBAs = compareIds.map(id => baProfiles.find(b => b.id === id)!).filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className={`rounded-2xl border p-4 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 border w-72 transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:border-blue-500' : 'bg-gray-50 border-gray-200 focus-within:border-blue-300 focus-within:bg-white'}`}>
            <Search className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
            <input type="text" placeholder="Tìm theo tên, kỹ năng, domain..." className={`bg-transparent outline-none text-[12px] w-full ${isDark ? 'text-gray-200 placeholder:text-gray-600' : 'text-gray-700 placeholder:text-gray-400'}`}
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            {searchTerm && <button onClick={() => setSearchTerm('')} className="text-gray-300 hover:text-gray-400"><X className="w-3.5 h-3.5" /></button>}
          </div>
          <select className={`border rounded-xl px-3 py-2.5 text-[12px] outline-none transition-all ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300 focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-600 focus:border-blue-300'}`}
            value={seniorityFilter} onChange={e => setSeniorityFilter(e.target.value)}>
            <option value="all">Tất cả Level</option>
            {SENIORITY_ORDER.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className={`border rounded-xl px-3 py-2.5 text-[12px] outline-none transition-all ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300 focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-600 focus:border-blue-300'}`}
            value={domainFilter} onChange={e => setDomainFilter(e.target.value)}>
            <option value="all">Tất cả Domain</option>
            {allDomains.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className={`border rounded-xl px-3 py-2.5 text-[12px] outline-none transition-all ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300 focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-600 focus:border-blue-300'}`}
            value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            <option value="overloaded">🔴 Quá tải (&gt;85%)</option>
            <option value="optimal">✅ Tối ưu (40-85%)</option>
            <option value="idle">💤 Nhàn rỗi (&lt;40%)</option>
            <option value="leave">🏖️ Nghỉ phép</option>
          </select>

          <div className="ml-auto flex items-center gap-2">
            <select className={`border rounded-xl px-3 py-2.5 text-[12px] outline-none ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-600'}`}
              value={sortBy} onChange={e => setSortBy(e.target.value as any)}>
              <option value="name">Sắp xếp: Tên</option>
              <option value="util">Sắp xếp: Utilization</option>
              <option value="skill">Sắp xếp: Skill Score</option>
              <option value="capacity">Sắp xếp: Capacity trống</option>
            </select>
            <button onClick={() => { setIsCompareMode(!isCompareMode); setCompareIds([]); }}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-[12px] border transition-all ${
                isCompareMode ? 'bg-blue-50 border-blue-200 text-blue-600' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
              }`} style={{ fontWeight: 600 }}>
              <Eye className="w-3.5 h-3.5" /> {isCompareMode ? 'Tắt so sánh' : 'So sánh'}
            </button>
            <button onClick={() => { setIsBulkMode(!isBulkMode); setSelectedIds([]); }}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-[12px] border transition-all ${
                isBulkMode ? 'bg-amber-50 border-amber-200 text-amber-600' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
              }`} style={{ fontWeight: 600 }}>
              <CheckSquare className="w-3.5 h-3.5" /> {isBulkMode ? 'Tắt chọn nhiều' : 'Chọn nhiều'}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <span className="text-[11px] text-gray-400">{filtered.length}/{baProfiles.length} BA</span>
          {isCompareMode && <span className="text-[11px] text-blue-500 ml-2" style={{ fontWeight: 500 }}>Chọn 2 BA để so sánh ({compareIds.length}/2)</span>}
          {isBulkMode && selectedIds.length > 0 && (
            <div className="flex items-center gap-2 ml-2">
              <span className="text-[11px] text-amber-600" style={{ fontWeight: 500 }}>Đã chọn {selectedIds.length} BA</span>
              <button onClick={() => setSelectedIds(filtered.map(b => b.id))}
                className="text-[10px] px-2 py-1 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors" style={{ fontWeight: 500 }}>Chọn tất cả</button>
              <button onClick={() => setSelectedIds([])}
                className="text-[10px] px-2 py-1 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors" style={{ fontWeight: 500 }}>Bỏ chọn</button>
              <span className="text-gray-200">|</span>
              <button onClick={() => selectedIds.forEach(id => onUpdateBAField(id, 'leave-toggle', true))}
                className="text-[10px] px-2.5 py-1 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 hover:bg-amber-100 transition-colors" style={{ fontWeight: 600 }}>
                🏖️ Đặt nghỉ phép
              </button>
              <button onClick={() => selectedIds.forEach(id => onUpdateBAField(id, 'leave-toggle', false))}
                className="text-[10px] px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-colors" style={{ fontWeight: 600 }}>
                🟢 Đặt làm việc
              </button>
              <button onClick={() => { onBulkDeleteBA(selectedIds); setSelectedIds([]); setIsBulkMode(false); }}
                className="text-[10px] px-2.5 py-1 rounded-lg bg-red-50 text-red-500 border border-red-200 hover:bg-red-100 transition-colors" style={{ fontWeight: 600 }}>
                🗑️ Xóa ({selectedIds.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compare Panel */}
      <AnimatePresence>
        {isCompareMode && compareIds.length === 2 && <ComparePanel bas={compareBAs} onClose={() => setCompareIds([])} />}
      </AnimatePresence>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map(ba => (
          <div key={ba.id} className="relative">
            {isBulkMode && (
              <button onClick={() => setSelectedIds(prev => prev.includes(ba.id) ? prev.filter(id => id !== ba.id) : [...prev, ba.id])}
                className="absolute top-3 left-3 z-10 w-5 h-5 rounded flex items-center justify-center border-2 transition-colors"
                style={{
                  background: selectedIds.includes(ba.id) ? PRIMARY : 'white',
                  borderColor: selectedIds.includes(ba.id) ? PRIMARY : '#d1d5db',
                }}>
                {selectedIds.includes(ba.id) && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-white text-[10px]">✓</motion.div>}
              </button>
            )}
            <ProfileCard ba={ba} isExpanded={expandedId === ba.id} onToggle={() => setExpandedId(expandedId === ba.id ? null : ba.id)}
              isCompareMode={isCompareMode} isSelected={compareIds.includes(ba.id)} onSelect={() => toggleCompare(ba.id)} />
          </div>
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="text-center py-12">
          <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-[14px] text-gray-400" style={{ fontWeight: 500 }}>Không tìm thấy BA nào phù hợp</p>
        </div>
      )}
    </div>
  );
}

// ─── Heatmap Tab ─────────────────────────────────────────────
function HeatmapTab() {
  const { isDark } = useTheme();
  const { baData: baProfiles, onUpdateSkillLevel, onAddSkillToBA, onEditBA } = useBA();
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'technical' | 'soft'>('all');
  const [highlightSkill, setHighlightSkill] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{ baId: string; skill: string } | null>(null);

  const allSkills = useMemo(() => {
    const skills = new Set<string>();
    baProfiles.forEach(b => b.skills.forEach(s => {
      if (categoryFilter === 'all' || s.category === categoryFilter) skills.add(s.name);
    }));
    return Array.from(skills).sort();
  }, [categoryFilter, baProfiles]);

  const teamAvg = useMemo(() => {
    const totals: Record<string, { sum: number; count: number }> = {};
    baProfiles.forEach(b => b.skills.forEach(s => {
      if (!totals[s.name]) totals[s.name] = { sum: 0, count: 0 };
      totals[s.name].sum += s.level;
      totals[s.name].count++;
    }));
    return totals;
  }, [baProfiles]);

  const coverageMap = useMemo(() => {
    const result: Record<string, number> = {};
    allSkills.forEach(sk => {
      result[sk] = baProfiles.filter(b => b.skills.some(s => s.name === sk)).length;
    });
    return result;
  }, [allSkills, baProfiles]);

  const heatColor = (level: number) => {
    if (isDark) {
      if (level === 0) return { bg: '#1e293b', text: '#475569' };
      if (level === 1) return { bg: '#1e3a5f', text: '#60a5fa' };
      if (level === 2) return { bg: '#1e40af40', text: '#93c5fd' };
      if (level === 3) return { bg: '#1d4ed840', text: '#bfdbfe' };
      if (level === 4) return { bg: '#2563eb60', text: '#ffffff' };
      return { bg: PRIMARY, text: '#ffffff' };
    }
    if (level === 0) return { bg: '#f9fafb', text: '#d1d5db' };
    if (level === 1) return { bg: '#dbeafe', text: '#3b82f6' };
    if (level === 2) return { bg: '#bfdbfe', text: '#2563eb' };
    if (level === 3) return { bg: '#93c5fd', text: '#1d4ed8' };
    if (level === 4) return { bg: '#60a5fa', text: '#ffffff' };
    return { bg: PRIMARY, text: '#ffffff' };
  };

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 flex items-center gap-4 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <div className="flex items-center gap-2">
          <FilterIcon className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
          <span className={`text-[12px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>Loại kỹ năng:</span>
        </div>
        {(['all', 'technical', 'soft'] as const).map(cat => (
          <button key={cat} onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-[11px] border transition-all ${
              categoryFilter === cat ? 'bg-blue-50 border-blue-200 text-blue-600' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
            }`} style={{ fontWeight: 600 }}>
            {cat === 'all' ? 'Tất cả' : cat === 'technical' ? 'Technical' : 'Soft skills'}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map(l => (
              <div key={l} className="flex items-center gap-1">
                <span className="w-4 h-4 rounded" style={{ background: heatColor(l).bg }} />
                <span className="text-[9px] text-gray-400">{l}</span>
              </div>
            ))}
          </div>
          <span className="text-[10px] text-gray-300">— = chưa có</span>
          <span className="text-[9px] px-2 py-1 rounded-full bg-blue-50 text-blue-500 border border-blue-100" style={{ fontWeight: 500 }}>
            💡 Click ô để chỉnh sửa
          </span>
        </div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
        className={`rounded-2xl border overflow-hidden shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className={isDark ? 'bg-gray-800/80' : 'bg-gray-50/80'}>
                <th className={`text-left py-3 px-4 sticky left-0 z-10 min-w-[160px] ${isDark ? 'text-gray-400 bg-gray-800/80' : 'text-gray-500 bg-gray-50/80'}`} style={{ fontWeight: 600 }}>BA</th>
                {allSkills.map(s => (
                  <th key={s} className={`px-1.5 py-3 text-center whitespace-nowrap cursor-pointer transition-colors ${highlightSkill === s ? 'bg-blue-50' : 'hover:bg-gray-100'}`}
                    style={{ fontWeight: 500, minWidth: 56 }} onClick={() => setHighlightSkill(highlightSkill === s ? null : s)}>
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[9px] text-gray-400" style={{ fontWeight: 600 }}>{Math.round(coverageMap[s] / baProfiles.length * 100)}%</span>
                      <span className={`text-[10px] ${highlightSkill === s ? 'text-blue-600' : 'text-gray-500'}`}>{s}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baProfiles.map(ba => (
                <tr key={ba.id} className={`border-t transition-colors group/hrow ${isDark ? 'border-gray-800 hover:bg-gray-800/50' : 'border-gray-50 hover:bg-gray-50/50'}`}>
                  <td className={`py-2.5 px-4 sticky left-0 z-10 ${isDark ? 'bg-gray-900' : 'bg-white'}`}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[8px] shrink-0"
                        style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
                      <div className="flex-1 min-w-0">
                        <NavLink to={`/ba/${ba.id}`} className={`text-[11px] hover:underline ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{ba.name.split(' ').slice(-2).join(' ')}</NavLink>
                        <span className={`text-[9px] ml-1.5 ${isDark ? 'text-gray-600' : 'text-gray-300'}`}>{ba.seniority}</span>
                      </div>
                      <button onClick={() => onEditBA(ba)}
                        className="p-1 rounded-md hover:bg-blue-50 transition-all opacity-0 group-hover/hrow:opacity-100" title="Chỉnh sửa BA">
                        <Pencil className="w-3 h-3 text-gray-300 hover:text-blue-500 transition-colors" />
                      </button>
                    </div>
                  </td>
                  {allSkills.map(skill => {
                    const found = ba.skills.find(s => s.name === skill);
                    const level = found?.level || 0;
                    const { bg, text } = heatColor(level);
                    const isHighlighted = highlightSkill === skill;
                    const isEditing = editingCell?.baId === ba.id && editingCell?.skill === skill;
                    return (
                      <td key={skill} className={`px-1.5 py-2.5 text-center ${isHighlighted ? 'bg-blue-50/50' : ''}`}>
                        {isEditing ? (
                          <div className="inline-flex items-center gap-0.5 bg-white border-2 border-blue-400 rounded-lg px-1 py-0.5 shadow-lg">
                            {[0, 1, 2, 3, 4, 5].map(v => (
                              <button key={v} onClick={() => {
                                if (v === 0 && level > 0) {
                                  // Remove skill — set to 0 means no skill
                                  onUpdateSkillLevel(ba.id, skill, 0);
                                } else if (v > 0) {
                                  if (level === 0) {
                                    // Determine category from existing skills
                                    const existingSkill = baProfiles.flatMap(b => b.skills).find(s => s.name === skill);
                                    const cat = existingSkill?.category || 'technical';
                                    onAddSkillToBA(ba.id, { name: skill, level: v, category: cat });
                                  } else {
                                    onUpdateSkillLevel(ba.id, skill, v);
                                  }
                                }
                                setEditingCell(null);
                              }}
                                className={`w-5 h-5 rounded text-[9px] transition-all ${v === level ? 'ring-2 ring-blue-400' : 'hover:bg-gray-100'}`}
                                style={{ background: v === 0 ? '#f9fafb' : heatColor(v).bg, color: v === 0 ? '#9ca3af' : heatColor(v).text, fontWeight: 700 }}>
                                {v || '✕'}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button onClick={() => setEditingCell({ baId: ba.id, skill })}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg transition-all hover:ring-2 hover:ring-blue-300 hover:shadow-sm cursor-pointer"
                            style={{ background: bg, color: text, fontWeight: level > 0 ? 700 : 400, fontSize: level > 0 ? 12 : 10 }}
                            title={`Click để chỉnh sửa • ${ba.name.split(' ').pop()} — ${skill}`}>
                            {level || '—'}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {/* Team Avg Row */}
              <tr className={`border-t-2 ${isDark ? 'border-gray-700 bg-gray-800/60' : 'border-gray-200 bg-gray-50/60'}`}>
                <td className={`py-3 px-4 sticky left-0 z-10 ${isDark ? 'bg-gray-800/60' : 'bg-gray-50/60'}`}>
                  <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 700 }}>📊 Team Avg</span>
                </td>
                {allSkills.map(skill => {
                  const data = teamAvg[skill];
                  const avg = data ? Math.round(data.sum / data.count * 10) / 10 : 0;
                  return (
                    <td key={skill} className="px-1.5 py-3 text-center">
                      <span className="text-[11px]" style={{ fontWeight: 700, color: avg >= 4 ? '#059669' : avg >= 3 ? PRIMARY : '#d97706' }}>{avg || '—'}</span>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Gap Analysis Tab ────────────────────────────────────────
function GapAnalysisTab() {
  const { isDark } = useTheme();
  const { baData: baProfiles, onEditBA } = useBA();
  const { projects } = useAppData();
  const [assignedPairs, setAssignedPairs] = useState<Record<string, string[]>>({});
  const projectGaps = useMemo(() => {
    return projects.filter(p => p.status === 'In Progress' || p.status === 'UAT' || p.status === 'Planning').map(proj => {
      const assignedBAs = proj.assignedBAs.map(id => baProfiles.find(b => b.id === id)).filter(Boolean) as BAProfile[];
      const teamSkills: Record<string, number> = {};
      assignedBAs.forEach(ba => ba.skills.forEach(s => {
        teamSkills[s.name] = Math.max(teamSkills[s.name] || 0, s.level);
      }));

      const gaps = proj.requiredSkills.map(sk => {
        const currentLevel = teamSkills[sk] || 0;
        const needed = 4; // target level
        const gap = Math.max(0, needed - currentLevel);
        const baWithSkill = baProfiles.filter(b => !b.onLeave && b.utilizationRate < 80 && b.skills.some(s => s.name === sk && s.level >= 3) && !proj.assignedBAs.includes(b.id));
        return { skill: sk, currentLevel, needed, gap, available: baWithSkill.slice(0, 3) };
      });

      return { project: proj, gaps, assignedBAs, overallCoverage: Math.round(gaps.filter(g => g.gap === 0).length / gaps.length * 100) };
    });
  }, [baProfiles, projects]);

  // Global skill gaps
  const globalGaps = useMemo(() => {
    const required: Record<string, number> = {};
    projects.filter(p => p.status !== 'Completed').forEach(p => p.requiredSkills.forEach(sk => { required[sk] = (required[sk] || 0) + 1; }));
    const supply: Record<string, number> = {};
    baProfiles.filter(b => !b.onLeave).forEach(b => b.skills.filter(s => s.level >= 3).forEach(s => { supply[s.name] = (supply[s.name] || 0) + 1; }));
    return Object.entries(required).map(([skill, demand]) => ({
      skill, demand, supply: supply[skill] || 0, gap: Math.max(0, demand - (supply[skill] || 0)),
      severity: demand > (supply[skill] || 0) * 1.5 ? 'high' : demand > (supply[skill] || 0) ? 'medium' : 'ok'
    })).sort((a, b) => b.gap - a.gap);
  }, [baProfiles, projects]);

  return (
    <div className="space-y-6">
      {/* Global Skill Demand vs Supply */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Demand vs Supply — Kỹ năng team</h3>
            <p className={`text-[11px] mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>So sánh yêu cầu dự án với khả năng BA (level ≥ 3)</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[10px] text-gray-400"><span className="w-3 h-3 rounded" style={{ background: PRIMARY }} /> Demand</span>
            <span className="flex items-center gap-1.5 text-[10px] text-gray-400"><span className="w-3 h-3 rounded" style={{ background: '#059669' }} /> Supply</span>
          </div>
        </div>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={globalGaps} margin={{ bottom: 5 }}>
              <CartesianGrid key="grid" strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#f3f4f6'} vertical={false} />
              <XAxis key="x" dataKey="skill" tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#6b7280' }} axisLine={false} />
              <YAxis key="y" tick={{ fontSize: 10, fill: isDark ? '#64748b' : '#9ca3af' }} axisLine={false} />
              <Tooltip key="tooltip" contentStyle={{ fontSize: 11, borderRadius: 12, border: `1px solid ${isDark ? '#334155' : '#e5e7eb'}`, background: isDark ? '#1e293b' : '#fff', color: isDark ? '#e2e8f0' : '#334155' }} />
              <Bar key="bar-demand" dataKey="demand" fill={PRIMARY} radius={[4, 4, 0, 0]} barSize={20} name="Demand (dự án)" />
              <Bar key="bar-supply" dataKey="supply" fill="#059669" radius={[4, 4, 0, 0]} barSize={20} name="Supply (BA có)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {/* Gap alerts */}
        <div className="flex flex-wrap gap-2 mt-4">
          {globalGaps.filter(g => g.severity !== 'ok').map(g => (
            <span key={g.skill} className={`text-[10px] px-2.5 py-1 rounded-full border ${
              g.severity === 'high' ? 'bg-red-50 border-red-200 text-red-600' : 'bg-amber-50 border-amber-200 text-amber-600'
            }`} style={{ fontWeight: 600 }}>
              {g.severity === 'high' ? '🔴' : '🟡'} {g.skill}: thiếu {g.gap} BA
            </span>
          ))}
          {globalGaps.every(g => g.severity === 'ok') && (
            <span className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600" style={{ fontWeight: 600 }}>
              ✅ Tất cả kỹ năng đủ supply!
            </span>
          )}
        </div>
      </motion.div>

      {/* Per-Project Gap Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {projectGaps.map((pg, pi) => (
          <motion.div key={pg.project.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + pi * 0.05 }}
            className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4" style={{ color: PRIMARY }} />
                <div>
                  <h4 className={`text-[13px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{pg.project.name}</h4>
                  <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{pg.project.client} • {pg.project.currentPhase} • {pg.assignedBAs.length} BA</p>
                </div>
              </div>
              <div className="text-center">
                <CircularProgress value={pg.overallCoverage} size={40} strokeWidth={3} color={pg.overallCoverage >= 80 ? '#059669' : pg.overallCoverage >= 50 ? '#d97706' : '#ef4444'} />
                <p className="text-[8px] text-gray-400 mt-0.5">Coverage</p>
              </div>
            </div>

            <div className="space-y-2">
              {pg.gaps.map(gap => (
                <div key={gap.skill} className="flex items-center gap-3">
                  <span className={`text-[11px] w-[90px] ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 500 }}>{gap.skill}</span>
                  <div className={`flex-1 h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                    <div className="h-full rounded-full" style={{
                      width: `${gap.currentLevel / gap.needed * 100}%`,
                      background: gap.gap === 0 ? '#059669' : gap.gap <= 1 ? '#d97706' : '#ef4444'
                    }} />
                  </div>
                  <span className="text-[10px] w-[40px] text-right" style={{ fontWeight: 600, color: gap.gap === 0 ? '#059669' : gap.gap <= 1 ? '#d97706' : '#ef4444' }}>
                    {gap.currentLevel}/{gap.needed}
                  </span>
                  {gap.gap > 0 && gap.available.length > 0 && (
                    <div className="flex items-center gap-1">
                      <div className="flex -space-x-1.5">
                        {gap.available.map(ba => {
                          const isAssigned = assignedPairs[pg.project.id]?.includes(ba.id);
                          return (
                            <button key={ba.id}
                              onClick={() => {
                                setAssignedPairs(prev => ({
                                  ...prev,
                                  [pg.project.id]: isAssigned
                                    ? (prev[pg.project.id] || []).filter(id => id !== ba.id)
                                    : [...(prev[pg.project.id] || []), ba.id]
                                }));
                              }}
                              className={`w-5 h-5 rounded-full border-2 text-[7px] text-white flex items-center justify-center transition-all ${isAssigned ? 'ring-2 ring-emerald-400 border-emerald-400 scale-110' : 'border-white hover:scale-110'}`}
                              style={{ background: isAssigned ? '#059669' : ba.avatar, fontWeight: 700 }}
                              title={isAssigned ? `✓ Đã gợi ý assign ${ba.name}` : `Click để gợi ý assign ${ba.name} (${ba.skills.find(s => s.name === gap.skill)?.level || 0}/5)`}>
                              {isAssigned ? '✓' : ba.name.split(' ').pop()?.[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Training Suggestions + Actions */}
            {pg.gaps.some(g => g.gap > 0) && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[9px] text-gray-400" style={{ fontWeight: 600 }}>💡 GỢI Ý & HÀNH ĐỘNG</p>
                  {assignedPairs[pg.project.id]?.length > 0 && (
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100" style={{ fontWeight: 600 }}>
                      ✓ {assignedPairs[pg.project.id].length} BA đã gợi ý
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {pg.gaps.filter(g => g.gap > 0 && g.available.length > 0).slice(0, 2).map(g => (
                    <div key={g.skill} className="flex items-center gap-2">
                      <p className="text-[10px] text-gray-500 flex-1">
                        <span style={{ color: PRIMARY, fontWeight: 600 }}>{g.skill}</span>: Bổ sung{' '}
                        <button onClick={() => onEditBA(g.available[0])} className="underline hover:text-blue-600 transition-colors" style={{ fontWeight: 600 }}>{g.available[0].name.split(' ').pop()}</button>{' '}
                        ({g.available[0].utilizationRate}% util, trống {g.available[0].netCapacity}h)
                      </p>
                      <button onClick={() => onEditBA(g.available[0])}
                        className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all border border-blue-100"
                        style={{ fontWeight: 600 }}>
                        <Pencil className="w-2.5 h-2.5" /> Xem & Sửa
                      </button>
                    </div>
                  ))}
                  {pg.gaps.filter(g => g.gap > 0 && g.available.length === 0).slice(0, 1).map(g => (
                    <p key={g.skill} className="text-[10px] text-amber-600">
                      ⚠️ <span style={{ fontWeight: 600 }}>{g.skill}</span>: Không có BA khả dụng — cần training hoặc tuyển mới
                    </p>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ─── Availability Calendar Tab ───────────────────────────────
function AvailabilityTab() {
  const { isDark } = useTheme();
  const { baData: baProfiles, onUpdateBAField, onEditBA } = useBA();
  const weeks = ['Tuần 09\n24/2', 'Tuần 10\n3/3', 'Tuần 11\n10/3', 'Tuần 12\n17/3', 'Tuần 13\n24/3', 'Tuần 14\n31/3'];
  const [editingCell, setEditingCell] = useState<{ baId: string; weekIdx: number } | null>(null);
  const [editValue, setEditValue] = useState('');

  // Use ref-based seed to avoid random changes on every render
  const seedRef = useRef<Record<string, number[]>>({});
  
  const calendarData = useMemo(() => {
    return baProfiles.map(ba => {
      const baseHours = ba.totalCapacity - ba.netCapacity;
      if (!seedRef.current[ba.id]) {
        seedRef.current[ba.id] = weeks.map(() => Math.round((Math.random() - 0.5) * 12));
      }
      const seeds = seedRef.current[ba.id];
      return {
        ba,
        weeks: weeks.map((_, wi) => {
          if (ba.onLeave && wi < 2) return { hours: 0, status: 'leave' as const };
          const variation = seeds[wi];
          const hours = Math.min(40, Math.max(0, baseHours + variation + wi * (seeds[wi] > 0 ? 2 : -1)));
          const util = hours / 40 * 100;
          return {
            hours: Math.round(hours),
            status: ba.onLeave ? 'leave' as const : util > 85 ? 'overloaded' as const : util >= 40 ? 'optimal' as const : 'idle' as const
          };
        })
      };
    });
  }, [baProfiles]);

  const statusColors = { overloaded: '#fee2e2', optimal: '#dcfce7', idle: '#fef3c7', leave: '#f3f4f6' };
  const statusText = { overloaded: '#ef4444', optimal: '#059669', idle: '#d97706', leave: '#9ca3af' };

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 flex items-center gap-4 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <Calendar className="w-5 h-5" style={{ color: PRIMARY }} />
        <div>
          <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Lịch Khả dụng 6 tuần</h3>
          <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Dự báo capacity theo tuần cho toàn bộ team</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {[
            { label: 'Quá tải', color: '#fee2e2', text: '#ef4444' },
            { label: 'Tối ưu', color: '#dcfce7', text: '#059669' },
            { label: 'Nhàn rỗi', color: '#fef3c7', text: '#d97706' },
            { label: 'Nghỉ phép', color: '#f3f4f6', text: '#9ca3af' },
          ].map(s => (
            <span key={s.label} className="flex items-center gap-1.5 text-[10px]" style={{ color: s.text, fontWeight: 500 }}>
              <span className="w-3 h-3 rounded" style={{ background: s.color, border: `1px solid ${s.text}20` }} />{s.label}
            </span>
          ))}
          <span className="text-[9px] px-2 py-1 rounded-full bg-blue-50 text-blue-500 border border-blue-100" style={{ fontWeight: 500 }}>
            💡 Click ô để chỉnh sửa
          </span>
        </div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
        className={`rounded-2xl border overflow-hidden shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className={isDark ? 'bg-gray-800/80' : 'bg-gray-50/80'}>
                <th className={`text-left py-3 px-4 sticky left-0 z-10 min-w-[180px] ${isDark ? 'text-gray-400 bg-gray-800/80' : 'text-gray-500 bg-gray-50/80'}`} style={{ fontWeight: 600 }}>BA</th>
                {weeks.map((w, i) => (
                  <th key={i} className="px-3 py-3 text-center text-gray-500 whitespace-pre-line" style={{ fontWeight: 500, minWidth: 90 }}>{w}</th>
                ))}
                <th className="px-3 py-3 text-center text-gray-500" style={{ fontWeight: 600, minWidth: 70 }}>Avg</th>
              </tr>
            </thead>
            <tbody>
              {calendarData.map(({ ba, weeks: weekData }) => {
                const avgHours = Math.round(weekData.reduce((a, w) => a + w.hours, 0) / weekData.length);
                return (
                  <tr key={ba.id} className={`border-t transition-colors group ${isDark ? 'border-gray-800 hover:bg-gray-800/30' : 'border-gray-50 hover:bg-gray-50/30'}`}>
                    <td className={`py-2.5 px-4 sticky left-0 z-10 ${isDark ? 'bg-gray-900' : 'bg-white'}`}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[9px] shrink-0"
                          style={{ background: ba.avatar, fontWeight: 700 }}>{getInitials(ba.name)}</div>
                        <div className="flex-1 min-w-0">
                          <NavLink to={`/ba/${ba.id}`} className={`text-[11px] hover:underline ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{ba.name.split(' ').slice(-2).join(' ')}</NavLink>
                          <span className={`text-[9px] ml-1 ${isDark ? 'text-gray-600' : 'text-gray-300'}`}>{ba.seniority}</span>
                        </div>
                        <button onClick={() => onEditBA(ba)} className="p-1 rounded-md hover:bg-blue-50 transition-all opacity-0 group-hover:opacity-100" title="Chỉnh sửa">
                          <Pencil className="w-3 h-3 text-gray-300 hover:text-blue-500 transition-colors" />
                        </button>
                      </div>
                    </td>
                    {weekData.map((w, wi) => {
                      const isCellEditing = editingCell?.baId === ba.id && editingCell?.weekIdx === wi;
                      return (
                        <td key={wi} className="px-3 py-2.5 text-center">
                          {isCellEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <input type="number" min={0} max={40} value={editValue}
                                onChange={e => setEditValue(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') {
                                    const newHours = Math.min(40, Math.max(0, Number(editValue)));
                                    const newUtil = Math.round(newHours / ba.totalCapacity * 100);
                                    onUpdateBAField(ba.id, 'capacity-adjust', { netCapacity: ba.totalCapacity - newHours, utilizationRate: newUtil });
                                    setEditingCell(null);
                                  }
                                  if (e.key === 'Escape') setEditingCell(null);
                                }}
                                autoFocus
                                className="w-12 h-8 rounded-lg border-2 border-blue-400 text-center text-[11px] outline-none bg-white"
                                style={{ fontWeight: 700 }} />
                              <button onClick={() => {
                                onUpdateBAField(ba.id, 'leave-toggle', !ba.onLeave);
                                setEditingCell(null);
                              }} className="w-7 h-7 rounded-md bg-amber-50 border border-amber-200 flex items-center justify-center hover:bg-amber-100 transition-colors" title="Toggle nghỉ phép">
                                <span className="text-[10px]">🏖️</span>
                              </button>
                            </div>
                          ) : (
                            <button onClick={() => { setEditingCell({ baId: ba.id, weekIdx: wi }); setEditValue(String(w.hours)); }}
                              className="inline-flex items-center justify-center w-14 h-8 rounded-lg hover:ring-2 hover:ring-blue-300 hover:shadow-sm transition-all cursor-pointer"
                              style={{ background: statusColors[w.status] }}
                              title="Click để chỉnh sửa giờ">
                              <span className="text-[11px]" style={{ fontWeight: 700, color: statusText[w.status] }}>
                                {w.status === 'leave' ? '🏖️' : `${w.hours}h`}
                              </span>
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-center">
                      <span className="text-[12px]" style={{ fontWeight: 700, color: avgHours / 40 * 100 > 85 ? '#ef4444' : avgHours / 40 * 100 >= 40 ? '#059669' : '#d97706' }}>
                        {avgHours}h
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Overloaded weeks', value: calendarData.reduce((a, c) => a + c.weeks.filter(w => w.status === 'overloaded').length, 0), color: '#ef4444', icon: AlertTriangle },
          { label: 'Optimal weeks', value: calendarData.reduce((a, c) => a + c.weeks.filter(w => w.status === 'optimal').length, 0), color: '#059669', icon: UserCheck },
          { label: 'Idle weeks', value: calendarData.reduce((a, c) => a + c.weeks.filter(w => w.status === 'idle').length, 0), color: '#d97706', icon: Clock },
          { label: 'Leave weeks', value: calendarData.reduce((a, c) => a + c.weeks.filter(w => w.status === 'leave').length, 0), color: '#9ca3af', icon: Calendar },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.05 }}
            className="bg-white rounded-xl border border-gray-200/80 p-4 text-center">
            <stat.icon className="w-5 h-5 mx-auto mb-2" style={{ color: stat.color }} />
            <p className="text-[22px]" style={{ fontWeight: 800, color: stat.color }}>{stat.value}</p>
            <p className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>{stat.label}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ─── Edit Log Panel ──────────────────────────────────────────
function EditLogPanel({ log, isOpen, onClose, onClear }: { log: EditLogEntry[]; isOpen: boolean; onClose: () => void; onClear?: () => void }) {
  if (!isOpen) return null;

  // Group log entries by action type
  const actionIcons: Record<string, string> = {
    'thêm mới BA': '➕',
    'xóa BA': '🗑️',
    'nghỉ phép': '🏖️',
    'cấp bậc': '🎖️',
    'vai trò': '💼',
    'kỹ năng': '⭐',
    'domain': '🌐',
    'capacity': '📊',
    'hồ sơ': '📝',
  };

  const getIcon = (field: string) => {
    for (const [key, icon] of Object.entries(actionIcons)) {
      if (field.includes(key)) return icon;
    }
    if (field.includes('→')) return '⭐';
    if (field.includes('thêm')) return '➕';
    return '✏️';
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
      className="absolute right-0 top-full mt-2 w-96 bg-white rounded-2xl border border-gray-200 shadow-xl z-50 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4" style={{ color: PRIMARY }} />
          <span className="text-[12px] text-gray-700" style={{ fontWeight: 700 }}>Lịch sử chỉnh sửa</span>
          {log.length > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500" style={{ fontWeight: 600 }}>{log.length}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {log.length > 0 && onClear && (
            <button onClick={onClear} className="text-[10px] px-2 py-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all" style={{ fontWeight: 500 }}>
              Xóa log
            </button>
          )}
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100"><X className="w-3.5 h-3.5 text-gray-400" /></button>
        </div>
      </div>
      <div className="max-h-[360px] overflow-y-auto">
        {log.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <History className="w-8 h-8 text-gray-200 mx-auto mb-2" />
            <p className="text-[11px] text-gray-400">Chưa có thay đổi nào</p>
            <p className="text-[10px] text-gray-300 mt-1">Mọi chỉnh sửa sẽ được ghi lại tại đây</p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {log.slice().reverse().map((entry, i) => (
              <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                <span className="text-[12px] mt-0.5 shrink-0">{getIcon(entry.field)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-gray-700">
                    <span style={{ fontWeight: 600 }}>{entry.baName}</span>
                    <span className="text-gray-400"> — </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-50 text-gray-500" style={{ fontWeight: 500 }}>{entry.field}</span>
                  </p>
                  <p className="text-[9px] text-gray-300 mt-0.5">
                    {entry.timestamp.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {log.length > 0 && (
        <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/50">
          <p className="text-[9px] text-gray-400 text-center" style={{ fontWeight: 400 }}>
            Dữ liệu chỉ persist trong session hiện tại
          </p>
        </div>
      )}
    </motion.div>
  );
}

// ─── Add New BA Modal ─────────────────────────────────────────
const AVATAR_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7',
  '#14b8a6', '#84cc16', '#e11d48', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#4f46e5'];

function AddBAModal({ isOpen, onClose, onAdd }: { isOpen: boolean; onClose: () => void; onAdd: (ba: BAProfile) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Business Analyst');
  const [seniority, setSeniority] = useState<BAProfile['seniority']>('Mid');

  if (!isOpen) return null;

  const handleAdd = () => {
    if (!name.trim()) return;
    const newBA: BAProfile = {
      id: `ba-new-${Date.now()}`,
      name: name.trim(),
      avatar: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      role,
      seniority,
      skills: [
        { name: 'SQL', level: 2, category: 'technical' },
        { name: 'Communication', level: 3, category: 'soft' },
      ],
      domains: [],
      utilizationRate: 0,
      currentProjects: [],
      netCapacity: 40,
      totalCapacity: 40,
      onLeave: false,
      joinDate: new Date().toISOString().split('T')[0],
    };
    onAdd(newBA);
    setName('');
    setRole('Business Analyst');
    setSeniority('Mid');
    onClose();
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[100]" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[440px] bg-white rounded-2xl shadow-2xl z-[101] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
          <UserPlus className="w-5 h-5" style={{ color: PRIMARY }} />
          <h3 className="text-[15px] text-gray-800" style={{ fontWeight: 700 }}>Thêm BA mới</h3>
          <button onClick={onClose} className="ml-auto p-1.5 rounded-lg hover:bg-gray-100"><X className="w-4 h-4 text-gray-400" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-[10px] text-gray-400 mb-1" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>HỌ VÀ TÊN *</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Nguyen Van X..."
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-[12px] text-gray-700 outline-none focus:border-blue-300 focus:bg-white transition-all"
              style={{ fontWeight: 500 }} autoFocus />
          </div>
          <div>
            <label className="block text-[10px] text-gray-400 mb-1" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>VAI TRÒ</label>
            <input type="text" value={role} onChange={e => setRole(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-[12px] text-gray-700 outline-none focus:border-blue-300 focus:bg-white transition-all"
              style={{ fontWeight: 500 }} />
          </div>
          <div>
            <label className="block text-[10px] text-gray-400 mb-1.5" style={{ fontWeight: 600, letterSpacing: '0.05em' }}>CẤP BẬC</label>
            <div className="flex gap-2">
              {SENIORITY_ORDER.map(s => (
                <button key={s} type="button" onClick={() => setSeniority(s)}
                  className={`flex-1 py-2.5 rounded-xl text-[11px] border-2 transition-all ${
                    seniority === s ? 'shadow-sm' : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'
                  }`}
                  style={{
                    fontWeight: seniority === s ? 700 : 500,
                    background: seniority === s ? `${SENIORITY_COLORS[s]}12` : undefined,
                    borderColor: seniority === s ? SENIORITY_COLORS[s] : undefined,
                    color: seniority === s ? SENIORITY_COLORS[s] : undefined,
                  }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[10px] text-gray-400 bg-gray-50 p-3 rounded-xl" style={{ fontWeight: 400 }}>
            💡 BA mới sẽ được tạo với skill cơ bản (SQL, Communication). Bạn có thể chỉnh sửa chi tiết sau qua nút Edit.
          </p>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[12px] border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors" style={{ fontWeight: 600 }}>Hủy</button>
          <button onClick={handleAdd} disabled={!name.trim()}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-[12px] text-white shadow-md hover:shadow-lg transition-all disabled:opacity-40"
            style={{ background: PRIMARY, fontWeight: 700 }}>
            <UserPlus className="w-4 h-4" /> Tạo BA
          </button>
        </div>
      </motion.div>
    </>
  );
}

// ─── Delete Confirm Modal ─────────────────────────────────────
function DeleteConfirmModal({ ba, isOpen, onClose, onDelete }: { ba: BAProfile | null; isOpen: boolean; onClose: () => void; onDelete: () => void }) {
  if (!isOpen || !ba) return null;
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[110]" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] bg-white rounded-2xl shadow-2xl z-[111] overflow-hidden">
        <div className="p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto">
            <Trash2 className="w-6 h-6 text-red-500" />
          </div>
          <h3 className="text-[15px] text-gray-800" style={{ fontWeight: 700 }}>Xóa BA khỏi danh sách?</h3>
          <p className="text-[12px] text-gray-500">
            Bạn sắp xóa <span style={{ fontWeight: 700 }}>{ba.name}</span> ({ba.seniority} — {ba.role}).
            Hành động này không thể hoàn tác trong session này.
          </p>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[12px] border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors" style={{ fontWeight: 600 }}>Hủy</button>
          <button onClick={onDelete}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12px] text-white bg-red-500 hover:bg-red-600 shadow-md transition-all"
            style={{ fontWeight: 700 }}>
            <Trash2 className="w-3.5 h-3.5" /> Xóa BA
          </button>
        </div>
      </motion.div>
    </>
  );
}

// ─── Export Data Helper ──────────────────────────────────────
function exportBaDataCSV(baData: BAProfile[]) {
  const headers = ['Name', 'Role', 'Seniority', 'Skills', 'Avg Skill', 'Domains', 'Utilization%', 'Net Capacity', 'Total Capacity', 'On Leave', 'Join Date'];
  const rows = baData.map(ba => [
    ba.name, ba.role, ba.seniority,
    ba.skills.map(s => `${s.name}(${s.level})`).join('; '),
    (ba.skills.reduce((a, s) => a + s.level, 0) / ba.skills.length).toFixed(1),
    ba.domains.join('; '),
    ba.utilizationRate, ba.netCapacity, ba.totalCapacity,
    ba.onLeave ? 'Yes' : 'No', ba.joinDate,
  ]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `ba-skill-matrix-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
}

// ─── Main SkillMatrix Page ───────────────────────────────────
export function SkillMatrix() {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });

  // ─── Data State synced with global context ─────────────
  const appData = useAppData();
  const projects = appData.projects;
  const { addEntry: addActivityEntry } = useActivityLog();
  const [baData, setBaDataLocal] = useState<BAProfile[]>(() => JSON.parse(JSON.stringify(appData.baProfiles)));

  // Sync: when context changes externally (e.g. from Settings), refresh local state
  useEffect(() => {
    setBaDataLocal(JSON.parse(JSON.stringify(appData.baProfiles)));
  }, [appData.baProfiles]);

  // Wrapper that syncs local state back to global context
  const setBaData = (fn: BAProfile[] | ((prev: BAProfile[]) => BAProfile[])) => {
    setBaDataLocal(prev => {
      const next = typeof fn === 'function' ? fn(prev) : fn;
      appData.setBaProfiles(next);
      return next;
    });
  };
  const [editingBA, setEditingBA] = useState<BAProfile | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editLog, setEditLog] = useState<EditLogEntry[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [showAddBA, setShowAddBA] = useState(false);
  const [deletingBA, setDeletingBA] = useState<BAProfile | null>(null);

  const handleEditBA = (ba: BAProfile) => {
    // Use latest data from context
    const latest = baData.find(b => b.id === ba.id) || ba;
    setEditingBA(latest);
    setShowEditModal(true);
  };

  const handleSaveBA = (updated: BAProfile) => {
    const original = baData.find(b => b.id === updated.id);
    const changes: string[] = [];
    if (original) {
      if (original.seniority !== updated.seniority) changes.push('cấp bậc');
      if (original.role !== updated.role) changes.push('vai trò');
      if (original.onLeave !== updated.onLeave) changes.push('nghỉ phép');
      if (JSON.stringify(original.skills) !== JSON.stringify(updated.skills)) changes.push('kỹ năng');
      if (JSON.stringify(original.domains) !== JSON.stringify(updated.domains)) changes.push('domain');
      if (original.netCapacity !== updated.netCapacity || original.totalCapacity !== updated.totalCapacity) changes.push('capacity');
    }
    setBaData(prev => prev.map(b => b.id === updated.id ? updated : b));
    addLog(updated.id, updated.name, changes.length > 0 ? changes.join(', ') : 'hồ sơ');
    addActivityEntry({ type: 'ba-edit', category: 'BA', title: `Cập nhật ${updated.name}`, detail: `Thay đổi: ${changes.length > 0 ? changes.join(', ') : 'hồ sơ'}`, icon: 'user', relatedId: updated.id });
    setShowEditModal(false);
    setEditingBA(null);
  };

  const handleAddBA = (newBA: BAProfile) => {
    setBaData(prev => [...prev, newBA]);
    addLog(newBA.id, newBA.name, 'thêm mới BA');
    addActivityEntry({ type: 'ba-add', category: 'BA', title: `Thêm BA: ${newBA.name}`, detail: `${newBA.role} • ${newBA.seniority} • Domains: ${newBA.domains.join(', ')}`, icon: 'user', relatedId: newBA.id });
  };

  const handleDeleteBA = (baId: string) => {
    const ba = baData.find(b => b.id === baId);
    if (ba) {
      setBaData(prev => prev.filter(b => b.id !== baId));
      addLog(baId, ba.name, 'xóa BA');
      addActivityEntry({ type: 'ba-delete', category: 'BA', title: `Xóa BA: ${ba.name}`, detail: `${ba.role} • ${ba.seniority} đã bị xóa khỏi hệ thống.`, icon: 'user', relatedId: baId });
    }
    setDeletingBA(null);
  };

  const handleBulkDeleteBA = (baIds: string[]) => {
    baIds.forEach(id => {
      const ba = baData.find(b => b.id === id);
      if (ba) addLog(id, ba.name, 'xóa BA (bulk)');
    });
    setBaData(prev => prev.filter(b => !baIds.includes(b.id)));
  };

  const handleUpdateBAField = (baId: string, field: string, value: any) => {
    setBaData(prev => prev.map(b => {
      if (b.id !== baId) return b;
      if (field === 'leave-toggle') return { ...b, onLeave: value };
      if (field === 'capacity-adjust') return { ...b, ...value };
      return { ...b, [field]: value };
    }));
    const ba = baData.find(b => b.id === baId);
    if (ba) addLog(baId, ba.name, field === 'leave-toggle' ? 'nghỉ phép' : field === 'capacity-adjust' ? 'capacity' : field);
  };

  const handleUpdateSkillLevel = (baId: string, skillName: string, level: number) => {
    setBaData(prev => prev.map(b => {
      if (b.id !== baId) return b;
      if (level === 0) {
        return { ...b, skills: b.skills.filter(s => s.name !== skillName) };
      }
      return { ...b, skills: b.skills.map(s => s.name === skillName ? { ...s, level } : s) };
    }));
    const ba = baData.find(b => b.id === baId);
    if (ba) addLog(baId, ba.name, `${skillName} → ${level === 0 ? 'xóa' : level}`);
  };

  const handleAddSkillToBA = (baId: string, skill: Skill) => {
    setBaData(prev => prev.map(b => {
      if (b.id !== baId) return b;
      if (b.skills.some(s => s.name === skill.name)) return b;
      return { ...b, skills: [...b.skills, skill] };
    }));
    const ba = baData.find(b => b.id === baId);
    if (ba) addLog(baId, ba.name, `thêm ${skill.name} (${skill.level})`);
  };

  const addLog = (baId: string, baName: string, field: string) => {
    setEditLog(prev => [...prev, { baId, baName, field, timestamp: new Date() }]);
  };

  // Update tab indicator
  useEffect(() => {
    const idx = TABS.findIndex(t => t.key === activeTab);
    const el = tabRefs.current[idx];
    if (el) {
      setIndicatorStyle({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [activeTab]);

  return (
    <BAContext.Provider value={{
      baData,
      onEditBA: handleEditBA,
      onDeleteBA: (baId) => { const ba = baData.find(b => b.id === baId); if (ba) setDeletingBA(ba); },
      onBulkDeleteBA: handleBulkDeleteBA,
      onUpdateBAField: handleUpdateBAField,
      onUpdateSkillLevel: handleUpdateSkillLevel,
      onAddSkillToBA: handleAddSkillToBA,
      editLog,
    }}>
      <div className="min-h-full" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
        {/* Page Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm" style={{ background: `${PRIMARY}12`, color: PRIMARY }}>
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h1 className={`text-[22px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
                    Dynamic Skill & Capacity Matrix
                  </h1>
                  <p className={`text-[12px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 400 }}>
                    Module A — Profile 360° • Skill Heatmap • Gap Analysis • Availability Calendar
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 relative">
              {/* Add New BA */}
              <button onClick={() => setShowAddBA(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-white shadow-sm hover:shadow-md transition-all"
                style={{ background: PRIMARY, fontWeight: 600 }}>
                <UserPlus className="w-3.5 h-3.5" /> Thêm BA
              </button>

              {/* Export CSV */}
              <button onClick={() => exportBaDataCSV(baData)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] border transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-400 hover:bg-gray-700' : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'}`}
                style={{ fontWeight: 600 }} title="Xuất dữ liệu CSV">
                <Download className="w-3.5 h-3.5" /> Export
              </button>

              {/* Edit Log */}
              <button onClick={() => setShowLog(!showLog)}
                className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] border transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-400 hover:bg-gray-700' : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50'}`}
                style={{ fontWeight: 600 }}>
                <History className="w-3.5 h-3.5" />
                Log
                {editLog.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[8px] text-white flex items-center justify-center" style={{ background: PRIMARY, fontWeight: 700 }}>
                    {editLog.length}
                  </span>
                )}
              </button>
              <AnimatePresence>
                {showLog && <EditLogPanel log={editLog} isOpen={showLog} onClose={() => setShowLog(false)} onClear={() => setEditLog([])} />}
              </AnimatePresence>

              <span className="text-[11px] px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100" style={{ fontWeight: 600 }}>
                {baData.length} BA • {baData.filter(b => !b.onLeave).length} active
              </span>
            </div>
          </div>
        </motion.div>

        {/* Tab Navigation */}
        <div className="relative mb-6">
          <div className={`flex items-center gap-1 rounded-2xl border p-1.5 shadow-sm overflow-x-auto ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200/80'}`}>
            {TABS.map((tab, i) => (
              <button key={tab.key} ref={el => { tabRefs.current[i] = el; }}
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] whitespace-nowrap transition-all duration-200 ${
                  activeTab === tab.key ? 'text-white' : isDark ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-800' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`} style={{ fontWeight: 600, zIndex: 1 }}>
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            ))}
            {/* Animated indicator */}
            <motion.div className="absolute top-1.5 h-[calc(100%-12px)] rounded-xl" style={{ background: PRIMARY, zIndex: 0 }}
              animate={{ left: indicatorStyle.left, width: indicatorStyle.width }} transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
          </div>
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            {activeTab === 'overview' && <OverviewTab />}
            {activeTab === 'profiles' && <ProfilesTab />}
            {activeTab === 'heatmap' && <HeatmapTab />}
            {activeTab === 'gap' && <GapAnalysisTab />}
            {activeTab === 'calendar' && <AvailabilityTab />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Edit BA Modal */}
      <AnimatePresence>
        {showEditModal && (
          <EditBAModal
            ba={editingBA}
            isOpen={showEditModal}
            onClose={() => { setShowEditModal(false); setEditingBA(null); }}
            onSave={handleSaveBA}
          />
        )}
      </AnimatePresence>

      {/* Add BA Modal */}
      <AnimatePresence>
        {showAddBA && <AddBAModal isOpen={showAddBA} onClose={() => setShowAddBA(false)} onAdd={handleAddBA} />}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deletingBA && <DeleteConfirmModal ba={deletingBA} isOpen={!!deletingBA} onClose={() => setDeletingBA(null)} onDelete={() => handleDeleteBA(deletingBA.id)} />}
      </AnimatePresence>
    </BAContext.Provider>
  );
}
