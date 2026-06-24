import { useState, useMemo } from 'react';
import { NavLink } from 'react-router';
import { Calendar, ChevronRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ReferenceLine
} from 'recharts';
import type { Project, BAProfile } from '../data/mock-data';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

const PRIMARY = '#006dc0';

// Generate monthly workload for a BA based on their projects
// Uses phaseWorkloadMap as fallback when a phase has no explicit workloadPercent
function getBAMonthlyWorkload(
  ba: BAProfile,
  allProjects: Project[],
  phaseWorkloadMap: Record<string, { min: number; max: number }>,
) {
  const months = ['Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26', 'Jun 26', 'Jul 26', 'Aug 26'];
  const monthDates = [
    new Date(2026, 0, 1), new Date(2026, 1, 1), new Date(2026, 2, 1),
    new Date(2026, 3, 1), new Date(2026, 4, 1), new Date(2026, 5, 1),
    new Date(2026, 6, 1), new Date(2026, 7, 1),
  ];

  return months.map((month, idx) => {
    const monthStart = monthDates[idx];
    const monthEnd = new Date(monthStart);
    monthEnd.setMonth(monthEnd.getMonth() + 1);

    let totalWorkload = 0;
    const projectBreakdown: Record<string, number> = {};

    ba.currentProjects.forEach((projId) => {
      const proj = allProjects.find(p => p.id === projId);
      if (!proj) return;

      proj.phases.forEach((phase) => {
        const phaseStart = new Date(phase.startDate);
        const phaseEnd = new Date(phase.endDate);

        if (phaseStart < monthEnd && phaseEnd >= monthStart) {
          // Use stored workloadPercent; fall back to effort-profile avg if 0 or missing
          const profile = phaseWorkloadMap[phase.name];
          const wl = phase.workloadPercent > 0
            ? phase.workloadPercent
            : profile
              ? Math.round((profile.min + profile.max) / 2)
              : 50;
          totalWorkload += wl;
          projectBreakdown[proj.name] = (projectBreakdown[proj.name] || 0) + wl;
        }
      });
    });

    return { month, workload: Math.min(totalWorkload, 150), ...projectBreakdown };
  });
}

