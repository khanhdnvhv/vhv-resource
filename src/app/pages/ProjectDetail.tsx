import { useParams, NavLink } from 'react-router';
import { motion } from 'motion/react';
import {
  ArrowLeft, Briefcase, Calendar, Clock, Users, MapPin,
  ChevronRight, Target, AlertTriangle, TrendingUp,
  BarChart3, CheckCircle2, Zap, Star, Shield,
  ExternalLink, Activity
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  PieChart, Pie, Cell
} from 'recharts';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

const PRIMARY = '#006dc0';
const PHASE_COLORS: Record<string, { color: string; bg: string; lightBg: string }> = {
  Analysis:    { color: '#3b82f6', bg: 'bg-blue-500',    lightBg: 'bg-blue-50 dark:bg-blue-900/20' },
  Development: { color: '#10b981', bg: 'bg-emerald-500', lightBg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  UAT:         { color: '#f59e0b', bg: 'bg-amber-500',   lightBg: 'bg-amber-50 dark:bg-amber-900/20' },
  Handover:    { color: '#8b5cf6', bg: 'bg-purple-500',  lightBg: 'bg-purple-50 dark:bg-purple-900/20' },
};

const STATUS_CFG: Record<string, { bg: string; text: string; dot: string }> = {
  'In Progress': { bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-400' },
  'UAT':         { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-400' },
  'Completed':   { bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400', dot: 'bg-gray-400' },
  'Planning':    { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-400' },
  'On Hold':     { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300', dot: 'bg-red-400' },
};

const SENIORITY_COLORS: Record<string, string> = {
  Junior: '#f97316', Mid: '#3b82f6', Senior: '#8b5cf6', Lead: '#06b6d4',
};

function daysBetween(a: string, b: string) {
  return Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60 * 24));
}

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { baProfiles, projects, conflictAlerts } = useAppData();
  const { isDark } = useTheme();

  const project = projects.find(p => p.id === id);
  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <Briefcase className="w-16 h-16 text-gray-300 dark:text-gray-600" />
        <p className="text-gray-500 dark:text-gray-400 text-[15px]" style={{ fontWeight: 600 }}>Project not found</p>
        <NavLink to="/gantt" className="text-[13px] flex items-center gap-1 hover:opacity-80" style={{ color: PRIMARY, fontWeight: 500 }}>
          <ArrowLeft className="w-4 h-4" /> Quay lại Gantt
        </NavLink>
      </div>
    );
  }

  const assignedBAs = baProfiles.filter(b => project.assignedBAs.includes(b.id));
  const projectAlerts = conflictAlerts.filter(a => a.projects.includes(project.name));
  const totalDays = daysBetween(project.startDate, project.endDate);
  const elapsed = daysBetween(project.startDate, '2026-03-07');
  const progress = Math.max(0, Math.min(100, Math.round((elapsed / totalDays) * 100)));
  const sc = STATUS_CFG[project.status] || STATUS_CFG['In Progress'];

  // Skill coverage: required vs team
  const skillCoverage = project.requiredSkills.map(skill => {
    const basWithSkill = assignedBAs.filter(b => b.skills.some(s => s.name === skill));
    const maxLevel = basWithSkill.reduce((max, b) => {
      const s = b.skills.find(s => s.name === skill);
      return s ? Math.max(max, s.level) : max;
    }, 0);
    return { skill, coverage: basWithSkill.length, maxLevel, total: assignedBAs.length };
  });

  // Radar data for skill coverage
  const radarData = skillCoverage.map(sc => ({
    skill: sc.skill,
    teamLevel: sc.maxLevel * 20,
    required: 60, // 3/5 = 60%
    fullMark: 100,
  }));

  // Workload by phase
  const phaseData = project.phases.map(ph => {
    const pc = PHASE_COLORS[ph.name] || PHASE_COLORS.Analysis;
    const days = daysBetween(ph.startDate, ph.endDate);
    return {
      name: ph.name,
      workload: ph.workloadPercent,
      days,
      status: ph.status,
      color: pc.color,
    };
  });

  // BA utilization pie for this project
  const baUtilData = assignedBAs.map(ba => ({
    name: ba.name.split(' ').pop() || ba.name,
    fullName: ba.name,
    utilization: ba.utilizationRate,
    color: SENIORITY_COLORS[ba.seniority] || '#6b7280',
  }));

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px]">
        <NavLink to="/gantt" className="hover:opacity-80 transition-opacity flex items-center gap-1" style={{ color: PRIMARY, fontWeight: 500 }}>
          <ArrowLeft className="w-3.5 h-3.5" /> Gantt Timeline
        </NavLink>
        <span className="text-gray-300 dark:text-gray-600">/</span>
        <span className="text-gray-700 dark:text-gray-300" style={{ fontWeight: 600 }}>{project.name}</span>
      </div>

      {/* Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
      >
        <div className="h-[4px]" style={{ background: `linear-gradient(90deg, ${PHASE_COLORS[project.currentPhase]?.color || PRIMARY}, ${(PHASE_COLORS[project.currentPhase]?.color || PRIMARY)}60)` }} />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap mb-1">
                <h1 className="text-[24px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 800 }}>{project.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] ${sc.bg} ${sc.text}`} style={{ fontWeight: 600 }}>
                  <span className={`inline-block w-1.5 h-1.5 rounded-full ${sc.dot} mr-1.5`} />
                  {project.status}
                </span>
              </div>
              <p className="text-[14px] text-gray-500 dark:text-gray-400" style={{ fontWeight: 500 }}>
                {project.client} &bull; {project.domain}
              </p>

              <div className="flex items-center gap-4 mt-3 flex-wrap text-[12px] text-gray-500 dark:text-gray-400">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(project.startDate).toLocaleDateString('vi-VN')} &rarr; {new Date(project.endDate).toLocaleDateString('vi-VN')}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {totalDays} ngày ({Math.round(totalDays / 7)} tuần)
                </div>
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  {assignedBAs.length} BA
                </div>
                <div className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  Phase: <span style={{ color: PHASE_COLORS[project.currentPhase]?.color, fontWeight: 600 }}>{project.currentPhase}</span>
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="hidden lg:flex items-center gap-3 shrink-0">
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px]" style={{ fontWeight: 800, color: PRIMARY }}>{progress}%</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Progress</div>
              </div>
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px] text-emerald-600" style={{ fontWeight: 800 }}>{project.roi}%</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>ROI</div>
              </div>
              <div className="text-center px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                <div className="text-[24px] text-purple-600" style={{ fontWeight: 800 }}>{project.bugsReduced}</div>
                <div className="text-[10px] text-gray-400" style={{ fontWeight: 500 }}>Bugs giảm</div>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] text-gray-400" style={{ fontWeight: 500 }}>Tiến độ tổng thể</span>
              <span className="text-[11px]" style={{ fontWeight: 600, color: PRIMARY }}>{progress}%</span>
            </div>
            <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 1, delay: 0.3 }}
                className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${PRIMARY}, ${PRIMARY}cc)` }} />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Alerts */}
      {projectAlerts.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="space-y-2">
            {projectAlerts.map(alert => (
              <div key={alert.id} className={`flex items-start gap-3 p-4 rounded-xl border ${
                alert.severity === 'high'
                  ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                  : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
              }`}>
                <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${alert.severity === 'high' ? 'text-red-500' : 'text-amber-500'}`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <NavLink to={`/ba/${alert.baId}`} className="text-[12px] text-gray-800 dark:text-gray-200 hover:underline" style={{ fontWeight: 600 }}>
                      {alert.baName}
                    </NavLink>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                      alert.type === 'overload' ? 'bg-red-100 dark:bg-red-800/50 text-red-700 dark:text-red-300' : 'bg-amber-100 dark:bg-amber-800/50 text-amber-700 dark:text-amber-300'
                    }`} style={{ fontWeight: 600 }}>
                      {alert.type === 'overload' ? 'Quá tải' : 'Xung đột'}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Phase Timeline */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center gap-2 mb-5">
          <Activity className="w-4 h-4" style={{ color: PRIMARY }} />
          <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Phase Timeline</h3>
        </div>
        <div className="space-y-4">
          {project.phases.map((phase, idx) => {
            const pc = PHASE_COLORS[phase.name] || PHASE_COLORS.Analysis;
            const phaseDays = daysBetween(phase.startDate, phase.endDate);
            const phasePercent = Math.round((phaseDays / totalDays) * 100);
            const isActive = phase.status === 'Active';
            const isCompleted = phase.status === 'Completed';
            return (
              <div key={phase.name} className="relative">
                <div className="flex items-center gap-4">
                  {/* Status icon */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 ${
                    isCompleted ? 'bg-emerald-100 dark:bg-emerald-900/30 border-emerald-400' :
                    isActive ? 'border-current animate-pulse' : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-600'
                  }`} style={isActive ? { borderColor: pc.color, color: pc.color } : undefined}>
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : isActive ? (
                      <div className="w-3 h-3 rounded-full" style={{ background: pc.color }} />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 600 }}>{phase.name}</span>
                        {isActive && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full text-white" style={{ background: pc.color, fontWeight: 600 }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-gray-400">
                        <span>{new Date(phase.startDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                        <span>&rarr;</span>
                        <span>{new Date(phase.endDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                        <span className="text-gray-300 dark:text-gray-600">|</span>
                        <span>{phaseDays} ngày</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{
                          width: isCompleted ? '100%' : isActive ? '60%' : '0%',
                          background: pc.color,
                          opacity: isCompleted ? 0.5 : 1,
                        }} />
                      </div>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400 w-12 text-right" style={{ fontWeight: 500 }}>
                        {phase.workloadPercent}% WL
                      </span>
                    </div>
                  </div>
                </div>
                {/* Connector line */}
                {idx < project.phases.length - 1 && (
                  <div className="absolute left-4 top-8 w-px h-4 bg-gray-200 dark:bg-gray-700 -translate-x-px" />
                )}
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Assigned BAs */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4" style={{ color: PRIMARY }} />
            <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>BA Team</h3>
            <span className="ml-auto text-[11px] text-gray-400 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800" style={{ fontWeight: 500 }}>
              {assignedBAs.length} người
            </span>
          </div>
          <div className="space-y-2.5">
            {assignedBAs.map(ba => {
              const matchedSkills = project.requiredSkills.filter(rs =>
                ba.skills.some(s => s.name === rs)
              );
              const matchPercent = Math.round((matchedSkills.length / project.requiredSkills.length) * 100);
              const utilColor = ba.utilizationRate > 85 ? '#ef4444' : ba.utilizationRate >= 60 ? '#10b981' : '#f59e0b';
              return (
                <NavLink key={ba.id} to={`/ba/${ba.id}`}
                  className="flex items-center gap-4 p-3.5 rounded-xl border border-gray-100 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all group">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-[14px] shrink-0"
                    style={{ background: ba.avatar, fontWeight: 700 }}>
                    {ba.name.split(' ').pop()?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 600 }}>{ba.name}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{
                        background: `${SENIORITY_COLORS[ba.seniority]}15`,
                        color: SENIORITY_COLORS[ba.seniority],
                        fontWeight: 600,
                      }}>
                        {ba.seniority}
                      </span>
                      {ba.onLeave && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600" style={{ fontWeight: 600 }}>Leave</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] text-gray-400">{ba.role}</span>
                      <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                      <span className="text-[11px]" style={{ color: utilColor, fontWeight: 500 }}>{ba.utilizationRate}% util</span>
                    </div>
                  </div>
                  <div className="hidden md:flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-gray-400" style={{ fontWeight: 500 }}>Skill match:</span>
                        <span className="text-[12px]" style={{
                          fontWeight: 700,
                          color: matchPercent === 100 ? '#10b981' : matchPercent >= 50 ? '#f59e0b' : '#ef4444'
                        }}>
                          {matchPercent}%
                        </span>
                      </div>
                      <div className="flex gap-1 mt-1 justify-end">
                        {project.requiredSkills.map(rs => {
                          const has = ba.skills.some(s => s.name === rs);
                          return (
                            <span key={rs} className={`text-[8px] px-1.5 py-0.5 rounded ${
                              has ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' : 'bg-red-50 dark:bg-red-900/20 text-red-400'
                            }`} style={{ fontWeight: 500 }}>
                              {rs.length > 8 ? rs.slice(0, 8) + '..' : rs}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-blue-400 transition-colors" />
                  </div>
                </NavLink>
              );
            })}
          </div>
        </motion.div>

        {/* Skill Radar + Metrics */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="space-y-4">
          {/* Skill Radar */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4" style={{ color: PRIMARY }} />
              <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Skill Coverage</h3>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={radarData}>
                <PolarGrid stroke={isDark ? '#374151' : '#e2e8f0'} />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#64748b' }} />
                <PolarRadiusAxis tick={{ fontSize: 9, fill: isDark ? '#6b7280' : '#94a3b8' }} domain={[0, 100]} />
                <Radar name="Team Level" dataKey="teamLevel" stroke={PRIMARY} fill={PRIMARY} fillOpacity={0.2} strokeWidth={2} />
                <Radar name="Required" dataKey="required" stroke="#ef4444" fill="none" strokeWidth={1.5} strokeDasharray="5 5" />
              </RadarChart>
            </ResponsiveContainer>
            <div className="flex items-center justify-center gap-4 mt-2 text-[10px]">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-[2px] rounded" style={{ background: PRIMARY }} />
                <span className="text-gray-500 dark:text-gray-400">Team Level</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-[2px] rounded bg-red-400" style={{ borderTop: '2px dashed #ef4444' }} />
                <span className="text-gray-500 dark:text-gray-400">Required</span>
              </div>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4" style={{ color: PRIMARY }} />
              <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Chỉ số dự án</h3>
            </div>
            <div className="space-y-3">
              {[
                { label: 'ROI', value: `${project.roi}%`, color: '#10b981', icon: TrendingUp },
                { label: 'Bugs giảm', value: `${project.bugsReduced}`, color: '#8b5cf6', icon: Zap },
                { label: 'Required Skills', value: `${project.requiredSkills.length}`, color: PRIMARY, icon: Star },
                { label: 'Thời gian', value: `${totalDays} ngày`, color: '#f59e0b', icon: Clock },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                  <m.icon className="w-4 h-4 shrink-0" style={{ color: m.color }} />
                  <span className="text-[12px] text-gray-500 dark:text-gray-400 flex-1" style={{ fontWeight: 500 }}>{m.label}</span>
                  <span className="text-[14px] text-gray-800 dark:text-gray-200" style={{ fontWeight: 700 }}>{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Workload by Phase Chart */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
        className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4" style={{ color: PRIMARY }} />
          <h3 className="text-[14px] text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>Workload theo Phase</h3>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={phaseData}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#64748b' }} stroke={isDark ? '#4b5563' : '#94a3b8'} />
            <YAxis tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#94a3b8' }} stroke={isDark ? '#4b5563' : '#94a3b8'} domain={[0, 100]} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: isDark ? '#1f2937' : '#fff', border: isDark ? '1px solid #374151' : '1px solid #e2e8f0', color: isDark ? '#e5e7eb' : '#1f2937' }} />
            <Bar dataKey="workload" name="Workload (%)" radius={[6, 6, 0, 0]}>
              {phaseData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} opacity={entry.status === 'Completed' ? 0.4 : entry.status === 'Active' ? 1 : 0.7} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* Quick Nav */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
        className="flex items-center gap-3 pb-4">
        <NavLink to="/gantt" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 transition-all text-[12px] text-gray-600 dark:text-gray-300" style={{ fontWeight: 500 }}>
          <Activity className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Xem trên Gantt
        </NavLink>
        <NavLink to="/allocation" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800 transition-all text-[12px] text-gray-600 dark:text-gray-300" style={{ fontWeight: 500 }}>
          <Zap className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Phân bổ thêm BA
        </NavLink>
      </motion.div>
    </div>
  );
}
