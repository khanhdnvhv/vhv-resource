import { NavLink } from 'react-router';
import {
  Users, Briefcase, AlertTriangle, TrendingUp,
  ArrowUpRight, ArrowRight, Zap, BarChart3, GanttChart,
  Clock, Activity, Flame, Star, ChevronRight,
  Shield, Target, Layers, ArrowDownRight,
  Lightbulb, BookOpen
} from 'lucide-react';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';
import { MascotOwl } from '../components/MascotOwl';
import { motion } from 'motion/react';
import {
  AreaChart, Area, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';

const PRIMARY = '#006dc0';
const PRIMARY_LIGHT = '#e8f4fd';
const PRIMARY_DARK = '#005a9e';

// ─── Module Card ─────────────────────────────────────────────
function ModuleCard({
  to, icon: Icon, title, subtitle, metric, metricLabel,
  accentColor, delay, children, span = 1,
}: {
  to: string;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  metric?: string | number;
  metricLabel?: string;
  accentColor: string;
  delay: number;
  children?: React.ReactNode;
  span?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className={span === 2 ? 'md:col-span-2' : ''}
    >
      <NavLink to={to} className="block group">
        <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-800 p-5 hover:shadow-xl hover:shadow-blue-500/5 hover:border-blue-200 dark:hover:border-gray-700 transition-all duration-300 overflow-hidden h-full">
          {/* Accent top line */}
          <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: `linear-gradient(90deg, ${accentColor}, ${accentColor}60)` }} />

          <div className="flex items-start justify-between mb-4 relative">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                style={{ background: `${accentColor}15`, color: accentColor }}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-gray-800 dark:text-gray-100 text-[16px]" style={{ fontWeight: 700 }}>{title}</h3>
                <p className="text-[11px] text-gray-400 dark:text-gray-500" style={{ fontWeight: 400 }}>{subtitle}</p>
              </div>
            </div>
            <div className="w-7 h-7 rounded-full bg-gray-50 dark:bg-gray-800 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-0.5"
              style={{ color: accentColor }}>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {metric !== undefined && (
            <div className="mb-3">
              <span className="text-[28px]" style={{ fontWeight: 800, letterSpacing: '-0.02em', color: accentColor }}>
                {metric}
              </span>
              {metricLabel && <span className="text-[11px] text-gray-400 dark:text-gray-500 ml-2" style={{ fontWeight: 500 }}>{metricLabel}</span>}
            </div>
          )}

          {children && <div className="relative">{children}</div>}
        </div>
      </NavLink>
    </motion.div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────
export function Dashboard() {
  const { baProfiles, projects, conflictAlerts, monthlyUtilization, seniorityDistribution } = useAppData();
  const { isDark } = useTheme();
  const avgUtilization = Math.round(baProfiles.reduce((a, b) => a + b.utilizationRate, 0) / baProfiles.length);
  const activeProjects = projects.filter(p => p.status === 'In Progress' || p.status === 'UAT').length;
  const highAlerts = conflictAlerts.filter(a => a.severity === 'high').length;
  const idleBAs = baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave).length;
  const overloadedBAs = baProfiles.filter(b => b.utilizationRate > 85).length;
  const activeBAs = baProfiles.filter(b => !b.onLeave).length;
  const totalCapacity = activeBAs * 40;
  const usedCapacity = baProfiles.filter(b => !b.onLeave).reduce((a, b) => a + (b.totalCapacity - b.netCapacity), 0);

  const recentActivity = [
    { action: 'Assign', detail: 'Nguyen Van An → MedDental CRM (Dev)', time: '5 phút trước', type: 'assign' as const },
    { action: 'Alert', detail: 'Vo Thi Em quá tải 95% — SmartBank + PharmaCare', time: '12 phút trước', type: 'alert' as const },
    { action: 'Phase', detail: 'InsureFlow Digital chuyển sang UAT', time: '1 giờ trước', type: 'phase' as const },
    { action: 'Resize', detail: 'ShopEase Analysis kéo dài thêm 2 tuần', time: '2 giờ trước', type: 'resize' as const },
    { action: 'Complete', detail: 'LogiTrack Hub hoàn thành Analysis phase', time: '3 giờ trước', type: 'complete' as const },
  ];

  return (
    <div className={`min-h-full ${isDark ? 'bg-gray-950' : 'bg-[#f7f9fc]'}`} style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* ═══ Hero Section ═══ */}
      <div className={`relative border-b ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200/60'}`}>
        {/* Subtle background pattern */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full opacity-[0.04]" style={{ background: PRIMARY }} />
          <div className="absolute -bottom-20 -left-20 w-[400px] h-[400px] rounded-full opacity-[0.03]" style={{ background: PRIMARY }} />
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(${PRIMARY}08 1px, transparent 1px)`,
            backgroundSize: '32px 32px',
          }} />
        </div>

        <div className="relative max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="flex items-center gap-8">
            {/* Text content */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex-1"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border shadow-sm ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'}`}>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[11px] text-emerald-600" style={{ fontWeight: 600 }}>Hệ thống hoạt đ��ng</span>
                </div>
                <span className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>27/02/2026 • Thứ Sáu</span>
              </div>
              <h1 className={`text-[22px] sm:text-[30px] mb-2 ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.2 }}>
                Xin chào, <span style={{ color: PRIMARY }}>Leader VHV</span> 👋
              </h1>
              <p className={`text-[14px] max-w-lg ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 400 }}>
                Trung tâm điều phối BA của <strong style={{ color: PRIMARY }}>Văn Hóa Việt (VHV)</strong> — Quản lý {baProfiles.length} BA, {projects.length} dự án đang hoạt động
              </p>

              {/* Mini mascot speech bubble */}
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8, duration: 0.5 }}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r border shadow-sm"
                style={{ borderColor: `${PRIMARY}20`, background: `linear-gradient(135deg, ${PRIMARY}08, ${PRIMARY}04)` }}
              >
                <span className="text-[20px]">🦉</span>
                <div>
                  <p className={`text-[12px] ${isDark ? 'text-gray-300' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>BAnalyst nói:</p>
                  <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                    {overloadedBAs > 0
                      ? `Có ${overloadedBAs} BA đang quá tải, ${idleBAs} BA nhàn rỗi. Hãy cân bằng workload!`
                      : 'Mọi thứ ổn! Team đang hoạt động hiệu quả.'}
                  </p>
                </div>
              </motion.div>
            </motion.div>

            {/* Mascot */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="hidden lg:block"
              style={{ zIndex: 9999 }}
            >
              <MascotOwl />
            </motion.div>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        {/* ═══ KPI Ticker ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6"
        >
          {[
            { label: 'Tổng BA', value: baProfiles.length, sub: `${activeBAs} hoạt động`, icon: Users, color: PRIMARY, trend: { val: 5, up: true } },
            { label: 'Utilization', value: `${avgUtilization}%`, sub: 'Mục tiêu 75%', icon: Activity, color: avgUtilization >= 70 ? '#059669' : '#d97706', trend: { val: 3.2, up: avgUtilization >= 70 } },
            { label: 'Dự án', value: activeProjects, sub: `/${projects.length} tổng`, icon: Briefcase, color: '#7c3aed' },
            { label: 'Capacity', value: `${Math.round(usedCapacity / totalCapacity * 100)}%`, sub: `${usedCapacity}/${totalCapacity}h`, icon: Target, color: '#0891b2' },
            { label: 'Quá tải', value: overloadedBAs, sub: 'BA >85%', icon: Flame, color: '#ef4444', trend: { val: overloadedBAs, up: false } },
            { label: 'Nhàn rỗi', value: idleBAs, sub: 'BA <40%', icon: Clock, color: '#d97706' },
          ].map((kpi, i) => (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + i * 0.05 }}
              className={`bg-white dark:bg-gray-900 rounded-2xl border p-4 hover:shadow-lg transition-all duration-300 ${isDark ? 'border-gray-800 hover:border-gray-700' : 'border-gray-200/80 hover:shadow-gray-100 hover:border-gray-300/80'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${kpi.color}12`, color: kpi.color }}>
                  <kpi.icon className="w-4 h-4" />
                </div>
                {kpi.trend && (
                  <span className={`flex items-center gap-0.5 text-[10px] ${kpi.trend.up ? 'text-emerald-600' : 'text-red-500'}`} style={{ fontWeight: 600 }}>
                    {kpi.trend.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {kpi.trend.val}%
                  </span>
                )}
              </div>
              <div className={`text-[22px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 800, letterSpacing: '-0.02em' }}>{kpi.value}</div>
              <div className={`mt-0.5 text-[12px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 500 }}>{kpi.label} <span className={isDark ? 'text-gray-700' : 'text-gray-300'}>•</span> {kpi.sub}</div>
            </motion.div>
          ))}
        </motion.div>

        {/* ═══ Bento Grid ═══ */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <ModuleCard
            to="/skill-matrix" icon={Users} title="Ma trận Năng lực" subtitle="Profile 360° • Skill heatmap"
            metric={activeBAs} metricLabel="BA đang hoạt động"
            accentColor={PRIMARY} delay={0.3}
          >
            <div className="flex items-center gap-2 flex-wrap">
              {seniorityDistribution.map(s => (
                <div key={s.name} className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{s.name}: {s.value}</span>
                </div>
              ))}
            </div>
          </ModuleCard>

          <ModuleCard
            to="/workload" icon={BarChart3} title="Dự báo Workload" subtitle="Phase-based forecasting"
            accentColor="#059669" delay={0.35}
          >
            <div className="h-[80px] -mx-1">
              <ResponsiveContainer width="100%" height={80}>
                <AreaChart data={monthlyUtilization.slice(-5)}>
                  <defs>
                    <linearGradient id="hubGrad2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="avg" stroke={PRIMARY} fill="url(#hubGrad2)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="target" stroke="#059669" fill="none" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between text-[10px] mt-1">
              <span className="text-gray-400">Trung bình: <span style={{ color: PRIMARY, fontWeight: 600 }}>{avgUtilization}%</span></span>
              <span className="text-gray-300">Mục tiêu: 75%</span>
            </div>
          </ModuleCard>

          <ModuleCard
            to="/allocation" icon={Zap} title="Phân bổ Thông minh" subtitle="AI match-making engine"
            accentColor="#7c3aed" delay={0.4}
          >
            <div className="space-y-2">
              {[
                { icon: Shield, label: 'Scoring đa chiều 5 trục', color: '#7c3aed' },
                { icon: Layers, label: 'Auto team composition', color: '#ec4899' },
              ].map((f, i) => (
                <div key={i} className={`flex items-center gap-2 p-2 rounded-lg border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                  <f.icon className="w-3.5 h-3.5" style={{ color: f.color }} />
                  <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{f.label}</span>
                </div>
              ))}
            </div>
          </ModuleCard>

          <ModuleCard
            to="/gantt" icon={GanttChart} title="Gantt & Resource Timeline" subtitle="Drag-drop • Resize • Undo/Redo"
            accentColor="#d97706" delay={0.45} span={2}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                {projects.slice(0, 4).map(proj => {
                  const phaseColors: Record<string, string> = { Analysis: PRIMARY, Development: '#059669', UAT: '#d97706', Handover: '#7c3aed' };
                  return (
                    <div key={proj.id} className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-400 w-[80px] truncate" style={{ fontWeight: 500 }}>{proj.name.split(' ')[0]}</span>
                      <div className={`flex-1 h-2 rounded-full flex overflow-hidden gap-[1px] ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                        {proj.phases.map(ph => (
                          <div key={ph.name} className="h-full rounded-full"
                            style={{
                              background: phaseColors[ph.name] || PRIMARY,
                              opacity: ph.status === 'Completed' ? 0.3 : ph.status === 'Active' ? 1 : 0.5,
                              flex: ph.workloadPercent,
                            }} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Dự án đang chạy', value: activeProjects, color: '#d97706' },
                  { label: 'Phase Analysis', value: projects.filter(p => p.currentPhase === 'Analysis').length, color: PRIMARY },
                  { label: 'Phase UAT', value: projects.filter(p => p.currentPhase === 'UAT').length, color: '#d97706' },
                  { label: 'Tổng BA assigned', value: projects.reduce((a, p) => a + p.assignedBAs.length, 0), color: '#059669' },
                ].map((s, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>{s.label}</span>
                    <span className="text-[13px]" style={{ fontWeight: 700, color: s.color }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </ModuleCard>

          <ModuleCard
            to="/efficiency" icon={TrendingUp} title="Hiệu suất & ROI" subtitle="Utilization • Bugs • Skill growth"
            accentColor="#0891b2" delay={0.5}
          >
            <div className="flex items-center gap-4">
              <div className="w-[80px] h-[80px]">
                <ResponsiveContainer width="100%" height={80}>
                  <PieChart>
                    <Pie data={seniorityDistribution} cx="50%" cy="50%" innerRadius={22} outerRadius={36} paddingAngle={3} dataKey="value" stroke="none">
                      {seniorityDistribution.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 flex-1">
                {[
                  { label: 'Avg ROI', value: `${Math.round(projects.reduce((a, p) => a + p.roi, 0) / projects.length)}%`, color: '#0891b2' },
                  { label: 'Bugs giảm', value: `${projects.reduce((a, p) => a + p.bugsReduced, 0)}`, color: '#059669' },
                ].map((s, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>{s.label}</span>
                    <span className="text-[13px]" style={{ fontWeight: 700, color: s.color }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </ModuleCard>
        </div>

        {/* ═══ Advanced Tools Row ═══ */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <ModuleCard
            to="/skill-gap" icon={BookOpen} title="Skill Gap Analysis" subtitle="Phân tích khoảng cách năng lực team"
            accentColor="#ec4899" delay={0.52}
          >
            <div className="space-y-2">
              {(() => {
                const allRequired = new Set<string>();
                projects.filter(p => p.status !== 'Completed').forEach(p => p.requiredSkills.forEach(s => allRequired.add(s)));
                const gaps = Array.from(allRequired).map(skill => {
                  const count = baProfiles.filter(b => b.skills.some(s => s.name === skill && s.level >= 3) && !b.onLeave).length;
                  return { skill, count, needed: projects.filter(p => p.requiredSkills.includes(skill) && p.status !== 'Completed').length };
                }).sort((a, b) => (a.count - a.needed) - (b.count - b.needed)).slice(0, 3);
                return gaps.map(g => (
                  <div key={g.skill} className={`flex items-center justify-between p-2 rounded-lg border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                    <span className={`text-[11px] ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 500 }}>{g.skill}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${g.count >= g.needed ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`} style={{ fontWeight: 600 }}>
                        {g.count}/{g.needed} BA
                      </span>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </ModuleCard>

          <ModuleCard
            to="/what-if" icon={Lightbulb} title="What-If Scenarios" subtitle="Mô phỏng kịch bản phân bổ"
            accentColor="#d97706" delay={0.55}
          >
            <div className="space-y-2">
              {[
                { icon: Shield, label: 'So sánh Before/After metrics', color: '#d97706' },
                { icon: Layers, label: 'Assign/Remove/Transfer BA giữa dự án', color: '#7c3aed' },
                { icon: Target, label: 'Đánh giá impact utilization', color: '#0891b2' },
              ].map((f, i) => (
                <div key={i} className={`flex items-center gap-2 p-2 rounded-lg border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                  <f.icon className="w-3.5 h-3.5" style={{ color: f.color }} />
                  <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{f.label}</span>
                </div>
              ))}
            </div>
          </ModuleCard>
        </div>

        {/* ═══ Bottom Row: Alerts + Activity ═══ */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 pb-8">
          {/* Critical Alerts */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.55 }}
            className={`lg:col-span-2 rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200/80'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isDark ? 'bg-red-900/30' : 'bg-red-50'}`}>
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                </div>
                <h3 className={`text-[16px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Cảnh báo</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${isDark ? 'bg-red-900/30 text-red-400 border-red-800' : 'bg-red-50 text-red-500 border-red-100'}`} style={{ fontWeight: 600 }}>
                  {highAlerts} critical
                </span>
              </div>
              <NavLink to="/allocation" className="text-[11px] flex items-center gap-0.5 hover:opacity-80 transition-opacity" style={{ color: PRIMARY, fontWeight: 500 }}>
                Xử lý <ChevronRight className="w-3 h-3" />
              </NavLink>
            </div>
            <div className="space-y-2">
              {conflictAlerts.slice(0, 4).map((alert) => (
                <div key={alert.id} className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                  alert.severity === 'high'
                    ? isDark ? 'bg-red-900/20 border-red-800/50 hover:bg-red-900/30' : 'bg-red-50/50 border-red-100 hover:bg-red-50'
                    : isDark ? 'bg-amber-900/20 border-amber-800/50 hover:bg-amber-900/30' : 'bg-amber-50/50 border-amber-100 hover:bg-amber-50'
                }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${alert.severity === 'high' ? 'bg-red-500' : 'bg-amber-400'}`} />
                    <NavLink to={`/ba/${alert.baId}`} className={`text-[12px] hover:underline ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{alert.baName}</NavLink>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full ml-auto ${
                      alert.type === 'overload' ? 'bg-red-100 text-red-600' : alert.type === 'conflict' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'
                    }`} style={{ fontWeight: 600 }}>
                      {alert.type === 'overload' ? 'Quá tải' : alert.type === 'conflict' ? 'Xung đột' : 'Nhàn rỗi'}
                    </span>
                  </div>
                  <p className={`text-[12px] leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{alert.message}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Live Activity */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.6 }}
            className={`lg:col-span-3 rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200/80'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${PRIMARY}10` }}>
                  <Activity className="w-4 h-4" style={{ color: PRIMARY }} />
                </div>
                <h3 className={`text-[16px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Hoạt động gần đây</h3>
              </div>
              <span className="flex items-center gap-1.5 text-[10px] text-emerald-600" style={{ fontWeight: 500 }}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
              </span>
            </div>
            <div className="space-y-1">
              {recentActivity.map((act, i) => {
                const iconMap = {
                  assign:   { icon: Users, bg: `${PRIMARY}10`, color: PRIMARY },
                  alert:    { icon: AlertTriangle, bg: '#fef2f2', color: '#ef4444' },
                  phase:    { icon: ArrowRight, bg: '#fffbeb', color: '#d97706' },
                  resize:   { icon: GanttChart, bg: '#f5f3ff', color: '#7c3aed' },
                  complete: { icon: Star, bg: '#f0fdf4', color: '#059669' },
                };
                const cfg = iconMap[act.type];
                return (
                  <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.6 + i * 0.08 }}
                    className={`flex items-center gap-3 p-2.5 rounded-xl transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: cfg.bg, color: cfg.color }}>
                      <cfg.icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[12px] truncate ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 500 }}>{act.detail}</p>
                    </div>
                    <span className={`text-[10px] shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} style={{ fontWeight: 400 }}>{act.time}</span>
                  </motion.div>
                );
              })}
            </div>

            {/* Project status strip */}
            <div className={`mt-4 pt-4 border-t ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              <p className={`text-[10px] mb-2.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600, letterSpacing: '0.05em' }}>TRẠNG THÁI DỰ ÁN</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {projects.map(proj => {
                  const cfg: Record<string, { bg: string; text: string; dot: string }> = {
                    'In Progress': { bg: '#f0fdf4', text: '#059669', dot: '#10b981' },
                    'UAT': { bg: '#fffbeb', text: '#d97706', dot: '#f59e0b' },
                    'Completed': { bg: '#f9fafb', text: '#6b7280', dot: '#9ca3af' },
                    'Planning': { bg: PRIMARY_LIGHT, text: PRIMARY, dot: PRIMARY },
                    'On Hold': { bg: '#fef2f2', text: '#ef4444', dot: '#ef4444' },
                  };
                  const c = cfg[proj.status] || cfg['In Progress'];
                  return (
                    <NavLink key={proj.id} to={`/project/${proj.id}`} className={`shrink-0 px-3 py-2 rounded-xl border hover:shadow-md transition-all ${isDark ? 'border-gray-700' : 'border-gray-100'}`} style={{ background: isDark ? `${c.bg}80` : c.bg }}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: c.dot }} />
                        <span className={`text-[11px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{proj.name.split(' ')[0]}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px]" style={{ color: c.text, fontWeight: 500 }}>{proj.currentPhase}</span>
                        <span className="text-[9px] text-gray-400">{proj.assignedBAs.length} BA</span>
                      </div>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}