function PhaseTimeline({ project, allBAs }: { project: Project; allBAs: BAProfile[] }) {
  const { isDark } = useTheme();
  const totalDays = (new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24);

  const phaseColors: Record<string, string> = {
    'Analysis': 'bg-blue-500',
    'Development': 'bg-emerald-500',
    'UAT': 'bg-amber-500',
    'Handover': 'bg-purple-500',
  };

  const statusIcons: Record<string, React.ReactNode> = {
    'Completed': <CheckCircle2 className="w-3 h-3 text-emerald-500" />,
    'Active': <Clock className="w-3 h-3 text-blue-500" />,
    'Upcoming': <Calendar className="w-3 h-3 text-gray-400" />,
  };

  return (
    <div className={`rounded-xl border shadow-sm p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 600 }}>{project.name}</h3>
          <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{project.client} • {project.domain}</p>
        </div>
        <span className={`text-[11px] px-2 py-1 rounded-full ${
          project.status === 'In Progress' ? 'bg-green-100 text-green-700' :
          project.status === 'UAT' ? 'bg-amber-100 text-amber-700' :
          'bg-gray-100 text-gray-600'
        }`}>{project.status}</span>
      </div>

      {/* Timeline bar */}
      <div className="mb-4">
        <div className="flex h-8 rounded-lg overflow-hidden">
          {project.phases.map((phase) => {
            const phaseDays = (new Date(phase.endDate).getTime() - new Date(phase.startDate).getTime()) / (1000 * 60 * 60 * 24);
            const widthPercent = (phaseDays / totalDays) * 100;
            return (
              <div
                key={phase.name}
                className={`${phaseColors[phase.name]} ${phase.status === 'Active' ? 'opacity-100' : phase.status === 'Completed' ? 'opacity-60' : 'opacity-30'} relative group`}
                style={{ width: `${widthPercent}%` }}
                title={`${phase.name}: ${phase.workloadPercent}%`}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white text-[10px] truncate px-1" style={{ fontWeight: 600 }}>{phase.name}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between mt-1">
          <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{new Date(project.startDate).toLocaleDateString('vi-VN')}</span>
          <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{new Date(project.endDate).toLocaleDateString('vi-VN')}</span>
        </div>
      </div>

      {/* Phase details */}
      <div className="space-y-2">
        {project.phases.map((phase) => (
          <div key={phase.name} className="flex items-center gap-3 text-[12px]">
            {statusIcons[phase.status]}
            <span className="w-24" style={{ fontWeight: 500 }}>{phase.name}</span>
            <div className={`flex-1 h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
              <div
                className={`h-full rounded-full ${phaseColors[phase.name]} ${phase.status !== 'Completed' && phase.status !== 'Active' ? 'opacity-30' : ''}`}
                style={{ width: `${phase.workloadPercent}%` }}
              />
            </div>
            <span className={`w-10 text-right ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>{phase.workloadPercent}%</span>
            <span className={`text-[10px] w-40 text-right ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
              {new Date(phase.startDate).toLocaleDateString('vi-VN')} → {new Date(phase.endDate).toLocaleDateString('vi-VN')}
            </span>
          </div>
        ))}
      </div>

      {/* Assigned BAs */}
      <div className={`mt-4 pt-3 border-t ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
        <span className={`text-[11px] block mb-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>BA phân bổ</span>
        <div className="flex flex-wrap gap-2">
          {project.assignedBAs.map((baId) => {
            const ba = allBAs.find(b => b.id === baId);
            if (!ba) return null;
            return (
              <NavLink key={ba.id} to={`/ba/${ba.id}`} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg hover:ring-1 hover:ring-blue-300 transition-all ${isDark ? 'bg-gray-800' : 'bg-gray-50'}`}>
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px]"
                  style={{ background: ba.avatar, fontWeight: 600 }}
                >
                  {ba.name.split(' ').pop()?.[0]}
                </div>
                <span className="text-[11px]">{ba.name.split(' ').slice(-2).join(' ')}</span>
                <span className={`text-[10px] px-1 rounded ${
                  ba.utilizationRate > 90 ? 'bg-red-100 text-red-600' :
                  ba.utilizationRate > 70 ? 'bg-green-100 text-green-600' :
                  'bg-amber-100 text-amber-600'
                }`}>{ba.utilizationRate}%</span>
              </NavLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function WorkloadForecast() {
  const { baProfiles, projects, effortProfiles, thresholds } = useAppData();
  const { isDark } = useTheme();
  const [selectedBA, setSelectedBA] = useState<string>('ba-01');

  // Build a map of phase name → { min, max } from configurable effort profiles
  const phaseWorkloadMap = useMemo(() =>
    Object.fromEntries(effortProfiles.map(p => [p.phase, { min: p.min, max: p.max }])),
    [effortProfiles]
  );

  const selectedProfile = baProfiles.find(b => b.id === selectedBA);
  const workloadData = selectedProfile ? getBAMonthlyWorkload(selectedProfile, projects, phaseWorkloadMap) : [];

  // Derived thresholds for charts and heatmap
  const overloadLine = thresholds.overloadPercent;
  const optimalLine = thresholds.optimalMaxPercent;

  // Team-wide workload heatmap data
  const teamWorkload = baProfiles.filter(b => b.currentProjects.length > 0).map(ba => ({
    name: ba.name.split(' ').slice(-2).join(' '),
    utilization: ba.utilizationRate,
    projects: ba.currentProjects.length,
    phase: ba.currentProjects.map(pid => {
      const p = projects.find(pr => pr.id === pid);
      return p ? p.currentPhase : '';
    }).filter(Boolean).join(', '),
  }));

  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const tickColor = isDark ? '#64748b' : '#94a3b8';
  const tooltipBg = { fontSize: 12, borderRadius: 8, background: isDark ? '#1e293b' : '#fff', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, color: isDark ? '#e2e8f0' : '#334155' };

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-[24px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>Module B: Dự báo Workload</h1>
        <p className={`text-[13px] mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Phase-based Workload Forecasting — Tải theo giai đoạn dự án</p>
      </div>

      {/* Effort Profile Template */}
      <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
        <h3 className={`text-[14px] mb-3 ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Effort Profile Template</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {effortProfiles.map((item) => (
            <div key={item.phase} className={`relative p-4 rounded-lg border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
              <div className={`w-2 h-2 rounded-full ${item.color} mb-2`} />
              <p className={`text-[13px] ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 600 }}>{item.label}</p>
              <p className="text-[18px] mt-1" style={{ fontWeight: 700, color: '#006dc0' }}>{item.min}% - {item.max}%</p>
              <p className={`text-[11px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Team Workload Heatmap */}
      <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
        <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Bản đồ Workload toàn đội</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {teamWorkload.map((ba) => (
            <div
              key={ba.name}
              className={`p-3 rounded-lg border ${
                ba.utilization >= overloadLine    ? 'bg-red-50 border-red-200' :
                ba.utilization >= thresholds.optimalMinPercent ? 'bg-emerald-50 border-emerald-200' :
                ba.utilization >= 30              ? 'bg-blue-50 border-blue-200' :
                                                    'bg-amber-50 border-amber-200'
              }`}
            >
              <p className="text-[12px] truncate" style={{ fontWeight: 600 }}>{ba.name}</p>
              <p className={`text-[20px] mt-1 ${
                ba.utilization >= overloadLine    ? 'text-red-600' :
                ba.utilization >= thresholds.optimalMinPercent ? 'text-emerald-600' :
                ba.utilization >= 30              ? 'text-blue-600' : 'text-amber-600'
              }`} style={{ fontWeight: 700 }}>{ba.utilization}%</p>
              <p className="text-[10px] text-gray-500 mt-0.5">{ba.projects} dự án • {ba.phase}</p>
              {ba.utilization >= overloadLine && (
                <div className="flex items-center gap-1 mt-1.5">
                  <AlertTriangle className="w-3 h-3 text-red-500" />
                  <span className="text-[10px] text-red-600" style={{ fontWeight: 500 }}>Burnout risk!</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-4 text-[11px]">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-200" />&ge;{overloadLine}% Quá tải</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-200" />{thresholds.optimalMinPercent}–{overloadLine - 1}% Tối ưu</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-200" />30–{thresholds.optimalMinPercent - 1}% Bình thường</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-200" />&lt;30% Nhàn rỗi</span>
        </div>
      </div>

      {/* Individual BA Workload Chart */}
      <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Dự báo Workload cá nhân</h3>
          <select
            className={`border rounded-lg px-3 py-2 text-[13px] outline-none ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
            value={selectedBA}
            onChange={(e) => setSelectedBA(e.target.value)}
          >
            {baProfiles.filter(b => b.currentProjects.length > 0).map(ba => (
              <option key={ba.id} value={ba.id}>{ba.name}</option>
            ))}
          </select>
        </div>
        {selectedProfile && (
          <div className="mb-3 flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[12px]"
              style={{ background: selectedProfile.avatar, fontWeight: 600 }}
            >
              {selectedProfile.name.split(' ').pop()?.[0]}
            </div>
            <div>
              <NavLink to={`/ba/${selectedProfile.id}`} className="text-[13px] hover:underline" style={{ fontWeight: 600, color: PRIMARY }}>{selectedProfile.name}</NavLink>
              <span className="text-[11px] text-gray-500 ml-2">{selectedProfile.seniority} • {selectedProfile.currentProjects.length} dự án</span>
            </div>
          </div>
        )}
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={workloadData}>
            <CartesianGrid key="grid" strokeDasharray="3 3" stroke={gridColor} />
            <XAxis key="x" dataKey="month" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} />
            <YAxis key="y" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} domain={[0, 150]} />
            <Tooltip key="tooltip" contentStyle={tooltipBg} />
            <Legend key="legend" wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine key="ref-max" y={overloadLine} stroke="#ef4444" strokeDasharray="3 3" label={{ value: `Quá tải ${overloadLine}%`, fontSize: 10, fill: '#ef4444' }} />
            <ReferenceLine key="ref-opt" y={optimalLine} stroke="#22c55e" strokeDasharray="3 3" label={{ value: `Tối ưu ${optimalLine}%`, fontSize: 10, fill: '#22c55e' }} />
            <Bar key="bar-workload" dataKey="workload" name="Workload (%)" fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Project Timelines */}
      <div>
        <h3 className={`text-[16px] mb-4 ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Timeline dự án & Effort Profile</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.filter(p => p.status !== 'Completed').map((proj) => (
            <PhaseTimeline key={proj.id} project={proj} allBAs={baProfiles} />
          ))}
        </div>
      </div>
    </div>
  );
}