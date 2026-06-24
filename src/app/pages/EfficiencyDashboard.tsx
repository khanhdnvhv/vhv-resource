import { Target, DollarSign, Bug, Award, Users, Download } from 'lucide-react';
import { NavLink } from 'react-router';
import { toast } from 'sonner';
import {
  ResponsiveContainer, ComposedChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend,
  Bar, Line, LineChart, BarChart, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { useAppData } from '../data/AppDataContext';
import { useActivityLog } from '../data/ActivityLogContext';
import { useTheme } from '../data/ThemeContext';
import { exportEfficiencyCSV } from '../data/exportUtils';

function KPICard({ icon: Icon, label, value, subLabel, color }: {
  icon: React.ElementType; label: string; value: string; subLabel: string; color: string;
}) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-100 dark:border-gray-800 shadow-sm">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-[12px] text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-[24px] text-gray-900 dark:text-gray-100 mt-1" style={{ fontWeight: 700 }}>{value}</p>
      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">{subLabel}</p>
    </div>
  );
}

export function EfficiencyDashboard() {
  const { baProfiles, projects, projectROIData, skillGrowthData, monthlyUtilization } = useAppData();
  const { isDark } = useTheme();
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const tickColor = isDark ? '#64748b' : '#94a3b8';
  const tooltipStyle = { fontSize: 12, borderRadius: 8, background: isDark ? '#1e293b' : '#fff', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, color: isDark ? '#e2e8f0' : '#334155' };
  const legendStyle = { fontSize: 11, color: isDark ? '#94a3b8' : undefined };
  const avgUtil = Math.round(baProfiles.reduce((a, b) => a + b.utilizationRate, 0) / baProfiles.length);
  const totalBugsReduced = projects.reduce((a, b) => a + b.bugsReduced, 0);
  const avgROI = Math.round(projects.reduce((a, b) => a + b.roi, 0) / projects.length);
  const billableHours = Math.round(baProfiles.reduce((a, b) => a + (b.totalCapacity - b.netCapacity), 0));

  // Top performers
  const topPerformers = [...baProfiles]
    .sort((a, b) => b.utilizationRate - a.utilizationRate)
    .slice(0, 5);

  // Under-utilized
  const underUtilized = [...baProfiles]
    .sort((a, b) => a.utilizationRate - b.utilizationRate)
    .slice(0, 5);

  // Radar data for team skills
  const radarSkills = ['SQL', 'BPMN', 'UML', 'API Design', 'Power BI', 'Figma'];
  const radarData = radarSkills.map(skill => {
    const basWithSkill = baProfiles.filter(b => b.skills.some(s => s.name === skill));
    const avgLevel = basWithSkill.length > 0
      ? basWithSkill.reduce((a, b) => a + (b.skills.find(s => s.name === skill)?.level || 0), 0) / basWithSkill.length
      : 0;
    return { skill, level: Math.round(avgLevel * 20), fullMark: 100 };
  });

  // Utilization by seniority
  const utilBySeniority = ['Junior', 'Mid', 'Senior', 'Lead'].map(level => {
    const bas = baProfiles.filter(b => b.seniority === level);
    const avg = bas.length > 0 ? Math.round(bas.reduce((a, b) => a + b.utilizationRate, 0) / bas.length) : 0;
    return { level, utilization: avg, count: bas.length };
  });

  const { addEntry } = useActivityLog();

  const handleExport = () => {
    exportEfficiencyCSV(projects, baProfiles);
    addEntry({ type: 'export', category: 'Export', title: 'Export Efficiency Report', detail: `Xuất báo cáo hiệu suất: ${projects.length} dự án, ${baProfiles.length} BA.`, icon: 'download' });
    toast.success('Export báo cáo hiệu suất thành công!');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-[24px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>Module D: Báo cáo Hiệu suất</h1>
          <p className={`text-[13px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Efficiency & Value Dashboard — Dữ liệu cho quản lý</p>
        </div>
        <button onClick={handleExport}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12px] border transition-all shadow-sm ${isDark ? 'border-gray-700 bg-gray-800 text-gray-300 hover:bg-gray-700' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'}`}
          style={{ fontWeight: 600 }}>
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          icon={Target} label="Utilization Rate TB" value={`${avgUtil}%`}
          subLabel="Mục tiêu: 75% | Tối ưu: 70-85%" color="bg-blue-100 text-blue-600"
        />
        <KPICard
          icon={DollarSign} label="Billable Hours / Tuần" value={`${billableHours}h`}
          subLabel={`Trên tổng ${baProfiles.length * 40}h capacity`} color="bg-emerald-100 text-emerald-600"
        />
        <KPICard
          icon={Bug} label="Bug Nghiệp vụ giảm" value={`${totalBugsReduced}`}
          subLabel="Tổng bug giảm qua các dự án" color="bg-purple-100 text-purple-600"
        />
        <KPICard
          icon={Award} label="ROI Trung bình" value={`${avgROI}%`}
          subLabel="Hiệu quả đầu tư BA" color="bg-amber-100 text-amber-600"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Project ROI */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <h3 className={`text-[14px] mb-1 ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Project ROI & Bug Reduction</h3>
          <p className={`text-[11px] mb-4 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Đo lường hiệu quả BA theo dự án</p>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={projectROIData}>
              <CartesianGrid key="grid" strokeDasharray="3 3" stroke={gridColor} />
              <XAxis key="x" dataKey="name" tick={{ fontSize: 10, fill: tickColor }} stroke={tickColor} angle={-20} textAnchor="end" height={60} />
              <YAxis key="y-left" yAxisId="left" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} />
              <YAxis key="y-right" yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} />
              <Tooltip key="tooltip" contentStyle={tooltipStyle} />
              <Legend key="legend" wrapperStyle={legendStyle} />
              <Bar key="bar-bugs" yAxisId="left" dataKey="bugs" name="Bugs giảm" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              <Line key="line-roi" yAxisId="right" type="monotone" dataKey="roi" name="ROI (%)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
              <Line key="line-sat" yAxisId="right" type="monotone" dataKey="satisfaction" name="Satisfaction (%)" stroke="#22c55e" strokeWidth={2} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Skill Growth */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <h3 className={`text-[14px] mb-1 ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Growth Tracking — Kỹ năng đội ngũ</h3>
          <p className={`text-[11px] mb-4 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Mức trung bình kỹ năng qua từng quý</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={skillGrowthData}>
              <CartesianGrid key="grid" strokeDasharray="3 3" stroke={gridColor} />
              <XAxis key="x" dataKey="quarter" tick={{ fontSize: 10, fill: tickColor }} stroke={tickColor} />
              <YAxis key="y" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} domain={[1, 5]} />
              <Tooltip key="tooltip" contentStyle={tooltipStyle} />
              <Legend key="legend" wrapperStyle={legendStyle} />
              <Line key="line-sql" type="monotone" dataKey="sql" name="SQL" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
              <Line key="line-bpmn" type="monotone" dataKey="bpmn" name="BPMN" stroke="#ec4899" strokeWidth={2} dot={{ r: 3 }} />
              <Line key="line-uml" type="monotone" dataKey="uml" name="UML" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
              <Line key="line-api" type="monotone" dataKey="api" name="API Design" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
              <Line key="line-pbi" type="monotone" dataKey="powerbi" name="Power BI" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Radar: Team Skills */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Radar kỹ năng đội ngũ</h3>
          <ResponsiveContainer width="100%" height={260}>
            <RadarChart data={radarData}>
              <PolarGrid key="grid" stroke={isDark ? '#334155' : '#e2e8f0'} />
              <PolarAngleAxis key="angle" dataKey="skill" tick={{ fontSize: 10, fill: tickColor }} />
              <PolarRadiusAxis key="radius" tick={{ fontSize: 9, fill: tickColor }} domain={[0, 100]} />
              <Radar key="radar-team" name="Team Average" dataKey="level" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Utilization by Seniority */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Utilization theo Level</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={utilBySeniority}>
              <CartesianGrid key="grid" strokeDasharray="3 3" stroke={gridColor} />
              <XAxis key="x" dataKey="level" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} />
              <YAxis key="y" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} domain={[0, 100]} />
              <Tooltip key="tooltip" contentStyle={tooltipStyle} />
              <Bar key="bar-util" dataKey="utilization" name="Utilization (%)" fill="#6366f1" radius={[6, 6, 0, 0]}>
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Billable Trend */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Xu hướng Billable Rate</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyUtilization}>
              <CartesianGrid key="grid" strokeDasharray="3 3" stroke={gridColor} />
              <XAxis key="x" dataKey="month" tick={{ fontSize: 10, fill: tickColor }} stroke={tickColor} />
              <YAxis key="y" tick={{ fontSize: 11, fill: tickColor }} stroke={tickColor} />
              <Tooltip key="tooltip" contentStyle={tooltipStyle} />
              <Bar key="bar-avg" dataKey="avg" name="Billable (%)" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Row: Performance Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Performers */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-4 h-4 text-amber-500" />
            <h3 className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Top Performers</h3>
          </div>
          <div className="space-y-3">
            {topPerformers.map((ba, idx) => (
              <NavLink key={ba.id} to={`/ba/${ba.id}`} className={`flex items-center gap-3 rounded-lg p-1 -m-1 transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] ${
                  idx === 0 ? 'bg-yellow-500' : idx === 1 ? 'bg-gray-400' : idx === 2 ? 'bg-amber-700' : 'bg-gray-300'
                }`} style={{ fontWeight: 700 }}>{idx + 1}</span>
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] shrink-0"
                  style={{ background: ba.avatar, fontWeight: 600 }}
                >
                  {ba.name.split(' ').pop()?.[0]}
                </div>
                <div className="flex-1">
                  <span className={`text-[13px] ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 500 }}>{ba.name}</span>
                  <span className={`text-[11px] ml-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{ba.seniority}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-20 h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${ba.utilizationRate}%` }} />
                  </div>
                  <span className="text-[12px] text-emerald-600 w-10 text-right" style={{ fontWeight: 600 }}>{ba.utilizationRate}%</span>
                </div>
              </NavLink>
            ))}
          </div>
        </div>

        {/* Under-Utilized */}
        <div className={`rounded-xl p-5 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-blue-500" />
            <h3 className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-900'}`} style={{ fontWeight: 600 }}>Cần tối ưu (Under-Utilized)</h3>
          </div>
          <div className="space-y-3">
            {underUtilized.map((ba) => (
              <NavLink key={ba.id} to={`/ba/${ba.id}`} className={`flex items-center gap-3 rounded-lg p-1 -m-1 transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[11px] shrink-0"
                  style={{ background: ba.avatar, fontWeight: 600 }}
                >
                  {ba.name.split(' ').pop()?.[0]}
                </div>
                <div className="flex-1">
                  <span className={`text-[13px] ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 500 }}>{ba.name}</span>
                  <span className={`text-[11px] ml-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{ba.seniority} • {ba.currentProjects.length} dự án</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-20 h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                    <div className={`h-full rounded-full ${
                      ba.utilizationRate < 30 ? 'bg-red-400' : 'bg-amber-400'
                    }`} style={{ width: `${ba.utilizationRate}%` }} />
                  </div>
                  <span className="text-[12px] text-amber-600 w-10 text-right" style={{ fontWeight: 600 }}>{ba.utilizationRate}%</span>
                </div>
              </NavLink>
            ))}
          </div>
          <div className={`mt-4 p-3 rounded-lg ${isDark ? 'bg-blue-900/30' : 'bg-blue-50'}`}>
            <p className={`text-[11px] ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
              <strong>Gợi ý:</strong> Có {underUtilized.filter(b => b.utilizationRate < 40).length} BA dưới 40% utilization.
              Nên xem xét phân bổ vào các dự án đang thiếu nhân sự hoặc đào tạo chéo để tăng skill.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}