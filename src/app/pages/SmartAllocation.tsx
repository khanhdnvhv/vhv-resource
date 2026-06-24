import { useState, useMemo, useCallback } from 'react';
import {
  Zap, Search, CheckCircle2, AlertTriangle, ArrowRight, ArrowLeftRight,
  User, Briefcase, Sparkles, Target, Shield, Clock, TrendingUp,
  Users, BarChart3, Brain, ChevronDown, ChevronUp, Info,
  Layers, Star, X, Check, Gauge, Calendar, Flame,
  Lightbulb, UserPlus, Radar, GitCompareArrows
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar as RechartsRadar,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
  Legend
} from 'recharts';
import { toast } from 'sonner';
import type { BAProfile, Project } from '../data/mock-data';
import { useAppData } from '../data/AppDataContext';
import { useActivityLog } from '../data/ActivityLogContext';
import { useTheme } from '../data/ThemeContext';

const VHV_PRIMARY = '#006dc0';

// ─── Constants ───────────────────────────────────────────────
// PHASE_WORKLOAD is now dynamic — read from AppDataContext.effortProfiles

const SENIORITY_WEIGHT: Record<string, number> = { Junior: 1, Mid: 2, Senior: 3, Lead: 4 };
const SENIORITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Junior: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200' },
  Mid:    { bg: 'bg-blue-100',   text: 'text-blue-700',   border: 'border-blue-200' },
  Senior: { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200' },
  Lead:   { bg: 'bg-cyan-100',   text: 'text-cyan-700',   border: 'border-cyan-200' },
};

const DOMAIN_RELATIONS: Record<string, string[]> = {
  Healthcare: ['Pharma', 'Insurance'],
  Pharma: ['Healthcare', 'Insurance'],
  Finance: ['Banking', 'Insurance'],
  Banking: ['Finance', 'Insurance'],
  Insurance: ['Finance', 'Banking', 'Healthcare'],
  'E-commerce': ['Retail', 'Logistics'],
  Retail: ['E-commerce', 'Logistics'],
  Logistics: ['E-commerce', 'Retail', 'Supply Chain'],
  'Supply Chain': ['Logistics'],
  EdTech: ['SaaS'],
  SaaS: ['EdTech'],
};

// allSkills & allDomains moved inside component to use context data

// ─── Scoring Dimensions ──────────────────────────────────────
interface ScoreDimension {
  name: string;
  key: string;
  score: number;
  maxScore: number;
  weight: number;
  details: string[];
  icon: string;
}

interface EnhancedSuggestion {
  ba: BAProfile;
  totalScore: number;
  dimensions: ScoreDimension[];
  radarData: { axis: string; value: number }[];
  projectedUtilization: number;
  conflictRisks: { project: string; overlap: string; severity: 'high' | 'medium' | 'low' }[];
  teamFitNotes: string[];
  availableHours: number;
  requiredHours: number;
  fitLevel: 'excellent' | 'good' | 'fair' | 'poor';
}

interface TeamSuggestion {
  members: EnhancedSuggestion[];
  totalCoverage: number;
  avgScore: number;
  composition: string;
  risk: 'low' | 'medium' | 'high';
  reasoning: string[];
}

