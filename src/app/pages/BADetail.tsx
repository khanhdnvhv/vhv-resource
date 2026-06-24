import { useParams, NavLink } from 'react-router';
import { motion } from 'motion/react';
import {
  ArrowLeft, MapPin, Calendar, Star, Briefcase, Clock,
  Target, AlertTriangle, TrendingUp, Award, Shield,
  ChevronRight, Zap, ExternalLink, User, Activity,
  BookOpen, BarChart3
} from 'lucide-react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Cell, LineChart, Line, AreaChart, Area
} from 'recharts';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

const PRIMARY = '#006dc0';
const SENIORITY_COLORS: Record<string, { bg: string; text: string; color: string }> = {
  Junior: { bg: 'bg-orange-100 dark:bg-orange-900/30', text: 'text-orange-700 dark:text-orange-300', color: '#f97316' },
  Mid:    { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', color: '#3b82f6' },
  Senior: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-700 dark:text-purple-300', color: '#8b5cf6' },
  Lead:   { bg: 'bg-cyan-100 dark:bg-cyan-900/30', text: 'text-cyan-700 dark:text-cyan-300', color: '#06b6d4' },
};

const PHASE_COLORS: Record<string, string> = {
  Analysis: '#3b82f6', Development: '#10b981', UAT: '#f59e0b', Handover: '#8b5cf6',
};

const SKILL_CAT_COLORS: Record<string, { bg: string; text: string }> = {
  technical: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300' },
  domain:    { bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-300' },
  soft:      { bg: 'bg-pink-100 dark:bg-pink-900/30', text: 'text-pink-700 dark:text-pink-300' },
};

function getYearsExperience(joinDate: string) {
  const join = new Date(joinDate);
  const now = new Date(2026, 2, 7); // Mar 7, 2026
  const diff = (now.getTime() - join.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  return Math.round(diff * 10) / 10;
}

export function BADetail() {
  const { id } = useParams<{ id: string }>();
  const { baProfiles, projects, conflictAlerts } = useAppData();
  const { isDark } = useTheme();

  const ba = baProfiles.find(b => b.id === id);
  if (!ba) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <User className="w-16 h-16 text-gray-300 dark:text-gray-600" />
        <p className="text-gray-500 dark:text-gray-400 text-[15px]" style={{ fontWeight: 600 }}>BA not found</p>
        <NavLink to="/skill-matrix" className="text-[13px] flex items-center gap-1 hover:opacity-80" style={{ color: PRIMARY, fontWeight: 500 }}>
          <ArrowLeft className="w-4 h-4" /> Quay lại Skill Matrix
        </NavLink>
      </div>
    );
  }

  // Projects for this BA
  const baProjects = projects.filter(p => p.assignedBAs.includes(ba.id));
  const activeProjects = baProjects.filter(p => p.status === 'In Progress' || p.status === 'UAT');

  // Related alerts
  const baAlerts = conflictAlerts.filter(a => a.baId === ba.id);

  // Radar data
  const radarData = ba.skills.map(s => ({
    skill: s.name.length > 10 ? s.name.slice(0, 10) + '..' : s.name,
    fullName: s.name,
    level: s.level * 20,
    fullMark: 100,
  }));

  // Workload simulation over months
  const months = ['Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26', 'Jun 26', 'Jul 26', 'Aug 26'];
  const workloadData = months.map((month, idx) => {
    const monthStart = new Date(2026, idx, 1);
    const monthEnd = new Date(2026, idx + 1, 0);
    let total = 0;
    baProjects.forEach(proj => {
      proj.phases.forEach(phase => {
        const ps = new Date(phase.startDate);
        const pe = new Date(phase.endDate);
        if (ps <= monthEnd && pe >= monthStart) {
          total += phase.workloadPercent;
        }
      });
    });
    return { month, workload: Math.min(total, 200), target: 75, burnout: 90 };
  });

  // Skill growth simulation
  const skillGrowth = ba.skills.slice(0, 4).map(s => ({
    name: s.name,
    q3: Math.max(1, s.level - 1.2),
    q4: Math.max(1, s.level - 0.6),
    current: s.level,
  }));

  const seniorStyle = SENIORITY_COLORS[ba.seniority] || SENIORITY_COLORS.Mid;
  const yearsExp = getYearsExperience(ba.joinDate);

  const utilizationColor = ba.utilizationRate > 85 ? '#ef4444' : ba.utilizationRate >= 60 ? '#10b981' : '#f59e0b';

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px]">
        <NavLink to="/skill-matrix" className="hover:opacity-80 transition-opacity flex items-center gap-1" style={{ color: PRIMARY, fontWeight: 500 }}>
          <ArrowLeft className="w-3.5 h-3.5" /> Skill Matrix
        </NavLink>
        <span className="text-gray-300 dark:text-gray-600">/</span>
        <span className="text-gray-700 dark:text-gray-300" style={{ fontWeight: 600 }}>{ba.name}</span>
      </div>

      {/* Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
      >
        <div className="h-[4px]" style={{ background: `linear-gradient(90deg, ${seniorStyle.color}, ${seniorStyle.color}60)` }} />
        <div className="p-6">
          <div className="flex items-start gap-5">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-[28px] shadow-lg shrink-0"
              style={{ background: ba.avatar, fontWeight: 700 }}>
              {ba.name.split(' ').pop()?.[0]}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap mb-1">
                <h1 className="text-[24px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 800 }}>{ba.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] ${seniorStyle.bg} ${seniorStyle.text}`} style={{ fontWeight: 600 }}>
                  {ba.seniority}
                </span>
                {ba.onLeave && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" style={{ fontWeight: 600 }}>
                    On Leave
                  </span>
                )}
              </div>
              <p className="text-[14px] text-gray-500 dark:text-gray-400" style={{ fontWeight: 500 }}>{ba.role}</p>

              <div className="flex items-center gap-4 mt-3 flex-wrap">
                <div className="flex items-center gap-1.5 text-[12px] text-gray-500 dark:text-gray-400">
                  <MapPin className="w-3.5 h-3.5" />
                  {ba.domains.join(', ')}
                </div>
                <div className="flex items-center gap-1.5 text-[12px] text-gray-500 dark:text-gray-400">
                  <Calendar className="w-3.5 h-3.5" />
                  Từ {new Date(ba.joinDate).toLocaleDateString('vi-VN')} ({yearsExp} năm)
                </div>
                <div className="flex items-center gap-1.5 text-[12px] text-gray-500 dark:text-gray-400">
                  <Briefcase className="w-3.5 h-3.5" />
                  {baProjects.length} dự án
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="hidden lg:flex items-center gap-3 shrink-0">
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px]" style={{ fontWeight: 800, color: utilizationColor }}>{ba.utilizationRate}%</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Utilization</div>
              </div>
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 800 }}>{ba.netCapacity}h</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Available</div>
              </div>
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 800 }}>{ba.skills.length}</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Skills</div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Alerts if any */}
      {baAlerts.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="space-y-2">
            {baAlerts.map(alert => (
              <div key={alert.id} className={`flex items-start gap-3 p-4 rounded-xl border ${
                alert.severity === 'high'
                  ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                  : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
              }`}>
                <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${alert.severity === 'high' ? 'text-red-500' : 'text-amber-500'}`} />
                <div>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${
                    alert.type === 'overload' ? 'bg-red-100 dark:bg-red-800/50 text-red-700 dark:text-red-300'
                    : alert.type === 'conflict' ? 'bg-amber-100 dark:bg-amber-800/50 text-amber-700 dark:text-amber-300'
                    : 'bg-blue-100 dark:bg-blue-800/50 text-blue-700 dark:text-blue-300'
                  }`} style={{ fontWeight: 600 }}>
                    {alert.type === 'overload' ? 'Quá tải' : alert.type === 'conflict' ? 'Xung đột' : 'Nhàn rỗi'}
                  </span>
                  <p className="text-[12px] text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Skill Radar */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Skill Radar</h3>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData}>
              <PolarGrid stroke={isDark ? '#374151' : '#e2e8f0'} />
              <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#64748b' }} />
              <PolarRadiusAxis tick={{ fontSize: 9, fill: isDark ? '#6b7280' : '#94a3b8' }} domain={[0, 100]} />
              <Radar name="Skills" dataKey="level" stroke={seniorStyle.color} fill={seniorStyle.color} fillOpacity={0.2} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Skill List */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Chi tiết Kỹ năng</h3>
            <span className="ml-auto text-[11px] text-gray-400 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800" style={{ fontWeight: 500 }}>
              {ba.skills.length} skills
            </span>
          </div>
          <div className="space-y-2.5 max-h-[230px] overflow-y-auto pr-1">
            {ba.skills.map(skill => {
              const catStyle = SKILL_CAT_COLORS[skill.category] || SKILL_CAT_COLORS.technical;
              return (
                <div key={skill.name} className="flex items-center gap-3">
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${catStyle.bg} ${catStyle.text}`} style={{ fontWeight: 600 }}>
                    {skill.category === 'technical' ? 'TECH' : skill.category === 'soft' ? 'SOFT' : 'DOM'}
                  </span>
                  <span className="text-[13px] text-gray-700 dark:text-gray-300 flex-1" style={{ fontWeight: 500 }}>{skill.name}</span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} className="w-3.5 h-3.5" style={{
                        color: i < skill.level ? '#f59e0b' : isDark ? '#374151' : '#e2e8f0',
                        fill: i < skill.level ? '#f59e0b' : 'none',
                      }} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {/* Domains */}
          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-[10px] text-gray-400 mb-2" style={{ fontWeight: 600 }}>DOMAINS</p>
            <div className="flex flex-wrap gap-1.5">
              {ba.domains.map(d => (
                <span key={d} className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[11px] text-gray-600 dark:text-gray-300" style={{ fontWeight: 500 }}>
                  {d}
                </span>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Workload Chart */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Workload Forecast</h3>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={workloadData}>
              <defs>
                <linearGradient id="baWorkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.2} />
                  <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#94a3b8' }} stroke={isDark ? '#4b5563' : '#94a3b8'} />
              <YAxis tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#94a3b8' }} stroke={isDark ? '#4b5563' : '#94a3b8'} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: isDark ? '#1f2937' : '#fff', border: isDark ? '1px solid #374151' : '1px solid #e2e8f0', color: isDark ? '#e5e7eb' : '#1f2937' }} />
              <Area type="monotone" dataKey="workload" stroke={PRIMARY} fill="url(#baWorkGrad)" strokeWidth={2} />
              <Line type="monotone" dataKey="target" stroke="#10b981" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
              <Line type="monotone" dataKey="burnout" stroke="#ef4444" strokeWidth={1} strokeDasharray="3 3" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Bottom Row: Projects + Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Current Projects */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Briefcase className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Dự án tham gia</h3>
            <span className="ml-auto text-[11px] text-gray-400 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800" style={{ fontWeight: 500 }}>
              {baProjects.length} dự án
            </span>
          </div>
          {baProjects.length === 0 ? (
            <div className="py-8 text-center">
              <Briefcase className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-2" />
              <p className="text-[12px] text-gray-400">Chưa được phân bổ vào dự án nào</p>
            </div>
          ) : (
            <div className="space-y-3">
              {baProjects.map(proj => {
                const statusCfg: Record<string, { bg: string; text: string; dot: string }> = {
                  'In Progress': { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-400' },
                  'UAT':         { bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-400' },
                  'Completed':   { bg: 'bg-gray-50 dark:bg-gray-800', text: 'text-gray-500', dot: 'bg-gray-400' },
                  'Planning':    { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-400' },
                  'On Hold':     { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-700 dark:text-red-300', dot: 'bg-red-400' },
                };
                const sc = statusCfg[proj.status] || statusCfg['In Progress'];
                return (
                  <NavLink key={proj.id} to={`/project/${proj.id}`}
                    className="block p-3.5 rounded-xl border border-gray-100 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all group">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 600 }}>{proj.name}</span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${sc.bg} ${sc.text}`} style={{ fontWeight: 600 }}>
                          {proj.status}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-blue-400 transition-colors" />
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-gray-400 mb-2.5">
                      <span>{proj.client}</span>
                      <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                      <span>{proj.domain}</span>
                      <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                      <span>Phase: {proj.currentPhase}</span>
                    </div>
                    {/* Phase bar */}
                    <div className="flex h-2 rounded-full overflow-hidden gap-[1px] bg-gray-100 dark:bg-gray-800">
                      {proj.phases.map(ph => (
                        <div key={ph.name} className="h-full rounded-full" style={{
                          background: PHASE_COLORS[ph.name] || PRIMARY,
                          opacity: ph.status === 'Completed' ? 0.3 : ph.status === 'Active' ? 1 : 0.5,
                          flex: ph.workloadPercent,
                        }} />
                      ))}
                    </div>
                  </NavLink>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Performance & Growth */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Hiệu suất & Tăng trưởng</h3>
          </div>

          {/* Metrics grid */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { label: 'Utilization Rate', value: `${ba.utilizationRate}%`, color: utilizationColor, icon: Activity },
              { label: 'Capacity còn lại', value: `${ba.netCapacity}/${ba.totalCapacity}h`, color: PRIMARY, icon: Clock },
              { label: 'Dự án hoạt động', value: `${activeProjects.length}`, color: '#7c3aed', icon: Briefcase },
              { label: 'Thâm niên', value: `${yearsExp} năm`, color: '#059669', icon: Award },
            ].map((m, i) => (
              <div key={i} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-2 mb-1.5">
                  <m.icon className="w-3.5 h-3.5" style={{ color: m.color }} />
                  <span className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>{m.label}</span>
                </div>
                <div className="text-[20px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 800 }}>{m.value}</div>
              </div>
            ))}
          </div>

          {/* Skill Growth Chart */}
          <div>
            <p className="text-[11px] text-gray-400 mb-3" style={{ fontWeight: 600 }}>SKILL GROWTH (3 QUÝ GẦN NHẤT)</p>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={skillGrowth} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
                <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#94a3b8' }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#64748b' }} width={70} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, background: isDark ? '#1f2937' : '#fff', border: isDark ? '1px solid #374151' : '1px solid #e2e8f0', color: isDark ? '#e5e7eb' : '#1f2937' }} />
                <Bar dataKey="q3" name="Q3 2025" fill="#94a3b8" radius={[0, 2, 2, 0]} barSize={8} />
                <Bar dataKey="q4" name="Q4 2025" fill="#6366f1" radius={[0, 2, 2, 0]} barSize={8} />
                <Bar dataKey="current" name="Q1 2026" fill={PRIMARY} radius={[0, 4, 4, 0]} barSize={8} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Quick Nav */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="flex items-center gap-3 pb-4">
        <NavLink to="/allocation" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 transition-all text-[12px] text-gray-600 dark:text-gray-300" style={{ fontWeight: 500 }}>
          <Zap className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Xem gợi ý phân bổ
        </NavLink>
        <NavLink to="/gantt" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 transition-all text-[12px] text-gray-600 dark:text-gray-300" style={{ fontWeight: 500 }}>
          <Activity className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Xem trên Gantt
        </NavLink>
      </motion.div>
    </div>
  );
}
