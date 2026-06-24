import { useState, useMemo } from 'react';
import { NavLink } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  Target, AlertTriangle, TrendingUp, Users, Briefcase,
  ChevronDown, ChevronUp, Star, Shield, BookOpen,
  Lightbulb, ArrowRight, Zap, BarChart3, Search,
  CheckCircle2, XCircle, Download, Filter, Eye
} from 'lucide-react';
import {
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, BarChart, Bar, XAxis,
  YAxis, CartesianGrid, Tooltip, Cell, Legend
} from 'recharts';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

const PRIMARY = '#006dc0';

interface SkillGap {
  skill: string;
  required: number; // how many projects need it
  available: number; // how many BAs have it at level 3+
  avgLevel: number;
  maxLevel: number;
  gap: number; // negative = gap, positive = surplus
  severity: 'critical' | 'warning' | 'ok' | 'surplus';
  basWith: string[];
  projectsNeeding: string[];
}

interface TrainingSuggestion {
  baName: string;
  baId: string;
  skill: string;
  currentLevel: number;
  targetLevel: number;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  estimatedWeeks: number;
}

export function SkillGapAnalysis() {
  const { baProfiles, projects, skillCatalog } = useAppData();
  const { isDark } = useTheme();
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'overview' | 'detail'>('overview');
  const [sortBy, setSortBy] = useState<'gap' | 'name' | 'required'>('gap');
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);

  // Calculate skill gaps
  const skillGaps = useMemo(() => {
    const gaps: SkillGap[] = [];
    const allRequiredSkills = new Map<string, Set<string>>();

    // Collect required skills from projects
    const relevantProjects = selectedProject === 'all'
      ? projects.filter(p => p.status !== 'Completed')
      : projects.filter(p => p.id === selectedProject);

    relevantProjects.forEach(p => {
      p.requiredSkills.forEach(sk => {
        if (!allRequiredSkills.has(sk)) allRequiredSkills.set(sk, new Set());
        allRequiredSkills.get(sk)!.add(p.name);
      });
    });

    // Also add skills from the catalog that BAs have
    const allSkillNames = new Set<string>();
    baProfiles.forEach(ba => ba.skills.forEach(s => allSkillNames.add(s.name)));
    allRequiredSkills.forEach((_, k) => allSkillNames.add(k));

    allSkillNames.forEach(skillName => {
      const projectsNeeding = allRequiredSkills.get(skillName);
      const required = projectsNeeding ? projectsNeeding.size : 0;

      const basWithSkill = baProfiles.filter(ba =>
        ba.skills.some(s => s.name === skillName && s.level >= 3) && !ba.onLeave
      );
      const allBAsWithAny = baProfiles.filter(ba =>
        ba.skills.some(s => s.name === skillName)
      );

      const levels = allBAsWithAny.map(ba => ba.skills.find(s => s.name === skillName)!.level);
      const avgLevel = levels.length > 0 ? Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10 : 0;
      const maxLevel = levels.length > 0 ? Math.max(...levels) : 0;

      const gap = basWithSkill.length - required;
      let severity: SkillGap['severity'];
      if (required === 0) severity = 'ok';
      else if (gap < -1) severity = 'critical';
      else if (gap < 0) severity = 'warning';
      else if (gap === 0) severity = 'ok';
      else severity = 'surplus';

      if (required > 0 || basWithSkill.length > 0) {
        gaps.push({
          skill: skillName,
          required,
          available: basWithSkill.length,
          avgLevel,
          maxLevel,
          gap,
          severity,
          basWith: basWithSkill.map(b => b.name),
          projectsNeeding: projectsNeeding ? Array.from(projectsNeeding) : [],
        });
      }
    });

    // Sort
    if (sortBy === 'gap') return gaps.sort((a, b) => a.gap - b.gap);
    if (sortBy === 'name') return gaps.sort((a, b) => a.skill.localeCompare(b.skill));
    return gaps.sort((a, b) => b.required - a.required);
  }, [baProfiles, projects, selectedProject, sortBy]);

  // Training suggestions
  const trainingSuggestions = useMemo((): TrainingSuggestion[] => {
    const suggestions: TrainingSuggestion[] = [];
    const criticalGaps = skillGaps.filter(g => g.severity === 'critical' || g.severity === 'warning');

    criticalGaps.forEach(gap => {
      // Find BAs who could learn this skill (don't have it yet or low level)
      const candidates = baProfiles
        .filter(ba => !ba.onLeave && ba.utilizationRate < 80)
        .map(ba => {
          const existing = ba.skills.find(s => s.name === gap.skill);
          return { ba, currentLevel: existing?.level || 0 };
        })
        .filter(c => c.currentLevel < 3)
        .sort((a, b) => b.currentLevel - a.currentLevel)
        .slice(0, 3);

      candidates.forEach(c => {
        suggestions.push({
          baName: c.ba.name,
          baId: c.ba.id,
          skill: gap.skill,
          currentLevel: c.currentLevel,
          targetLevel: 3,
          reason: `${gap.projectsNeeding.length} dự án cần ${gap.skill}`,
          priority: gap.severity === 'critical' ? 'high' : 'medium',
          estimatedWeeks: (3 - c.currentLevel) * 2,
        });
      });
    });

    return suggestions.sort((a, b) => (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1));
  }, [skillGaps, baProfiles]);

  // Summary stats
  const stats = useMemo(() => {
    const critical = skillGaps.filter(g => g.severity === 'critical').length;
    const warning = skillGaps.filter(g => g.severity === 'warning').length;
    const surplus = skillGaps.filter(g => g.severity === 'surplus').length;
    const totalSkills = skillGaps.length;
    const coverageRate = totalSkills > 0
      ? Math.round(((totalSkills - critical - warning) / totalSkills) * 100)
      : 100;
    return { critical, warning, surplus, totalSkills, coverageRate };
  }, [skillGaps]);

  // Chart data
  const radarData = useMemo(() => {
    return skillGaps
      .filter(g => g.required > 0)
      .slice(0, 10)
      .map(g => ({
        skill: g.skill.length > 10 ? g.skill.slice(0, 10) + '..' : g.skill,
        'Yêu cầu': g.required,
        'Hiện có': g.available,
        fullSkill: g.skill,
      }));
  }, [skillGaps]);

  const barData = useMemo(() => {
    return skillGaps
      .filter(g => g.required > 0)
      .sort((a, b) => a.gap - b.gap)
      .slice(0, 12)
      .map(g => ({
        name: g.skill.length > 12 ? g.skill.slice(0, 12) + '..' : g.skill,
        gap: g.gap,
        fill: g.gap < -1 ? '#ef4444' : g.gap < 0 ? '#f59e0b' : g.gap === 0 ? '#3b82f6' : '#22c55e',
      }));
  }, [skillGaps]);

  const severityColors = {
    critical: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300', dot: '#ef4444', border: 'border-red-200 dark:border-red-800' },
    warning: { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-300', dot: '#f59e0b', border: 'border-amber-200 dark:border-amber-800' },
    ok: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', dot: '#3b82f6', border: 'border-blue-200 dark:border-blue-800' },
    surplus: { bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-300', dot: '#22c55e', border: 'border-emerald-200 dark:border-emerald-800' },
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-[22px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
            Skill Gap Analysis
          </h1>
          <p className={`text-[13px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
            Phân tích khoảng cách năng lực team vs yêu cầu dự án
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedProject}
            onChange={e => setSelectedProject(e.target.value)}
            className={`px-3 py-2 rounded-xl border text-[12px] ${
              isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-700'
            }`}
          >
            <option value="all">Tất cả dự án đang chạy</option>
            {projects.filter(p => p.status !== 'Completed').map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <div className={`flex rounded-xl border overflow-hidden ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
            <button
              onClick={() => setViewMode('overview')}
              className={`px-3 py-2 text-[11px] ${viewMode === 'overview' ? 'bg-[#006dc0] text-white' : isDark ? 'bg-gray-800 text-gray-400' : 'bg-white text-gray-500'}`}
              style={{ fontWeight: 600 }}
            >
              Tổng quan
            </button>
            <button
              onClick={() => setViewMode('detail')}
              className={`px-3 py-2 text-[11px] ${viewMode === 'detail' ? 'bg-[#006dc0] text-white' : isDark ? 'bg-gray-800 text-gray-400' : 'bg-white text-gray-500'}`}
              style={{ fontWeight: 600 }}
            >
              Chi tiết
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Tổng skill', value: stats.totalSkills, icon: BookOpen, color: '#006dc0', bg: '#e8f4fd' },
          { label: 'Coverage', value: `${stats.coverageRate}%`, icon: Shield, color: '#22c55e', bg: '#dcfce7' },
          { label: 'Critical Gap', value: stats.critical, icon: XCircle, color: '#ef4444', bg: '#fee2e2' },
          { label: 'Warning', value: stats.warning, icon: AlertTriangle, color: '#f59e0b', bg: '#fef3c7' },
          { label: 'Surplus', value: stats.surplus, icon: CheckCircle2, color: '#22c55e', bg: '#d1fae5' },
        ].map((item, i) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`rounded-2xl border p-4 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: isDark ? `${item.color}20` : item.bg, color: item.color }}>
                <item.icon className="w-4 h-4" />
              </div>
              <span className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{item.label}</span>
            </div>
            <p className={`text-[24px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
              {item.value}
            </p>
          </motion.div>
        ))}
      </div>

      {viewMode === 'overview' ? (
        /* ═══ OVERVIEW MODE ═══ */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Radar Chart */}
          <div className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
            <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
              Yêu cầu vs Năng lực
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid key="pg" stroke={isDark ? '#374151' : '#e5e7eb'} />
                <PolarAngleAxis key="paa" dataKey="skill" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#6b7280' }} />
                <PolarRadiusAxis key="pra" tick={{ fontSize: 9, fill: isDark ? '#6b7280' : '#9ca3af' }} />
                <Radar key="r1" name="Yêu cầu" dataKey="Yêu cầu" stroke="#ef4444" fill="#ef4444" fillOpacity={0.15} strokeWidth={2} />
                <Radar key="r2" name="Hiện có" dataKey="Hiện có" stroke="#22c55e" fill="#22c55e" fillOpacity={0.15} strokeWidth={2} />
                <Legend key="lg" />
                <Tooltip key="tt" />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Gap Bar Chart */}
          <div className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
            <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
              Skill Gap Score (Negative = Thiếu)
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid key="cg" strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f3f4f6'} />
                <XAxis key="xa" type="number" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#6b7280' }} />
                <YAxis key="ya" type="category" dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9ca3af' : '#6b7280' }} width={90} />
                <Tooltip key="tt" />
                <Bar key="b1" dataKey="gap" name="Gap" radius={[0, 4, 4, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={`cell-${i}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Training Suggestions */}
          <div className={`rounded-2xl border p-5 lg:col-span-2 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-amber-500" />
                <h3 className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
                  Gợi ý đào tạo ({trainingSuggestions.length})
                </h3>
              </div>
            </div>
            {trainingSuggestions.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className={`w-10 h-10 mx-auto mb-2 ${isDark ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <p className={`text-[13px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Không có gap nghiêm trọng cần đào tạo!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {trainingSuggestions.slice(0, 9).map((s, i) => (
                  <motion.div
                    key={`${s.baId}-${s.skill}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className={`rounded-xl border p-3 ${isDark ? 'bg-gray-800/50 border-gray-700' : 'bg-gray-50/50 border-gray-200/50'}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <NavLink to={`/ba/${s.baId}`} className="group">
                        <span className={`text-[12px] group-hover:underline ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                          {s.baName.split(' ').slice(-2).join(' ')}
                        </span>
                      </NavLink>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded ${
                        s.priority === 'high' ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400' :
                        'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                      }`} style={{ fontWeight: 600 }}>
                        {s.priority === 'high' ? 'Ưu tiên cao' : 'Trung bình'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300" style={{ fontWeight: 600 }}>
                        {s.skill}
                      </span>
                      <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                        Lv{s.currentLevel} <ArrowRight className="w-3 h-3 inline" /> Lv{s.targetLevel}
                      </span>
                    </div>
                    <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{s.reason}</p>
                    <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                      ~{s.estimatedWeeks} tuần training
                    </p>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ═══ DETAIL MODE ═══ */
        <div className={`rounded-2xl border ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          {/* Sort controls */}
          <div className={`px-5 py-3 border-b flex items-center gap-3 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
            <span className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Sắp xếp:</span>
            {(['gap', 'name', 'required'] as const).map(s => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                className={`text-[11px] px-2.5 py-1 rounded-lg transition-colors ${
                  sortBy === s ? 'bg-[#006dc0] text-white' : isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'
                }`}
                style={{ fontWeight: sortBy === s ? 600 : 500 }}
              >
                {s === 'gap' ? 'Mức gap' : s === 'name' ? 'Tên skill' : 'Yêu cầu'}
              </button>
            ))}
            <span className={`ml-auto text-[11px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
              {skillGaps.length} skills
            </span>
          </div>

          {/* Skill list */}
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {skillGaps.map((gap, idx) => {
              const sev = severityColors[gap.severity];
              const isExpanded = expandedSkill === gap.skill;
              return (
                <div key={gap.skill}>
                  <button
                    onClick={() => setExpandedSkill(isExpanded ? null : gap.skill)}
                    className={`w-full px-5 py-3 flex items-center gap-4 text-left transition-colors ${
                      isDark ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50/50'
                    }`}
                  >
                    {/* Severity dot */}
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: sev.dot }} />

                    {/* Skill name */}
                    <div className="flex-1 min-w-0">
                      <span className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                        {gap.skill}
                      </span>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-center">
                        <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Yêu cầu</p>
                        <p className={`text-[14px] ${isDark ? 'text-gray-300' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{gap.required}</p>
                      </div>
                      <div className="text-center">
                        <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Hiện có</p>
                        <p className={`text-[14px] ${isDark ? 'text-gray-300' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{gap.available}</p>
                      </div>
                      <div className="text-center">
                        <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Avg Lv</p>
                        <p className={`text-[14px] ${isDark ? 'text-gray-300' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{gap.avgLevel}</p>
                      </div>
                      <span className={`text-[10px] px-2 py-1 rounded-lg ${sev.bg} ${sev.text}`} style={{ fontWeight: 600 }}>
                        {gap.severity === 'critical' ? 'Critical' : gap.severity === 'warning' ? 'Warning' : gap.severity === 'surplus' ? 'Surplus' : 'OK'}
                      </span>
                      <span className={`text-[16px] ${gap.gap < 0 ? 'text-red-500' : gap.gap > 0 ? 'text-emerald-500' : isDark ? 'text-gray-500' : 'text-gray-400'}`}
                        style={{ fontWeight: 700, minWidth: 30, textAlign: 'right' }}>
                        {gap.gap > 0 ? `+${gap.gap}` : gap.gap}
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </div>
                  </button>

                  {/* Expanded detail */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className={`px-5 pb-4 ${isDark ? 'bg-gray-800/30' : 'bg-gray-50/50'}`}>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
                            {/* BAs with this skill */}
                            <div>
                              <p className={`text-[11px] mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>
                                BA có skill này (Lv3+):
                              </p>
                              {gap.basWith.length === 0 ? (
                                <p className={`text-[11px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Không có BA nào</p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {gap.basWith.map(name => (
                                    <span key={name} className={`text-[10px] px-2 py-1 rounded-lg ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-white text-gray-600 border border-gray-200'}`}>
                                      {name.split(' ').slice(-2).join(' ')}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Projects needing this skill */}
                            <div>
                              <p className={`text-[11px] mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>
                                Dự án cần skill này:
                              </p>
                              {gap.projectsNeeding.length === 0 ? (
                                <p className={`text-[11px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Không có dự án nào</p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {gap.projectsNeeding.map(name => (
                                    <span key={name} className={`text-[10px] px-2 py-1 rounded-lg ${isDark ? 'bg-blue-900/30 text-blue-300' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                                      {name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