// ─── Smart Matching Engine ───────────────────────────────────
function computeEnhancedScore(
  ba: BAProfile,
  requiredSkills: string[],
  targetDomain: string,
  targetPhase: string,
  targetProject: Project | null,
  currentTeamIds: string[],
  allBAs: BAProfile[],
  projects: Project[],
  overloadPercent: number,
  optimalMinPercent: number,
  optimalMaxPercent: number,
  phaseWorkloadMap: Record<string, { min: number; max: number }>,
): EnhancedSuggestion {
  const dims: ScoreDimension[] = [];
  const conflictRisks: { project: string; overlap: string; severity: 'high' | 'medium' | 'low' }[] = [];
  const teamFitNotes: string[] = [];

  // 1. SKILL MATCH (weight: 30)
  const skillDetails: string[] = [];
  let skillRaw = 0;
  if (requiredSkills.length > 0) {
    requiredSkills.forEach(rs => {
      const found = ba.skills.find(s => s.name === rs);
      if (found) {
        const contrib = (found.level / 5) * (100 / requiredSkills.length);
        skillRaw += contrib;
        skillDetails.push(`${rs}: Lv${found.level}/5 (+${contrib.toFixed(0)})`);
      } else {
        skillDetails.push(`${rs}: Chưa có (-0)`);
      }
    });
  }
  dims.push({ name: 'Kỹ năng', key: 'skill', score: Math.min(100, skillRaw), maxScore: 100, weight: 30, details: skillDetails, icon: '🎯' });

  // 2. DOMAIN EXPERIENCE (weight: 20)
  const domDetails: string[] = [];
  let domRaw = 0;
  if (targetDomain) {
    if (ba.domains.includes(targetDomain)) {
      domRaw = 100;
      domDetails.push(`Kinh nghiệm trực tiếp: ${targetDomain}`);
    } else {
      const related = DOMAIN_RELATIONS[targetDomain] || [];
      const relatedMatch = ba.domains.filter(d => related.includes(d));
      if (relatedMatch.length > 0) {
        domRaw = 60;
        domDetails.push(`Domain liên quan: ${relatedMatch.join(', ')}`);
      } else {
        domDetails.push('Chưa có kinh nghiệm domain này');
      }
    }
  }
  dims.push({ name: 'Domain', key: 'domain', score: domRaw, maxScore: 100, weight: 20, details: domDetails, icon: '🏢' });

  // 3. AVAILABILITY & CAPACITY (weight: 25)
  const capDetails: string[] = [];
  let capRaw = 0;
  const phaseLoadEntry = { min: Math.round((optimalMinPercent + optimalMaxPercent) / 2 * 0.6), max: Math.round((optimalMinPercent + optimalMaxPercent) / 2 * 0.9) };
  // Use passed-in phaseWorkloadMap if provided, else fallback
  const phaseLoad = phaseWorkloadMap[targetPhase] || phaseLoadEntry;
  const avgPhaseLoad = (phaseLoad.min + phaseLoad.max) / 2;
  const requiredHours = (avgPhaseLoad / 100) * 40;
  const available = ba.netCapacity;

  if (available >= requiredHours) {
    capRaw = 100;
    capDetails.push(`Đủ capacity: ${available}h khả dụng / ${requiredHours.toFixed(0)}h cần`);
  } else if (available >= requiredHours * 0.6) {
    capRaw = 60;
    capDetails.push(`Thiếu nhẹ: ${available}h / ${requiredHours.toFixed(0)}h cần`);
  } else if (available > 0) {
    capRaw = 30;
    capDetails.push(`Thiếu nhiều: chỉ còn ${available}h / ${requiredHours.toFixed(0)}h cần`);
  } else {
    capRaw = 0;
    capDetails.push('Không còn capacity');
  }

  // Optimal utilization bonus (optimalMin–optimalMax is sweet spot)
  const projectedUtil = Math.min(100, ba.utilizationRate + (requiredHours / 40) * 100);
  if (projectedUtil >= optimalMinPercent && projectedUtil <= optimalMaxPercent) {
    capRaw = Math.min(100, capRaw + 15);
    capDetails.push(`Utilization dự kiến tối ưu: ${projectedUtil.toFixed(0)}%`);
  } else if (projectedUtil > overloadPercent) {
    capRaw = Math.max(0, capRaw - 20);
    capDetails.push(`⚠️ Sẽ quá tải: ${projectedUtil.toFixed(0)}%`);
  }
  dims.push({ name: 'Capacity', key: 'capacity', score: Math.max(0, Math.min(100, capRaw)), maxScore: 100, weight: 25, details: capDetails, icon: '⏰' });

  // 4. SENIORITY FIT (weight: 10)
  const senDetails: string[] = [];
  let senRaw = 50;
  const senWeight = SENIORITY_WEIGHT[ba.seniority];
  if (targetPhase === 'Analysis') {
    if (senWeight >= 3) { senRaw = 100; senDetails.push('Senior/Lead phù hợp cho Analysis'); }
    else if (senWeight === 2) { senRaw = 60; senDetails.push('Mid có thể hỗ trợ Analysis'); }
    else { senRaw = 30; senDetails.push('Junior cần mentor cho phase Analysis'); }
  } else if (targetPhase === 'Development') {
    senRaw = 70; senDetails.push('Dev Support phù hợp mọi cấp độ');
  } else if (targetPhase === 'UAT') {
    if (senWeight >= 2) { senRaw = 90; senDetails.push('Mid+ phù hợp cho UAT'); }
    else { senRaw = 50; senDetails.push('Junior có thể hỗ trợ UAT cơ bản'); }
  } else {
    if (senWeight >= 3) { senRaw = 100; senDetails.push('Senior/Lead phù hợp cho Handover'); }
    else { senRaw = 40; senDetails.push('Handover cần kinh nghiệm cao'); }
  }
  dims.push({ name: 'Seniority', key: 'seniority', score: senRaw, maxScore: 100, weight: 10, details: senDetails, icon: '🎖️' });

  // 5. CONFLICT & TIMELINE (weight: 15)
  const confDetails: string[] = [];
  let confRaw = 100;

  // Conflict threshold: phases where effort profile min >= this % are "high-load"
  const HIGH_LOAD_THRESHOLD = 60;
  const targetProfile = phaseWorkloadMap[targetPhase];
  const targetMin = targetProfile?.min ?? 60;

  ba.currentProjects.forEach(pid => {
    const p = projects.find(pr => pr.id === pid);
    if (!p) return;
    const activePhase = p.phases.find(ph => ph.status === 'Active');
    if (!activePhase) return;

    const existingProfile = phaseWorkloadMap[activePhase.name];
    const existingMin = existingProfile?.min ?? 50;
    const existingMax = existingProfile?.max ?? 80;

    if (existingMin >= HIGH_LOAD_THRESHOLD && targetMin >= HIGH_LOAD_THRESHOLD) {
      // Both phases demand heavy BA effort — real conflict
      const severity = activePhase.workloadPercent >= existingMax ? 'high' : 'medium';
      confRaw -= severity === 'high' ? 40 : 25;
      conflictRisks.push({
        project: p.name,
        overlap: `${activePhase.name} (${activePhase.workloadPercent}% vs profile ${existingMin}–${existingMax}%)`,
        severity,
      });
      confDetails.push(`⚠️ Đang bận ${p.name} — ${activePhase.name} (${activePhase.workloadPercent}%)`);
    } else {
      // Low-load phase (e.g. Dev Support 20-30%) — minor impact
      if (existingMin >= HIGH_LOAD_THRESHOLD) {
        confRaw -= 10;
        confDetails.push(`⚠️ ${p.name}: ${activePhase.name} (${activePhase.workloadPercent}%) — nhẹ`);
      } else {
        confDetails.push(`${p.name}: ${activePhase.name} (${activePhase.workloadPercent}%)`);
      }
    }
  });

  if (ba.onLeave) {
    confRaw = 0;
    confDetails.push('⚠️ Đang nghỉ phép');
  }
  if (conflictRisks.length === 0 && !ba.onLeave) {
    confDetails.push('Không có conflict');
  }

  dims.push({ name: 'Timeline', key: 'timeline', score: Math.max(0, confRaw), maxScore: 100, weight: 15, details: confDetails, icon: '📅' });

  // Team synergy analysis
  if (currentTeamIds.length > 0) {
    const sharedProjects = currentTeamIds.filter(tid =>
      ba.currentProjects.some(pid => {
        const p = projects.find(pr => pr.id === pid);
        return p?.assignedBAs.includes(tid);
      })
    );
    if (sharedProjects.length > 0) {
      teamFitNotes.push(`Đã từng làm việc cùng ${sharedProjects.length} thành viên hiện tại`);
    }
    const hasSeniorInTeam = currentTeamIds.some(tid => {
      const b = allBAs.find(bp => bp.id === tid);
      return b && SENIORITY_WEIGHT[b.seniority] >= 3;
    });
    if (ba.seniority === 'Junior' && hasSeniorInTeam) {
      teamFitNotes.push('Có Senior/Lead mentor trong team');
    }
  }

  // Calculate total weighted score
  const totalScore = dims.reduce((sum, d) => sum + (d.score * d.weight / 100), 0);

  // Radar data
  const radarData = dims.map(d => ({
    axis: d.name,
    value: d.score,
  }));

  const fitLevel: EnhancedSuggestion['fitLevel'] =
    totalScore >= 75 ? 'excellent' : totalScore >= 55 ? 'good' : totalScore >= 35 ? 'fair' : 'poor';

  return {
    ba,
    totalScore: Math.round(totalScore),
    dimensions: dims,
    radarData,
    projectedUtilization: Math.min(100, Math.round(projectedUtil)),
    conflictRisks,
    teamFitNotes,
    availableHours: available,
    requiredHours,
    fitLevel,
  };
}

function suggestTeams(suggestions: EnhancedSuggestion[], phase: string): TeamSuggestion[] {
  const teams: TeamSuggestion[] = [];
  const viable = suggestions.filter(s => s.totalScore >= 30 && !s.ba.onLeave);
  const leads = viable.filter(s => s.ba.seniority === 'Lead');
  const seniors = viable.filter(s => s.ba.seniority === 'Senior');
  const mids = viable.filter(s => s.ba.seniority === 'Mid');
  const juniors = viable.filter(s => s.ba.seniority === 'Junior');

  // Team A: Analysis-focused (1 Lead/Senior + 1 Mid + 1 support)
  if (phase === 'Analysis') {
    const anchor = [...leads, ...seniors][0];
    const mid = mids[0];
    const support = [...mids.slice(1), ...juniors][0];
    if (anchor && mid) {
      const members = [anchor, mid, support].filter(Boolean) as EnhancedSuggestion[];
      const coverage = members.reduce((s, m) => s + m.dimensions.find(d => d.key === 'skill')!.score, 0) / members.length;
      teams.push({
        members,
        totalCoverage: Math.round(coverage),
        avgScore: Math.round(members.reduce((s, m) => s + m.totalScore, 0) / members.length),
        composition: `${anchor.ba.seniority} + Mid${support ? ' + Support' : ''}`,
        risk: anchor.conflictRisks.length > 0 || mid.conflictRisks.length > 0 ? 'medium' : 'low',
        reasoning: [
          `${anchor.ba.name.split(' ').slice(-2).join(' ')} dẫn dắt (${anchor.totalScore}pts)`,
          `${mid.ba.name.split(' ').slice(-2).join(' ')} phối hợp (${mid.totalScore}pts)`,
          ...(support ? [`${support.ba.name.split(' ').slice(-2).join(' ')} hỗ trợ (${support.totalScore}pts)`] : []),
        ],
      });
    }
  }

  // Team B: Lean team (top 2 by score)
  if (viable.length >= 2) {
    const top2 = viable.slice(0, 2);
    teams.push({
      members: top2,
      totalCoverage: Math.round(top2.reduce((s, m) => s + m.dimensions.find(d => d.key === 'skill')!.score, 0) / 2),
      avgScore: Math.round(top2.reduce((s, m) => s + m.totalScore, 0) / 2),
      composition: `${top2[0].ba.seniority} + ${top2[1].ba.seniority}`,
      risk: top2.some(t => t.conflictRisks.length > 0) ? 'medium' : 'low',
      reasoning: [
        'Team gọn nhẹ, tối ưu chi phí',
        `Top 2 matching score: ${top2.map(t => t.totalScore).join(' & ')}pts`,
      ],
    });
  }

  // Team C: Max-coverage (diverse skills)
  if (viable.length >= 3) {
    const diverseSet: EnhancedSuggestion[] = [viable[0]];
    for (const s of viable.slice(1)) {
      if (diverseSet.length >= 3) break;
      const existingSkills = new Set(diverseSet.flatMap(d => d.ba.skills.map(sk => sk.name)));
      const newSkills = s.ba.skills.filter(sk => !existingSkills.has(sk.name));
      if (newSkills.length > 0) diverseSet.push(s);
    }
    if (diverseSet.length < 3 && viable.length >= 3) {
      diverseSet.push(viable.find(v => !diverseSet.includes(v))!);
    }
    teams.push({
      members: diverseSet,
      totalCoverage: Math.round(diverseSet.reduce((s, m) => s + m.dimensions.find(d => d.key === 'skill')!.score, 0) / diverseSet.length),
      avgScore: Math.round(diverseSet.reduce((s, m) => s + m.totalScore, 0) / diverseSet.length),
      composition: diverseSet.map(d => d.ba.seniority).join(' + '),
      risk: diverseSet.filter(d => d.conflictRisks.length > 0).length > 1 ? 'high' : 'low',
      reasoning: [
        'Đa dạng kỹ năng, coverage tối đa',
        `${diverseSet.length} thành viên từ các chuyên môn khác nhau`,
      ],
    });
  }

  return teams;
}

// ─── Sub-components ──────────────────────────────────────────
function ScoreBadge({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' | 'lg' }) {
  const color = score >= 75 ? 'from-emerald-500 to-green-600' : score >= 55 ? 'from-sky-500 to-blue-600' :
    score >= 35 ? 'from-amber-500 to-orange-600' : 'from-red-500 to-rose-600';
  const sz = size === 'lg' ? 'w-16 h-16 text-[22px]' : size === 'md' ? 'w-12 h-12 text-[17px]' : 'w-9 h-9 text-[13px]';
  return (
    <div className={`${sz} rounded-xl bg-gradient-to-br ${color} flex flex-col items-center justify-center text-white shadow-lg`}>
      <span style={{ fontWeight: 800 }}>{score}</span>
      {size !== 'sm' && <span className="text-[7px] opacity-80 -mt-0.5" style={{ fontWeight: 600 }}>SCORE</span>}
    </div>
  );
}

function FitBadge({ level }: { level: EnhancedSuggestion['fitLevel'] }) {
  const cfg = {
    excellent: { label: 'Rất phù hợp', bg: 'bg-emerald-100', text: 'text-emerald-700', icon: <Star className="w-3 h-3" /> },
    good: { label: 'Phù hợp', bg: 'bg-blue-100', text: 'text-blue-700', icon: <CheckCircle2 className="w-3 h-3" /> },
    fair: { label: 'Tạm được', bg: 'bg-amber-100', text: 'text-amber-700', icon: <Info className="w-3 h-3" /> },
    poor: { label: 'Không phù hợp', bg: 'bg-red-100', text: 'text-red-700', icon: <AlertTriangle className="w-3 h-3" /> },
  }[level];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`} style={{ fontWeight: 600 }}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

function DimensionBar({ dim }: { dim: ScoreDimension }) {
  const { isDark } = useTheme();
  const pct = (dim.score / dim.maxScore) * 100;
  const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-blue-500' : pct >= 20 ? 'bg-amber-500' : 'bg-red-400';
  return (
    <div className="group">
      <div className="flex items-center justify-between mb-1">
        <span className={`text-[11px] flex items-center gap-1.5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 600 }}>
          <span>{dim.icon}</span> {dim.name}
          <span className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 400 }}>({dim.weight}%)</span>
        </span>
        <span className="text-[12px]" style={{ fontWeight: 700, color: pct >= 70 ? '#059669' : pct >= 40 ? '#3b82f6' : pct >= 20 ? '#d97706' : '#ef4444' }}>
          {dim.score.toFixed(0)}
        </span>
      </div>
      <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
        <motion.div
          initial={{ width: 0 }} animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className={`h-full rounded-full ${barColor}`}
        />
      </div>
      <div className="max-h-0 group-hover:max-h-32 overflow-hidden transition-all duration-300">
        <div className="pt-1.5 space-y-0.5">
          {dim.details.map((d, i) => (
            <p key={i} className={`text-[10px] ${d.startsWith('⚠️') ? 'text-red-500' : isDark ? 'text-gray-500' : 'text-gray-400'}`}>{d}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

function UtilizationPreview({ current, projected }: { current: number; projected: number }) {
  const { isDark } = useTheme();
  const curColor = current > 90 ? '#ef4444' : current > 75 ? '#f59e0b' : current > 50 ? '#3b82f6' : '#9ca3af';
  const projColor = projected > 90 ? '#ef4444' : projected > 85 ? '#f59e0b' : projected > 70 ? '#22c55e' : '#3b82f6';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Hiện tại</span>
          <span style={{ fontWeight: 700, color: curColor }}>{current}%</span>
        </div>
        <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
          <div className="h-full rounded-full transition-all" style={{ width: `${current}%`, background: curColor }} />
        </div>
      </div>
      <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
      <div className="flex-1">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Dự kiến</span>
          <span style={{ fontWeight: 700, color: projColor }}>{projected}%</span>
        </div>
        <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${projected}%` }}
            transition={{ duration: 0.8 }}
            className="h-full rounded-full" style={{ background: projColor }} />
        </div>
      </div>
    </div>
  );
}

// ─── Enhanced Match Card ─────────────────────────────────────
function EnhancedMatchCard({
  suggestion, rank, isComparing, onToggleCompare, onAssign
}: {
  suggestion: EnhancedSuggestion;
  rank: number;
  isComparing: boolean;
  onToggleCompare: (id: string) => void;
  onAssign: (baId: string) => void;
}) {
  const { isDark } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const ba = suggestion.ba;
  const senCfg = SENIORITY_COLORS[ba.seniority];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.05 }}
      className={`rounded-xl border shadow-sm overflow-hidden transition-all ${isDark ? 'bg-gray-900' : 'bg-white'} ${
        isComparing ? 'border-blue-300 ring-1 ring-blue-200' : isDark ? 'border-gray-700 hover:shadow-md' : 'border-gray-100 hover:shadow-md'
      }`}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Rank badge */}
          <div className="relative shrink-0">
            {rank <= 3 && (
              <div className={`absolute -top-1 -left-1 w-4 h-4 rounded-full flex items-center justify-center text-white text-[8px] z-10 shadow ${
                rank === 1 ? 'bg-amber-500' : rank === 2 ? 'bg-gray-400' : 'bg-amber-700'
              }`} style={{ fontWeight: 800 }}>{rank}</div>
            )}
            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white text-[14px] shadow-sm"
              style={{ background: ba.avatar, fontWeight: 700 }}>{ba.name.split(' ').pop()?.[0]}</div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>{ba.name}</span>
              <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${senCfg.bg} ${senCfg.text}`} style={{ fontWeight: 600 }}>{ba.seniority}</span>
              <FitBadge level={suggestion.fitLevel} />
            </div>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {ba.skills.slice(0, 5).map(s => (
                <span key={s.name} className={`text-[9px] px-1.5 py-[2px] rounded ${isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'}`} style={{ fontWeight: 500 }}>
                  {s.name} <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>Lv{s.level}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Score */}
          <ScoreBadge score={suggestion.totalScore} />
        </div>

        {/* Dimensions mini bars */}
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {suggestion.dimensions.map(d => {
            const pct = d.score;
            const clr = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-blue-500' : pct >= 20 ? 'bg-amber-500' : 'bg-red-400';
            return (
              <div key={d.key} className="text-center" title={`${d.name}: ${d.score.toFixed(0)}/100`}>
                <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
                  <div className={`h-full rounded-full ${clr}`} style={{ width: `${pct}%` }} />
                </div>
                <span className={`text-[8px] mt-0.5 block ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{d.icon}</span>
              </div>
            );
          })}
        </div>

        {/* Utilization Preview */}
        <div className="mt-3">
          <UtilizationPreview current={ba.utilizationRate} projected={suggestion.projectedUtilization} />
        </div>

        {/* Conflict risks inline */}
        {suggestion.conflictRisks.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
            {suggestion.conflictRisks.map((r, i) => (
              <span key={i} className={`text-[9px] px-1.5 py-0.5 rounded ${
                r.severity === 'high' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
              }`} style={{ fontWeight: 500 }}>{r.project}: {r.overlap}</span>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className={`flex items-center justify-between mt-3 pt-3 border-t ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
          <div className="flex items-center gap-2">
            <button onClick={() => setExpanded(!expanded)}
              className={`text-[11px] flex items-center gap-1 transition-colors ${isDark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`} style={{ fontWeight: 500 }}>
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              Chi tiết
            </button>
            <button onClick={() => onToggleCompare(ba.id)}
              className={`text-[11px] flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                isComparing ? 'bg-blue-100 text-blue-700' : isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-100'
              }`} style={{ fontWeight: 500 }}>
              <GitCompareArrows className="w-3 h-3" />
              {isComparing ? 'Bỏ so sánh' : 'So sánh'}
            </button>
          </div>
          <button onClick={() => onAssign(ba.id)}
            className="text-[11px] text-white px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm" style={{ fontWeight: 600, background: '#006dc0' }}>
            <UserPlus className="w-3 h-3" /> Assign
          </button>
        </div>
      </div>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className={`px-4 pb-4 space-y-2.5 border-t pt-3 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              {suggestion.dimensions.map(d => <DimensionBar key={d.key} dim={d} />)}
              {suggestion.teamFitNotes.length > 0 && (
                <div className={`mt-2 p-2 rounded-lg ${isDark ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-100'}`}>
                  <span className="text-[10px] text-blue-700" style={{ fontWeight: 600 }}>Team Synergy:</span>
                  {suggestion.teamFitNotes.map((n, i) => (
                    <p key={i} className="text-[10px] text-blue-600 mt-0.5">{n}</p>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Comparison Panel ────────────────────────────────────────
function ComparisonPanel({ suggestions, onClose }: { suggestions: EnhancedSuggestion[]; onClose: () => void }) {
  const { isDark } = useTheme();
  const radarData = suggestions[0]?.radarData.map((_, i) => {
    const obj: Record<string, string | number> = { axis: suggestions[0].radarData[i].axis };
    suggestions.forEach((s, si) => {
      obj[`ba${si}`] = s.radarData[i].value;
    });
    return obj;
  }) || [];

  const RADAR_COLORS = ['#6366f1', '#f59e0b', '#10b981'];

  const barData = suggestions.map(s => ({
    name: s.ba.name.split(' ').slice(-2).join(' '),
    current: s.ba.utilizationRate,
    projected: s.projectedUtilization,
    score: s.totalScore,
  }));

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border shadow-lg overflow-hidden ${isDark ? 'bg-gray-900 border-blue-800' : 'bg-white border-blue-100'}`}>
      <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-blue-900/20 border-blue-800' : 'bg-gradient-to-r from-blue-50 to-sky-50 border-blue-100'}`}>
        <div className="flex items-center gap-2">
          <GitCompareArrows className="w-4 h-4" style={{ color: '#006dc0' }} />
          <span className="text-[14px]" style={{ fontWeight: 700, color: '#005a9e' }}>So sánh BA ({suggestions.length})</span>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-white/60"><X className="w-4 h-4 text-gray-500" /></button>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Radar */}
          <div>
            <p className="text-[11px] text-gray-500 mb-2" style={{ fontWeight: 600 }}>Radar đa chiều</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height={240}>
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 8, fill: '#9ca3af' }} />
                  {suggestions.map((s, i) => (
                    <RechartsRadar key={s.ba.id} name={s.ba.name.split(' ').slice(-2).join(' ')}
                      dataKey={`ba${i}`} stroke={RADAR_COLORS[i]} fill={RADAR_COLORS[i]} fillOpacity={0.15} strokeWidth={2} />
                  ))}
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {/* Bar comparison */}
          <div>
            <p className="text-[11px] text-gray-500 mb-2" style={{ fontWeight: 600 }}>What-If: Utilization trước/sau</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Bar dataKey="current" name="Hiện tại" radius={[0, 4, 4, 0]} barSize={12}>
                    {barData.map((_, i) => <Cell key={i} fill="#94a3b8" />)}
                  </Bar>
                  <Bar dataKey="projected" name="Dự kiến" radius={[0, 4, 4, 0]} barSize={12}>
                    {barData.map((entry, i) => (
                      <Cell key={i} fill={entry.projected > 90 ? '#ef4444' : entry.projected > 75 ? '#f59e0b' : '#22c55e'} />
                    ))}
                  </Bar>
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        {/* Summary table */}
        <div className="mt-3 border border-gray-100 rounded-lg overflow-hidden">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-3 py-2 text-left text-gray-500" style={{ fontWeight: 600 }}>BA</th>
                <th className="px-3 py-2 text-center text-gray-500" style={{ fontWeight: 600 }}>Score</th>
                <th className="px-3 py-2 text-center text-gray-500" style={{ fontWeight: 600 }}>Capacity</th>
                <th className="px-3 py-2 text-center text-gray-500" style={{ fontWeight: 600 }}>Dự kiến</th>
                <th className="px-3 py-2 text-center text-gray-500" style={{ fontWeight: 600 }}>Risks</th>
                <th className="px-3 py-2 text-center text-gray-500" style={{ fontWeight: 600 }}>Fit</th>
              </tr>
            </thead>
            <tbody>
              {suggestions.map((s, i) => (
                <tr key={s.ba.id} className="border-t border-gray-50">
                  <td className="px-3 py-2 flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px]"
                      style={{ background: s.ba.avatar, fontWeight: 700 }}>{s.ba.name.split(' ').pop()?.[0]}</div>
                    <span style={{ fontWeight: 600 }}>{s.ba.name.split(' ').slice(-2).join(' ')}</span>
                  </td>
                  <td className="px-3 py-2 text-center" style={{ fontWeight: 700, color: RADAR_COLORS[i] }}>{s.totalScore}</td>
                  <td className="px-3 py-2 text-center">{s.availableHours}h/{s.requiredHours.toFixed(0)}h</td>
                  <td className="px-3 py-2 text-center" style={{ fontWeight: 600, color: s.projectedUtilization > 90 ? '#ef4444' : '#059669' }}>{s.projectedUtilization}%</td>
                  <td className="px-3 py-2 text-center">{s.conflictRisks.length === 0 ? <span className="text-emerald-500">✓</span> : <span className="text-red-500">{s.conflictRisks.length}</span>}</td>
                  <td className="px-3 py-2 text-center"><FitBadge level={s.fitLevel} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Team Suggestion Card ────────────────────────────────────
function TeamCard({ team, index, onAssignTeam }: { team: TeamSuggestion; index: number; onAssignTeam: (ids: string[]) => void }) {
  const { isDark } = useTheme();
  const riskCfg = { low: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Thấp' },
    medium: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Trung bình' },
    high: { bg: 'bg-red-100', text: 'text-red-700', label: 'Cao' } }[team.risk];
  const labels = ['Đội khuyến nghị', 'Đội gọn nhẹ', 'Đội đa năng'];
  const icons = [<Star key="0" className="w-3.5 h-3.5" />, <Target key="1" className="w-3.5 h-3.5" />, <Layers key="2" className="w-3.5 h-3.5" />];
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }}
      className={`rounded-xl border p-4 ${isDark ? 'bg-gray-900' : 'bg-white'} ${index === 0 ? 'border-blue-200 ring-1 ring-blue-100' : isDark ? 'border-gray-700' : 'border-gray-100'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${index === 0 ? 'bg-blue-100 text-blue-600' : isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'}`}>
            {icons[index] || icons[0]}
          </div>
          <div>
            <span className={`text-[12px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>{labels[index] || `Đội ${index + 1}`}</span>
            <span className={`text-[10px] ml-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{team.composition}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${riskCfg.bg} ${riskCfg.text}`} style={{ fontWeight: 600 }}>Risk: {riskCfg.label}</span>
          <ScoreBadge score={team.avgScore} size="sm" />
        </div>
      </div>
      <div className="flex items-center gap-2 mb-3">
        {team.members.map(m => (
          <div key={m.ba.id} className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${isDark ? 'bg-gray-800' : 'bg-gray-50'}`}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px]"
              style={{ background: m.ba.avatar, fontWeight: 700 }}>{m.ba.name.split(' ').pop()?.[0]}</div>
            <div>
              <p className={`text-[10px] ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 600 }}>{m.ba.name.split(' ').slice(-2).join(' ')}</p>
              <p className={`text-[8px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{m.ba.seniority} • {m.totalScore}pts</p>
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-0.5 mb-3">
        {team.reasoning.map((r, i) => (
          <p key={i} className={`text-[10px] flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            <Lightbulb className="w-2.5 h-2.5 text-amber-400 shrink-0" /> {r}
          </p>
        ))}
      </div>
      <button onClick={() => onAssignTeam(team.members.map(m => m.ba.id))}
        className={`w-full text-[11px] py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 ${isDark ? 'bg-blue-900/30 text-blue-400 hover:bg-blue-900/50' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}
        style={{ fontWeight: 600 }}>
        <Users className="w-3 h-3" /> Assign cả đội
      </button>
    </motion.div>
  );
}

// ─── Main Component ──────────────────────────────────────────
export function SmartAllocation() {
  const { isDark } = useTheme();
  const { baProfiles, projects, conflictAlerts, thresholds, effortProfiles } = useAppData();
  const phaseWorkloadMap = useMemo(() =>
    Object.fromEntries(effortProfiles.map(p => [p.phase, { min: p.min, max: p.max }])),
    [effortProfiles]
  );
  const { addEntry: addActivityEntry } = useActivityLog();
  const allSkills = useMemo(() => Array.from(new Set(baProfiles.flatMap(b => b.skills.map(s => s.name)))).sort(), [baProfiles]);
  const allDomains = useMemo(() => Array.from(new Set(baProfiles.flatMap(b => b.domains))).sort(), [baProfiles]);
  const [mode, setMode] = useState<'new' | 'existing'>('existing');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projectName, setProjectName] = useState('Dự án mới XYZ');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedDomain, setSelectedDomain] = useState('');
  const [selectedPhase, setSelectedPhase] = useState('Analysis');
  const [minSeniority, setMinSeniority] = useState<string>('');
  const [maxUtilization, setMaxUtilization] = useState(100);
  const [showResults, setShowResults] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'individual' | 'team'>('individual');
  const [showFilters, setShowFilters] = useState(false);

  // Auto-fill from existing project
  const selectedProject = useMemo(() => projects.find(p => p.id === selectedProjectId), [selectedProjectId]);

  const handleSelectProject = useCallback((pid: string) => {
    setSelectedProjectId(pid);
    const proj = projects.find(p => p.id === pid);
    if (proj) {
      setSelectedSkills(proj.requiredSkills);
      setSelectedDomain(proj.domain);
      setSelectedPhase(proj.currentPhase);
      setShowResults(false);
    }
  }, []);

  // Compute suggestions
  const suggestions = useMemo(() => {
    if (!showResults) return [];
    const targetProj = mode === 'existing' ? selectedProject : null;
    const currentTeam = targetProj?.assignedBAs || [];
    let results = baProfiles
      .filter(ba => !ba.onLeave)
      .map(ba => computeEnhancedScore(ba, selectedSkills, selectedDomain, selectedPhase, targetProj, currentTeam, baProfiles, projects, thresholds.overloadPercent, thresholds.optimalMinPercent, thresholds.optimalMaxPercent, phaseWorkloadMap))
      .sort((a, b) => b.totalScore - a.totalScore);

    if (minSeniority) {
      const minW = SENIORITY_WEIGHT[minSeniority] || 0;
      results = results.filter(r => SENIORITY_WEIGHT[r.ba.seniority] >= minW);
    }
    if (maxUtilization < 100) {
      results = results.filter(r => r.ba.utilizationRate <= maxUtilization);
    }
    return results;
  }, [showResults, selectedSkills, selectedDomain, selectedPhase, mode, selectedProject, minSeniority, maxUtilization, phaseWorkloadMap, baProfiles, projects, thresholds]);

  const teamSuggestions = useMemo(() => {
    if (suggestions.length < 2) return [];
    return suggestTeams(suggestions, selectedPhase);
  }, [suggestions, selectedPhase]);

  const compareSuggestions = useMemo(() =>
    suggestions.filter(s => compareIds.includes(s.ba.id)),
  [suggestions, compareIds]);

  const toggleCompare = useCallback((id: string) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= 3 ? prev : [...prev, id]);
  }, []);

  const toggleSkill = (skill: string) => setSelectedSkills(p => p.includes(skill) ? p.filter(s => s !== skill) : [...p, skill]);

  const handleAssign = useCallback((baId: string) => {
    const ba = baProfiles.find(b => b.id === baId);
    const projName = mode === 'existing' ? selectedProject?.name : projectName;
    if (ba && projName) {
      toast.success(`Đã assign ${ba.name.split(' ').slice(-2).join(' ')} vào ${projName}`, {
        description: `Phase: ${selectedPhase} | Score: ${suggestions.find(s => s.ba.id === baId)?.totalScore || 0}pts`,
      });
      addActivityEntry({ type: 'allocation', category: 'Allocation', title: `Assign ${ba.name.split(' ').slice(-2).join(' ')}`, detail: `Assign vào ${projName} — Phase: ${selectedPhase}`, icon: 'zap', relatedId: baId });
    }
  }, [mode, selectedProject, projectName, selectedPhase, suggestions, addActivityEntry, baProfiles]);

  const handleAssignTeam = useCallback((ids: string[]) => {
    const projName = mode === 'existing' ? selectedProject?.name : projectName;
    const names = ids.map(id => baProfiles.find(b => b.id === id)?.name.split(' ').slice(-2).join(' ')).filter(Boolean);
    toast.success(`Đã assign đội ${names.join(', ')} vào ${projName}`, { description: `Phase: ${selectedPhase}` });
    addActivityEntry({ type: 'allocation', category: 'Allocation', title: `Assign team (${ids.length} BA)`, detail: `${names.join(', ')} → ${projName} — Phase: ${selectedPhase}`, icon: 'zap' });
  }, [mode, selectedProject, projectName, selectedPhase, addActivityEntry, baProfiles]);

  const handleSearch = () => {
    if (selectedSkills.length === 0 && !selectedDomain) {
      toast.warning('Vui lòng chọn ít nhất 1 kỹ năng hoặc domain');
      return;
    }
    setShowResults(true);
    setCompareIds([]);
  };

  // Stats
  const stats = useMemo(() => {
    if (suggestions.length === 0) return null;
    const excellent = suggestions.filter(s => s.fitLevel === 'excellent').length;
    const good = suggestions.filter(s => s.fitLevel === 'good').length;
    const withRisks = suggestions.filter(s => s.conflictRisks.length > 0).length;
    const avgScore = Math.round(suggestions.reduce((s, x) => s + x.totalScore, 0) / suggestions.length);
    return { excellent, good, withRisks, avgScore, total: suggestions.length };
  }, [suggestions]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-[24px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>Module C: Phân bổ Thông minh</h1>
          <p className={`text-[13px] mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            Smart Allocation Engine — AI-powered match-making với scoring đa chiều, so sánh radar, what-if simulation
          </p>
        </div>
        {showResults && (
          <div className="flex items-center gap-2">
            <div className={`flex border rounded-xl p-1 shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
              <button onClick={() => setActiveTab('individual')}
                className={`px-3 py-1.5 rounded-lg text-[12px] transition-all ${activeTab === 'individual' ? 'text-white shadow-sm' : isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-50'}`}
                style={activeTab === 'individual' ? { background: '#006dc0', fontWeight: 500 } : { fontWeight: 500 }}>
                <User className="w-3.5 h-3.5 inline mr-1" />Cá nhân
              </button>
              <button onClick={() => setActiveTab('team')}
                className={`px-3 py-1.5 rounded-lg text-[12px] transition-all ${activeTab === 'team' ? 'text-white shadow-sm' : isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-50'}`}
                style={activeTab === 'team' ? { background: '#006dc0', fontWeight: 500 } : { fontWeight: 500 }}>
                <Users className="w-3.5 h-3.5 inline mr-1" />Gợi ý đội ({teamSuggestions.length})
              </button>
            </div>
            {compareIds.length > 0 && (
              <button onClick={() => setCompareIds([])}
                className={`text-[11px] flex items-center gap-1 px-2 py-1.5 rounded-lg border shadow-sm ${isDark ? 'text-gray-400 hover:text-red-400 border-gray-700 bg-gray-900' : 'text-gray-500 hover:text-red-500 border-gray-200 bg-white'}`} style={{ fontWeight: 500 }}>
                <X className="w-3 h-3" /> Xoá so sánh
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ─── Left Panel: Smart Request Builder ─── */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          {/* Mode selection */}
          <div className={`rounded-xl p-4 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#006dc0' }}>
                <Brain className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>Smart Request</h3>
                <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Cấu hình yêu cầu tìm kiếm</p>
              </div>
            </div>

            {/* Mode toggle */}
            <div className={`flex gap-1 mb-4 rounded-lg p-1 ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
              <button onClick={() => { setMode('existing'); setShowResults(false); }}
                className={`flex-1 text-[11px] py-2 rounded-md transition-all ${mode === 'existing' ? (isDark ? 'bg-gray-700 shadow-sm text-blue-400' : 'bg-white shadow-sm text-blue-700') : isDark ? 'text-gray-500' : 'text-gray-500'}`}
                style={{ fontWeight: 600 }}>
                <Briefcase className="w-3 h-3 inline mr-1" />Dự án có sẵn
              </button>
              <button onClick={() => { setMode('new'); setShowResults(false); }}
                className={`flex-1 text-[11px] py-2 rounded-md transition-all ${mode === 'new' ? (isDark ? 'bg-gray-700 shadow-sm text-blue-400' : 'bg-white shadow-sm text-blue-700') : isDark ? 'text-gray-500' : 'text-gray-500'}`}
                style={{ fontWeight: 600 }}>
                <Sparkles className="w-3 h-3 inline mr-1" />Yêu cầu mới
              </button>
            </div>

            {/* Existing project */}
            {mode === 'existing' && (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-gray-500 block mb-1.5" style={{ fontWeight: 500 }}>Chọn dự án</label>
                  <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                    {projects.filter(p => p.status !== 'Completed').map(p => (
                      <button key={p.id} onClick={() => handleSelectProject(p.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                          selectedProjectId === p.id ? 'border-blue-300 bg-blue-50 ring-1 ring-blue-200' : isDark ? 'border-gray-700 hover:border-gray-600 bg-gray-800' : 'border-gray-100 hover:border-gray-200 bg-white'
                        }`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px]" style={{ fontWeight: 600 }}>{p.name}</span>
                          {selectedProjectId === p.id && <Check className="w-3.5 h-3.5" style={{ color: '#006dc0' }} />}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[9px] px-1.5 py-[1px] rounded bg-gray-100 text-gray-500">{p.domain}</span>
                          <span className={`text-[9px] px-1.5 py-[1px] rounded ${
                            p.status === 'In Progress' ? 'bg-emerald-100 text-emerald-700' : p.status === 'UAT' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
                          }`}>{p.currentPhase}</span>
                          <span className="text-[9px] text-gray-400 ml-auto">{p.assignedBAs.length} BA</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                {selectedProject && (
                  <div className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-100">
                    <p className="text-[10px] text-blue-700" style={{ fontWeight: 600 }}>Auto-fill từ dự án:</p>
                    <p className="text-[10px] text-blue-600 mt-0.5">Domain: {selectedProject.domain} | Phase: {selectedProject.currentPhase}</p>
                    <p className="text-[10px] text-blue-600">Skills: {selectedProject.requiredSkills.join(', ')}</p>
                  </div>
                )}
              </div>
            )}

            {/* New project */}
            {mode === 'new' && (
              <div className="space-y-3">
                <div>
                  <label className={`text-[11px] block mb-1.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>Tên dự án</label>
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)}
                    className={`w-full border rounded-lg px-3 py-2 text-[12px] outline-none focus:border-blue-400 ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`} />
                </div>
                <div>
                  <label className={`text-[11px] block mb-1.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>Domain</label>
                  <select className={`w-full border rounded-lg px-3 py-2 text-[12px] outline-none ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
                    value={selectedDomain} onChange={(e) => setSelectedDomain(e.target.value)}>
                    <option value="">-- Chọn domain --</option>
                    {allDomains.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
            )}

            {/* Phase */}
            <div className="mt-3">
              <label className={`text-[11px] block mb-1.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>Phase</label>
              <div className="grid grid-cols-2 gap-1.5">
                {effortProfiles.map((ep) => (
                  <button key={ep.phase} onClick={() => setSelectedPhase(ep.phase)}
                    className={`text-[10px] py-2 rounded-lg border transition-all ${
                      selectedPhase === ep.phase ? 'text-white shadow-sm' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                    }`} style={{ fontWeight: 600, ...(selectedPhase === ep.phase ? { background: '#006dc0', borderColor: '#006dc0' } : {}) }}>
                    {ep.label}
                    <span className={`block text-[8px] mt-0.5 ${selectedPhase === ep.phase ? 'text-white/70' : 'text-gray-400'}`}>
                      {ep.min}–{ep.max}%
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Skills */}
            <div className="mt-3">
              <label className={`text-[11px] block mb-1.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>
                Kỹ năng yêu cầu ({selectedSkills.length})
              </label>
              <div className="flex flex-wrap gap-1">
                {allSkills.map(skill => (
                  <button key={skill} onClick={() => toggleSkill(skill)}
                    className={`text-[10px] px-2 py-1 rounded-full border transition-all ${
                      selectedSkills.includes(skill) ? 'bg-blue-100 border-blue-300 text-blue-700' : isDark ? 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-gray-50 border-gray-200 text-gray-500 hover:border-gray-300'
                    }`} style={{ fontWeight: 500 }}>
                    {selectedSkills.includes(skill) && <Check className="w-2.5 h-2.5 inline mr-0.5" />}
                    {skill}
                  </button>
                ))}
              </div>
            </div>

            {/* Advanced filters */}
            <div className="mt-3">
              <button onClick={() => setShowFilters(!showFilters)}
                className="text-[11px] text-gray-500 hover:text-blue-600 flex items-center gap-1 transition-colors" style={{ fontWeight: 500 }}>
                {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Bộ lọc nâng cao
              </button>
              <AnimatePresence>
                {showFilters && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden">
                    <div className="pt-3 space-y-3">
                      <div>
                        <label className={`text-[10px] block mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>Seniority tối thiểu</label>
                        <select className={`w-full border rounded-lg px-3 py-1.5 text-[11px] outline-none ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
                          value={minSeniority} onChange={e => setMinSeniority(e.target.value)}>
                          <option value="">Tất cả</option>
                          <option value="Mid">Mid+</option>
                          <option value="Senior">Senior+</option>
                          <option value="Lead">Lead</option>
                        </select>
                      </div>
                      <div>
                        <label className={`text-[10px] block mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 500 }}>
                          Max Utilization: {maxUtilization}%
                        </label>
                        <input type="range" min={30} max={100} step={5} value={maxUtilization}
                          onChange={e => setMaxUtilization(Number(e.target.value))}
                          className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-blue-600" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Search button */}
            <button onClick={handleSearch}
              className="w-full mt-4 text-white rounded-xl py-3 text-[13px] transition-all flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
              style={{ fontWeight: 600, background: 'linear-gradient(135deg, #006dc0, #005a9e)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'linear-gradient(135deg, #005a9e, #004a85)'}
              onMouseLeave={e => e.currentTarget.style.background = 'linear-gradient(135deg, #006dc0, #005a9e)'}>
              <Zap className="w-4 h-4" />
              Tìm BA phù hợp
            </button>
          </div>

          {/* Active Conflict Alerts */}
          <div className={`rounded-xl p-4 border shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <h3 className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 600 }}>Conflict Alerts</h3>
              <span className="text-[10px] text-red-500 ml-auto" style={{ fontWeight: 600 }}>
                {conflictAlerts.filter(a => a.severity === 'high').length} critical
              </span>
            </div>
            <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
              {conflictAlerts.map(alert => (
                <div key={alert.id} className={`p-2.5 rounded-lg border ${
                  alert.severity === 'high' ? 'bg-red-50 border-red-100' : alert.type === 'idle' ? 'bg-amber-50 border-amber-100' : 'bg-orange-50 border-orange-100'
                }`}>
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className={`w-2 h-2 rounded-full ${alert.severity === 'high' ? 'bg-red-500' : 'bg-amber-400'}`} />
                    <span className="text-[11px]" style={{ fontWeight: 600 }}>{alert.baName}</span>
                    <span className={`text-[8px] px-1 py-0.5 rounded ml-auto ${
                      alert.type === 'overload' ? 'bg-red-200 text-red-700' : alert.type === 'idle' ? 'bg-amber-200 text-amber-700' : 'bg-orange-200 text-orange-700'
                    }`} style={{ fontWeight: 600 }}>{alert.type}</span>
                  </div>
                  <p className="text-[10px] text-gray-600 leading-relaxed">{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ─── Right Panel: Results ─── */}
        <div className="lg:col-span-8 xl:col-span-9">
          {!showResults ? (
            <div className={`rounded-2xl border shadow-sm p-12 text-center ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
              <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4 ${isDark ? 'bg-gradient-to-br from-blue-900/40 to-sky-900/40' : 'bg-gradient-to-br from-blue-100 to-sky-100'}`}>
                <Brain className="w-10 h-10 text-blue-400" />
              </div>
              <h3 className={`text-[18px] mb-2 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>Smart Allocation Engine</h3>
              <p className={`text-[13px] max-w-md mx-auto ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                Chọn dự án hoặc cấu hình yêu cầu mới, sau đó nhấn "Tìm BA phù hợp" để engine tính toán matching score đa chiều.
              </p>
              <div className="flex items-center justify-center gap-6 mt-6">
                {[
                  { icon: <Target className="w-5 h-5" />, label: 'Skill Match', desc: 'Matching theo level' },
                  { icon: <Shield className="w-5 h-5" />, label: 'Conflict Check', desc: 'Phát hiện xung đột' },
                  { icon: <BarChart3 className="w-5 h-5" />, label: 'What-If', desc: 'Dự báo utilization' },
                  { icon: <Users className="w-5 h-5" />, label: 'Team Suggest', desc: 'Gợi ý đội tối ưu' },
                ].map((f, i) => (
                  <div key={i} className="text-center">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-1.5 ${isDark ? 'bg-gray-800 text-gray-500' : 'bg-gray-100 text-gray-400'}`}>{f.icon}</div>
                    <p className={`text-[11px] ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 600 }}>{f.label}</p>
                    <p className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Stats summary */}
              {stats && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { label: 'Tổng BA', value: stats.total, icon: <Users className="w-4 h-4" />, color: 'text-gray-700', bg: 'bg-gray-50' },
                    { label: 'Rất phù hợp', value: stats.excellent, icon: <Star className="w-4 h-4" />, color: 'text-emerald-700', bg: 'bg-emerald-50' },
                    { label: 'Phù hợp', value: stats.good, icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-blue-700', bg: 'bg-blue-50' },
                    { label: 'Có risk', value: stats.withRisks, icon: <AlertTriangle className="w-4 h-4" />, color: 'text-amber-700', bg: 'bg-amber-50' },
                    { label: 'Avg Score', value: stats.avgScore, icon: <Gauge className="w-4 h-4" />, color: 'text-blue-700', bg: 'bg-blue-50' },
                  ].map((s, i) => (
                    <div key={i} className={`${isDark ? 'bg-gray-900 border-gray-700' : s.bg + ' border-gray-100'} rounded-xl p-3 border`}>
                      <div className={`flex items-center gap-1.5 ${s.color} mb-1`}>
                        {s.icon}
                        <span className="text-[10px]" style={{ fontWeight: 500 }}>{s.label}</span>
                      </div>
                      <span className={`text-[22px] ${s.color}`} style={{ fontWeight: 800 }}>{s.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Comparison panel */}
              {compareSuggestions.length >= 2 && (
                <ComparisonPanel suggestions={compareSuggestions} onClose={() => setCompareIds([])} />
              )}

              {/* Individual tab */}
              {activeTab === 'individual' && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <h3 className={`text-[14px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>
                        Kết quả: {mode === 'existing' ? selectedProject?.name : projectName}
                      </h3>
                      <span className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{selectedDomain} • {selectedPhase} • {selectedSkills.join(', ')}</span>
                    </div>
                    <span className="text-[11px] text-gray-400">{suggestions.length} BA được đánh giá</span>
                  </div>

                  {/* Top 3 highlight */}
                  {suggestions.length >= 3 && (
                    <div className={`rounded-xl p-4 border mb-4 ${isDark ? 'bg-blue-900/10 border-blue-800' : 'bg-gradient-to-r from-blue-50 via-sky-50 to-cyan-50 border-blue-100'}`}>
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-4 h-4" style={{ color: '#006dc0' }} />
                        <span className="text-[13px]" style={{ fontWeight: 700, color: '#005a9e' }}>Top 3 Engine Recommendations</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {suggestions.slice(0, 3).map((s, idx) => (
                          <div key={s.ba.id} className={`rounded-xl p-3 border ${isDark ? 'bg-gray-800' : 'bg-white'} ${idx === 0 ? 'border-amber-200 ring-1 ring-amber-100' : isDark ? 'border-gray-700' : 'border-blue-100'}`}>
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] shadow ${
                                idx === 0 ? 'bg-amber-500' : idx === 1 ? 'bg-gray-400' : 'bg-amber-700'
                              }`} style={{ fontWeight: 800 }}>{idx + 1}</span>
                              <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] shadow-sm"
                                style={{ background: s.ba.avatar, fontWeight: 700 }}>{s.ba.name.split(' ').pop()?.[0]}</div>
                              <div className="min-w-0 flex-1">
                                <p className={`text-[11px] truncate ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>{s.ba.name.split(' ').slice(-2).join(' ')}</p>
                                <p className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{s.ba.seniority} • {s.ba.netCapacity}h free</p>
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <FitBadge level={s.fitLevel} />
                              <ScoreBadge score={s.totalScore} size="sm" />
                            </div>
                            <div className="mt-2 grid grid-cols-5 gap-1">
                              {s.dimensions.map(d => {
                                const c = d.score >= 70 ? 'bg-emerald-400' : d.score >= 40 ? 'bg-blue-400' : 'bg-amber-400';
                                return <div key={d.key} title={`${d.name}: ${d.score.toFixed(0)}`}>
                                  <div className={`h-1 rounded-full ${isDark ? 'bg-gray-700' : 'bg-gray-100'}`}><div className={`h-full rounded-full ${c}`} style={{ width: `${d.score}%` }} /></div>
                                </div>;
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* All results */}
                  <div className="space-y-3">
                    {suggestions.map((s, i) => (
                      <EnhancedMatchCard
                        key={s.ba.id}
                        suggestion={s} rank={i + 1}
                        isComparing={compareIds.includes(s.ba.id)}
                        onToggleCompare={toggleCompare}
                        onAssign={handleAssign}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Team tab */}
              {activeTab === 'team' && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-5 h-5" style={{ color: '#006dc0' }} />
                    <h3 className="text-[15px]" style={{ fontWeight: 700 }}>Gợi ý Team Composition</h3>
                    <span className="text-[11px] text-gray-400">
                      Tối ưu cho phase {selectedPhase} — {mode === 'existing' ? selectedProject?.name : projectName}
                    </span>
                  </div>
                  {teamSuggestions.length === 0 ? (
                    <div className={`rounded-xl border p-8 text-center ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
                      <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                      <p className="text-[13px] text-gray-500">Không đủ BA phù hợp để tạo team</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {teamSuggestions.map((t, i) => (
                        <TeamCard key={i} team={t} index={i} onAssignTeam={handleAssignTeam} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
