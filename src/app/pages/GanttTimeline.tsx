import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import {
  GripVertical, User, CheckCircle2, X, Sparkles,
  Calendar, Clock, Users, Briefcase, Undo2, Redo2,
  GripHorizontal, MoveHorizontal, AlertTriangle,
  Zap, Eye, EyeOff, Filter,
  ChevronDown, Map, Layers,
  TrendingUp, Shield, ArrowRightLeft, Lightbulb,
  BarChart3, Search, Maximize2, Minimize2,
  Flag, GitBranch, Activity
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import type { BAProfile, Project, ProjectPhase } from '../data/mock-data';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

// ─── Constants ───────────────────────────────────────────────
const ITEM_TYPE = 'BA_CARD';
const PHASE_COLORS: Record<string, { bg: string; bgLight: string; border: string; text: string; gradient: string }> = {
  Analysis:    { bg: '#3b82f6', bgLight: '#dbeafe', border: '#93c5fd', text: '#1e40af', gradient: 'linear-gradient(135deg, #3b82f6, #6366f1)' },
  Development: { bg: '#10b981', bgLight: '#d1fae5', border: '#6ee7b7', text: '#065f46', gradient: 'linear-gradient(135deg, #10b981, #34d399)' },
  UAT:         { bg: '#f59e0b', bgLight: '#fef3c7', border: '#fcd34d', text: '#92400e', gradient: 'linear-gradient(135deg, #f59e0b, #fbbf24)' },
  Handover:    { bg: '#8b5cf6', bgLight: '#ede9fe', border: '#c4b5fd', text: '#5b21b6', gradient: 'linear-gradient(135deg, #8b5cf6, #a78bfa)' },
};
const SENIORITY_COLORS: Record<string, string> = {
  Junior: '#f97316', Mid: '#3b82f6', Senior: '#8b5cf6', Lead: '#06b6d4',
};
const MIN_PHASE_DAYS = 5;
const ROW_HEIGHT = 72;
const COMPACT_ROW_HEIGHT = 48;

// ─── Utility Functions ───────────────────────────────────────
function daysBetween(a: Date, b: Date) {
  return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}
function addDays(d: Date, n: number) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
function toISODate(d: Date) {
  return d.toISOString().split('T')[0];
}
function formatShortDate(d: Date) {
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}
function formatFullDate(d: Date) {
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function startOfWeek(d: Date) {
  const r = new Date(d); const day = r.getDay();
  r.setDate(r.getDate() - day + (day === 0 ? -6 : 1)); return r;
}
function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

// ─── Smart Analysis Functions ────────────────────────────────
interface ConflictInfo {
  baId: string;
  baName: string;
  severity: 'critical' | 'warning' | 'info';
  type: 'overload' | 'double-book' | 'idle';
  message: string;
  projectNames: string[];
  totalWorkload: number;
}

function detectConflicts(projects: Project[], bas: BAProfile[]): ConflictInfo[] {
  const conflicts: ConflictInfo[] = [];
  const today = new Date(2026, 1, 25);

  // Check each BA for overlapping active phases
  bas.forEach(ba => {
    const assignedProjects = projects.filter(p => p.assignedBAs.includes(ba.id));
    if (assignedProjects.length === 0 && !ba.onLeave) {
      conflicts.push({
        baId: ba.id,
        baName: ba.name.split(' ').slice(-2).join(' '),
        severity: 'info',
        type: 'idle',
        message: `Không được phân bổ dự án nào`,
        projectNames: [],
        totalWorkload: 0,
      });
      return;
    }

    // Find active/upcoming phases that overlap with today
    const activePhases: { project: Project; phase: ProjectPhase }[] = [];
    assignedProjects.forEach(proj => {
      proj.phases.forEach(phase => {
        const ps = new Date(phase.startDate);
        const pe = new Date(phase.endDate);
        if (ps <= addDays(today, 30) && pe >= addDays(today, -7) && phase.status !== 'Completed') {
          activePhases.push({ project: proj, phase });
        }
      });
    });

    if (activePhases.length > 1) {
      const totalWorkload = activePhases.reduce((sum, ap) => sum + ap.phase.workloadPercent, 0);
      if (totalWorkload > 120) {
        conflicts.push({
          baId: ba.id,
          baName: ba.name.split(' ').slice(-2).join(' '),
          severity: 'critical',
          type: 'overload',
          message: `Quá tải: ${activePhases.length} phase cùng lúc (${totalWorkload}%)`,
          projectNames: [...new Set(activePhases.map(ap => ap.project.name))],
          totalWorkload,
        });
      } else if (totalWorkload > 90) {
        conflicts.push({
          baId: ba.id,
          baName: ba.name.split(' ').slice(-2).join(' '),
          severity: 'warning',
          type: 'double-book',
          message: `Cận tải: ${activePhases.length} phase (${totalWorkload}%)`,
          projectNames: [...new Set(activePhases.map(ap => ap.project.name))],
          totalWorkload,
        });
      }
    }
  });

  return conflicts.sort((a, b) => {
    const sev = { critical: 0, warning: 1, info: 2 };
    return sev[a.severity] - sev[b.severity];
  });
}

interface BASuggestion {
  ba: BAProfile;
  score: number;
  reasons: string[];
}

function suggestBAsForPhase(phase: ProjectPhase, project: Project, allBAs: BAProfile[], projects: Project[]): BASuggestion[] {
  return allBAs
    .filter(ba => !ba.onLeave && !project.assignedBAs.includes(ba.id))
    .map(ba => {
      let score = 0;
      const reasons: string[] = [];

      // Domain match
      if (ba.domains.includes(project.domain)) {
        score += 30;
        reasons.push(`Domain match: ${project.domain}`);
      }

      // Skill match
      const matchedSkills = ba.skills.filter(s => project.requiredSkills.includes(s.name));
      if (matchedSkills.length > 0) {
        score += matchedSkills.length * 15;
        reasons.push(`${matchedSkills.length} skill phù hợp`);
      }

      // Capacity
      if (ba.utilizationRate < 50) {
        score += 25;
        reasons.push(`Rảnh: ${ba.netCapacity}h/tuần`);
      } else if (ba.utilizationRate < 75) {
        score += 15;
        reasons.push(`Còn capacity: ${ba.netCapacity}h`);
      }

      // Seniority bonus for Analysis phase
      if (phase.name === 'Analysis' && (ba.seniority === 'Senior' || ba.seniority === 'Lead')) {
        score += 10;
        reasons.push('Senior/Lead cho Analysis');
      }

      // Penalize overloaded
      if (ba.utilizationRate > 85) {
        score -= 20;
        reasons.push('⚠️ Đang cận tải');
      }

      return { ba, score, reasons };
    })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

// Phase progress estimation
function estimatePhaseProgress(phase: ProjectPhase): number {
  if (phase.status === 'Completed') return 100;
  if (phase.status === 'Upcoming') return 0;
  const today = new Date(2026, 1, 25);
  const start = new Date(phase.startDate);
  const end = new Date(phase.endDate);
  const total = daysBetween(start, end);
  const elapsed = daysBetween(start, today);
  return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
}

// Critical path detection (longest sequential chain per project)
function detectCriticalPath(projects: Project[]): Set<string> {
  const critical = new Set<string>();
  projects.forEach(proj => {
    if (proj.status === 'Completed') return;
    // Find the longest remaining phase chain
    const activeAndUpcoming = proj.phases.filter(p => p.status !== 'Completed');
    if (activeAndUpcoming.length >= 3) {
      activeAndUpcoming.forEach(p => critical.add(`${proj.id}-${p.name}`));
    }
  });
  return critical;
}

// Milestones per project
interface Milestone {
  projectId: string;
  date: Date;
  label: string;
  type: 'phase-end' | 'go-live' | 'deadline';
}

function computeMilestones(projects: Project[]): Milestone[] {
  const ms: Milestone[] = [];
  projects.forEach(proj => {
    // Go-live = end of last phase
    const lastPhase = proj.phases[proj.phases.length - 1];
    if (lastPhase) {
      ms.push({
        projectId: proj.id,
        date: new Date(lastPhase.endDate),
        label: `Go-live ${proj.name.split(' ')[0]}`,
        type: 'go-live',
      });
    }
    // UAT start as deadline
    const uatPhase = proj.phases.find(p => p.name === 'UAT' && p.status === 'Upcoming');
    if (uatPhase) {
      ms.push({
        projectId: proj.id,
        date: new Date(uatPhase.startDate),
        label: `UAT Start`,
        type: 'deadline',
      });
    }
  });
  return ms;
}

// Resource heatmap data
interface HeatmapCell {
  period: string;
  startDate: Date;
  endDate: Date;
  utilization: number; // 0-100+
  baCount: number;
  color: string;
}

function computeHeatmap(projects: Project[], bas: BAProfile[], columns: { startDate: Date; endDate: Date; label: string }[]): HeatmapCell[] {
  return columns.map(col => {
    let totalWorkload = 0;
    let baCount = 0;

    bas.filter(b => !b.onLeave).forEach(ba => {
      const assignedProjects = projects.filter(p => p.assignedBAs.includes(ba.id));
      let baWorkload = 0;
      assignedProjects.forEach(proj => {
        proj.phases.forEach(phase => {
          const ps = new Date(phase.startDate);
          const pe = new Date(phase.endDate);
          if (ps <= col.endDate && pe >= col.startDate) {
            baWorkload += phase.workloadPercent;
          }
        });
      });
      if (baWorkload > 0) {
        totalWorkload += baWorkload;
        baCount++;
      }
    });

    const avgUtil = baCount > 0 ? totalWorkload / baCount : 0;
    let color: string;
    if (avgUtil > 90) color = '#ef4444';
    else if (avgUtil > 75) color = '#f59e0b';
    else if (avgUtil > 50) color = '#22c55e';
    else if (avgUtil > 20) color = '#3b82f6';
    else color = '#e5e7eb';

    return {
      period: col.label,
      startDate: col.startDate,
      endDate: col.endDate,
      utilization: Math.round(avgUtil),
      baCount,
      color,
    };
  });
}

// ─── History / Undo-Redo Hook ────────────────────────────────
interface HistoryEntry {
  projects: Project[];
  description: string;
  timestamp: Date;
}

function useUndoRedo(initial: Project[]) {
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [present, setPresent] = useState<Project[]>(deepClone(initial));
  const [future, setFuture] = useState<HistoryEntry[]>([]);

  const pushState = useCallback((newProjects: Project[], description: string) => {
    setPast(prev => [...prev, { projects: deepClone(present), description, timestamp: new Date() }]);
    setPresent(newProjects);
    setFuture([]);
  }, [present]);

  const undo = useCallback(() => {
    if (past.length === 0) return null;
    const prev = past[past.length - 1];
    setPast(p => p.slice(0, -1));
    setFuture(f => [{ projects: deepClone(present), description: prev.description, timestamp: new Date() }, ...f]);
    setPresent(prev.projects);
    return prev.description;
  }, [past, present]);

  const redo = useCallback(() => {
    if (future.length === 0) return null;
    const next = future[0];
    setFuture(f => f.slice(1));
    setPast(p => [...p, { projects: deepClone(present), description: next.description, timestamp: new Date() }]);
    setPresent(next.projects);
    return next.description;
  }, [future, present]);

  return {
    projectData: present,
    setProjectData: setPresent,
    pushState,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoCount: past.length,
    redoCount: future.length,
    history: past,
  };
}

// ─── Log Entry ───────────────────────────────────────────────
interface LogEntry {
  id: string;
  type: 'assign' | 'remove' | 'resize' | 'undo' | 'redo';
  description: string;
  detail?: string;
  timestamp: Date;
}

// ─── Draggable BA Card ───────────────────────────────────────
function DraggableBACard({ ba, isRecommended }: { ba: BAProfile; isRecommended?: boolean }) {
  const { isDark } = useTheme();
  const [{ isDragging }, dragRef] = useDrag(() => ({
    type: ITEM_TYPE,
    item: { baId: ba.id, baName: ba.name },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  }), [ba.id]);

  const utilColor = ba.utilizationRate > 90 ? 'text-red-500' :
    ba.utilizationRate > 70 ? 'text-emerald-600' :
    ba.utilizationRate < 40 ? 'text-amber-500' : 'text-blue-600';

  return (
    <div
      ref={dragRef as unknown as React.Ref<HTMLDivElement>}
      className={`group relative flex items-center gap-2.5 p-2.5 rounded-xl border cursor-grab active:cursor-grabbing transition-all duration-200 ${
        isDragging
          ? 'opacity-40 scale-95 border-blue-300 bg-blue-50 shadow-lg shadow-blue-200/50'
          : isRecommended
            ? 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-100/50 hover:-translate-y-0.5 ring-1 ring-emerald-200/50'
            : isDark ? 'border-gray-700 bg-gray-800 hover:border-blue-700 hover:shadow-md hover:-translate-y-0.5' : 'border-gray-100 bg-white hover:border-blue-200 hover:shadow-md hover:shadow-blue-100/50 hover:-translate-y-0.5'
      }`}
    >
      {isRecommended && (
        <div className="absolute -top-1.5 -right-1.5 z-10">
          <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
            <Sparkles className="w-2.5 h-2.5 text-white" />
          </div>
        </div>
      )}
      <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-60 transition-opacity">
        <GripVertical className="w-3 h-3 text-gray-400" />
      </div>
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[11px] shrink-0 shadow-sm"
        style={{ background: ba.avatar, fontWeight: 700 }}
      >
        {ba.name.split(' ').pop()?.[0]}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={`text-[11.5px] truncate ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 600 }}>{ba.name.split(' ').slice(-2).join(' ')}</span>
          {ba.onLeave && <span className="text-[8px] px-1 py-0.5 rounded bg-amber-100 text-amber-700" style={{ fontWeight: 600 }}>OFF</span>}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[9px] px-1.5 py-[1px] rounded-full"
            style={{ background: SENIORITY_COLORS[ba.seniority] + '20', color: SENIORITY_COLORS[ba.seniority], fontWeight: 600 }}
          >{ba.seniority}</span>
          <span className="text-[9px] text-gray-400">{ba.netCapacity}h free</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className={`text-[14px] ${utilColor}`} style={{ fontWeight: 700 }}>{ba.utilizationRate}%</span>
      </div>
    </div>
  );
}

// ─── Resize Handle ───────────────────────────────────────────
function ResizeHandle({ side, onResizeStart, disabled }: {
  side: 'left' | 'right';
  onResizeStart: (side: 'left' | 'right', e: React.MouseEvent) => void;
  disabled: boolean;
}) {
  if (disabled) return null;
  return (
    <div
      className={`absolute top-0 bottom-0 w-[10px] z-30 group/handle ${
        side === 'left' ? '-left-[3px]' : '-right-[3px]'
      } cursor-col-resize`}
      onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); onResizeStart(side, e); }}
    >
      <div className={`absolute top-1/2 -translate-y-1/2 ${side === 'left' ? 'left-[2px]' : 'right-[2px]'} opacity-0 group-hover/handle:opacity-100 transition-all duration-150`}>
        <div className="bg-white/95 rounded-md shadow-lg px-[3px] py-[6px] border border-gray-200">
          <GripHorizontal className="w-[8px] h-[8px] text-gray-500" />
        </div>
      </div>
      <div className={`absolute top-0 bottom-0 w-[3px] ${side === 'left' ? 'left-[3px]' : 'right-[3px]'} bg-blue-500/0 group-hover/handle:bg-blue-500/60 rounded-full transition-colors`} />
    </div>
  );
}

// ─── Resize Indicator ────────────────────────────────────────
function ResizeIndicator({ date, side, visible }: { date: string; side: 'left' | 'right'; visible: boolean }) {
  if (!visible) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      className={`absolute ${side === 'left' ? '-left-2' : '-right-2'} -top-8 z-50 pointer-events-none`}
    >
      <div className="text-white text-[9px] px-2 py-1 rounded-md shadow-lg whitespace-nowrap" style={{ fontWeight: 700, background: '#006dc0' }}>
        {date}
      </div>
      <div className={`absolute ${side === 'left' ? 'left-3' : 'right-3'} -bottom-1 w-2 h-2 rotate-45`} style={{ background: '#006dc0' }} />
    </motion.div>
  );
}

// ─── Phase Drop Zone ─────────────────────────────────────────
interface PhaseDropZoneProps {
  project: Project;
  phase: ProjectPhase;
  phaseIndex: number;
  assignedBAs: BAProfile[];
  onDrop: (baId: string, projectId: string, phaseName: string) => void;
  onRemoveBA: (baId: string, projectId: string) => void;
  onResizePhase: (projectId: string, phaseIndex: number, side: 'left' | 'right', daysDelta: number) => void;
  left: number;
  width: number;
  timelineTotalDays: number;
  timelineContainerRef: React.RefObject<HTMLDivElement | null>;
  isCritical: boolean;
  showProgress: boolean;
  showBaseline: boolean;
  baselineLeft?: number;
  baselineWidth?: number;
  compact: boolean;
  onPhaseClick?: (projectId: string, phaseIndex: number) => void;
}

function PhaseDropZone({
  project, phase, phaseIndex, assignedBAs, onDrop, onRemoveBA,
  onResizePhase, left, width, timelineTotalDays, timelineContainerRef,
  isCritical, showProgress, showBaseline, baselineLeft, baselineWidth, compact,
  onPhaseClick,
}: PhaseDropZoneProps) {
  const { isDark } = useTheme();
  const [{ isOver, canDrop }, dropRef] = useDrop(() => ({
    accept: ITEM_TYPE,
    drop: (item: { baId: string }) => { onDrop(item.baId, project.id, phase.name); },
    canDrop: () => phase.status !== 'Completed',
    collect: (monitor) => ({ isOver: monitor.isOver(), canDrop: monitor.canDrop() }),
  }), [project.id, phase.name, onDrop]);

  const colors = PHASE_COLORS[phase.name] || PHASE_COLORS.Analysis;
  const [showTooltip, setShowTooltip] = useState(false);
  const phaseBarRef = useRef<HTMLDivElement>(null);
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);
  const [resizing, setResizing] = useState<{ side: 'left' | 'right'; startX: number; dateLabel: string } | null>(null);
  const opacity = phase.status === 'Completed' ? 0.55 : phase.status === 'Active' ? 1 : 0.75;
  const progress = estimatePhaseProgress(phase);

  const handleResizeStart = useCallback((side: 'left' | 'right', e: React.MouseEvent) => {
    const dateLabel = side === 'left' ? formatFullDate(new Date(phase.startDate)) : formatFullDate(new Date(phase.endDate));
    setResizing({ side, startX: e.clientX, dateLabel });
    setShowTooltip(false);

    const handleMouseMove = (ev: MouseEvent) => {
      if (!timelineContainerRef.current) return;
      const containerWidth = timelineContainerRef.current.scrollWidth;
      const pxPerDay = containerWidth / timelineTotalDays;
      const dx = ev.clientX - e.clientX;
      const daysDelta = Math.round(dx / pxPerDay);
      let previewDate: Date;
      if (side === 'left') {
        previewDate = addDays(new Date(phase.startDate), daysDelta);
      } else {
        previewDate = addDays(new Date(phase.endDate), daysDelta);
      }
      setResizing({ side, startX: e.clientX, dateLabel: formatFullDate(previewDate) });
    };

    const handleMouseUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (!timelineContainerRef.current) { setResizing(null); return; }
      const containerWidth = timelineContainerRef.current.scrollWidth;
      const pxPerDay = containerWidth / timelineTotalDays;
      const dx = ev.clientX - e.clientX;
      const daysDelta = Math.round(dx / pxPerDay);
      setResizing(null);
      if (daysDelta !== 0) {
        onResizePhase(project.id, phaseIndex, side, daysDelta);
      }
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [phase, project.id, phaseIndex, onResizePhase, timelineTotalDays, timelineContainerRef]);

  const isResizing = resizing !== null;
  const rowH = compact ? COMPACT_ROW_HEIGHT : ROW_HEIGHT;

  return (
    <div className="contents">
      {/* Baseline ghost bar */}
      {showBaseline && baselineLeft !== undefined && baselineWidth !== undefined && (
        <div
          className="absolute rounded-md border-2 border-dashed opacity-30 pointer-events-none"
          style={{
            left: `${baselineLeft}%`,
            width: `${Math.max(baselineWidth, 1)}%`,
            top: compact ? 2 : 4,
            bottom: compact ? 2 : 4,
            borderColor: colors.bg,
          }}
        />
      )}

      <div
        ref={(node) => {
          (dropRef as unknown as (node: HTMLDivElement | null) => void)(node);
          (phaseBarRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
        }}
        className={`absolute rounded-lg transition-all duration-200 ${
          isResizing ? 'z-30 ring-2 ring-blue-400 ring-offset-1 shadow-xl shadow-blue-200/50' :
          isCritical ? 'z-[15] ring-1 ring-orange-400/50' :
          isOver && canDrop ? 'ring-2 ring-blue-400 ring-offset-1 scale-[1.03] z-20 shadow-xl shadow-blue-200/60' :
          isOver && !canDrop ? 'ring-2 ring-red-400 ring-offset-1' : ''
        }`}
        style={{ left: `${left}%`, width: `${Math.max(width, 2)}%`, opacity, top: compact ? 2 : 4, bottom: compact ? 2 : 4 }}
        onMouseEnter={() => {
          if (!isResizing) {
            setShowTooltip(true);
            if (phaseBarRef.current) {
              const rect = phaseBarRef.current.getBoundingClientRect();
              setTooltipPos({ top: rect.bottom + 8, left: rect.left + rect.width / 2 });
            }
          }
        }}
        onMouseLeave={() => setShowTooltip(false)}
        onClick={() => onPhaseClick?.(project.id, phaseIndex)}
      >
        {/* Phase bar background */}
        <div className="absolute inset-0 rounded-lg overflow-hidden">
          <div className="absolute inset-0" style={{ background: colors.gradient }} />
          {/* Progress overlay */}
          {showProgress && phase.status === 'Active' && (
            <div
              className="absolute top-0 bottom-0 left-0 bg-white/20 backdrop-blur-[0.3px]"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute right-0 top-0 bottom-0 w-[2px] bg-white/60" />
            </div>
          )}
          {/* Active shimmer */}
          {phase.status === 'Active' && !isResizing && (
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute inset-0 -translate-x-full animate-[shimmer_3s_infinite]"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent)' }}
              />
            </div>
          )}
          {/* Critical path glow */}
          {isCritical && (
            <div className="absolute inset-0 rounded-lg" style={{ boxShadow: 'inset 0 0 0 1.5px rgba(251, 146, 60, 0.5)' }} />
          )}
        </div>

        {/* Resize handles */}
        <ResizeHandle side="left" onResizeStart={handleResizeStart} disabled={phase.status === 'Completed'} />
        <ResizeHandle side="right" onResizeStart={handleResizeStart} disabled={phase.status === 'Completed'} />

        {/* Resize date indicator */}
        <AnimatePresence>
          {resizing && <ResizeIndicator date={resizing.dateLabel} side={resizing.side} visible />}
        </AnimatePresence>

        {/* Resizing overlay */}
        {isResizing && (
          <div className="absolute inset-0 rounded-lg bg-white/10 backdrop-blur-[0.5px] z-10">
            <div className="flex items-center justify-center h-full gap-1">
              <MoveHorizontal className="w-3.5 h-3.5 text-white drop-shadow" />
              <span className="text-white text-[9px] drop-shadow" style={{ fontWeight: 700 }}>Đang resize...</span>
            </div>
          </div>
        )}

        {/* Drop overlays */}
        {isOver && canDrop && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 bg-white/30 backdrop-blur-[1px] rounded-lg flex items-center justify-center z-10"
          >
            <div className="bg-white/90 rounded-lg px-2 py-1 shadow-lg">
              <span className="text-[10px] text-blue-700" style={{ fontWeight: 700 }}>+ Thả BA vào đây</span>
            </div>
          </motion.div>
        )}
        {isOver && !canDrop && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 bg-red-500/20 rounded-lg flex items-center justify-center z-10"
          >
            <div className="bg-white/90 rounded-lg px-2 py-1 shadow-lg">
              <span className="text-[10px] text-red-600" style={{ fontWeight: 700 }}>Phase đã hoàn thành</span>
            </div>
          </motion.div>
        )}

        {/* Phase content */}
        <div className="relative z-[5] flex items-center h-full px-2 gap-1.5">
          {/* Critical path icon */}
          {isCritical && width > 4 && (
            <Zap className="w-3 h-3 text-orange-200 shrink-0" />
          )}
          {width > 6 && (
            <span className="text-white text-[10px] whitespace-nowrap shrink-0 drop-shadow-sm" style={{ fontWeight: 700 }}>
              {phase.name}
            </span>
          )}
          {width > 10 && !compact && (
            <span className="text-white/80 text-[9px] whitespace-nowrap shrink-0">{phase.workloadPercent}%</span>
          )}
          {/* Progress badge */}
          {showProgress && phase.status === 'Active' && width > 12 && (
            <span className="text-[8px] bg-white/25 text-white rounded px-1 py-[0.5px] shrink-0" style={{ fontWeight: 700 }}>
              {progress}%
            </span>
          )}
          {!compact && (
            <div className="flex -space-x-1 ml-auto shrink-0">
              {assignedBAs.slice(0, 4).map((ba) => (
                <div key={ba.id} className="relative group/avatar">
                  <div
                    className="w-5 h-5 rounded-full border-[1.5px] border-white/80 flex items-center justify-center text-white text-[8px] shadow-sm cursor-pointer hover:scale-125 hover:z-10 transition-transform"
                    style={{ background: ba.avatar, fontWeight: 700 }} title={ba.name}
                  >{ba.name.split(' ').pop()?.[0]}</div>
                  {phase.status !== 'Completed' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onRemoveBA(ba.id, project.id); }}
                      className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full items-center justify-center text-white opacity-0 group-hover/avatar:opacity-100 transition-opacity hidden group-hover/avatar:flex z-20"
                    ><X className="w-2 h-2" /></button>
                  )}
                </div>
              ))}
              {assignedBAs.length > 4 && (
                <div className="w-5 h-5 rounded-full bg-black/30 border-[1.5px] border-white/80 flex items-center justify-center text-white text-[8px]" style={{ fontWeight: 700 }}>
                  +{assignedBAs.length - 4}
                </div>
              )}
            </div>
          )}
        </div>

      </div>

      {/* Tooltip via Portal - renders outside overflow containers */}
      {showTooltip && !isResizing && tooltipPos && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="pointer-events-none"
            style={{
              position: 'fixed',
              zIndex: 9999,
              top: tooltipPos.top,
              left: tooltipPos.left,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="bg-[#1e293b] text-white rounded-xl p-3 shadow-2xl min-w-[260px]">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: colors.bg }} />
                <span className="text-[12px]" style={{ fontWeight: 700 }}>{phase.name}</span>
                {isCritical && (
                  <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 flex items-center gap-0.5" style={{ fontWeight: 600 }}>
                    <Zap className="w-2.5 h-2.5" />Critical Path
                  </span>
                )}
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full ml-auto ${
                  phase.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-300' :
                  phase.status === 'Active' ? 'bg-blue-500/20 text-blue-300' : 'bg-gray-500/20 text-gray-300'
                }`} style={{ fontWeight: 600 }}>
                  {phase.status === 'Completed' ? 'Hoàn thành' : phase.status === 'Active' ? 'Đang chạy' : 'Sắp tới'}
                </span>
              </div>
              <div className="space-y-1.5 text-[10.5px] text-gray-300">
                <div className="flex justify-between">
                  <span>Dự án:</span><span className="text-white" style={{ fontWeight: 600 }}>{project.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Workload:</span><span className="text-white" style={{ fontWeight: 600 }}>{phase.workloadPercent}%</span>
                </div>
                {phase.status === 'Active' && (
                  <div className="flex justify-between items-center">
                    <span>Tiến độ:</span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-16 h-1.5 bg-white/20 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="text-emerald-300" style={{ fontWeight: 700 }}>{progress}%</span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Thời gian:</span>
                  <span className="text-white" style={{ fontWeight: 500 }}>{formatShortDate(new Date(phase.startDate))} → {formatShortDate(new Date(phase.endDate))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Số ngày:</span><span className="text-white" style={{ fontWeight: 600 }}>{daysBetween(new Date(phase.startDate), new Date(phase.endDate))} ngày</span>
                </div>
                <div className="flex justify-between">
                  <span>BA phân bổ:</span><span className="text-white" style={{ fontWeight: 600 }}>{assignedBAs.length} người</span>
                </div>
              </div>
              {phase.status !== 'Completed' && (
                <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
                  <div className="text-[10px] text-blue-300 flex items-center gap-1" style={{ fontWeight: 500 }}>
                    <Sparkles className="w-3 h-3" /> Kéo thả BA vào đây để phân bổ
                  </div>
                  <div className="text-[10px] text-cyan-300 flex items-center gap-1" style={{ fontWeight: 500 }}>
                    <MoveHorizontal className="w-3 h-3" /> Kéo cạnh trái/phải để đổi timeline
                  </div>
                </div>
              )}
              <div className="absolute left-1/2 -translate-x-1/2 -top-1.5 w-3 h-3 bg-[#1e293b] rotate-45" />
            </div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

// ─── Dependency Arrow SVG ────────────────────────────────────
function DependencyArrows({ projects, timelineBounds, rowHeight }: {
  projects: Project[];
  timelineBounds: { start: Date; totalDays: number };
  rowHeight: number;
}) {
  const arrows = useMemo(() => {
    const result: { x1: number; y1: number; x2: number; y2: number; projectIdx: number }[] = [];
    projects.forEach((proj, projIdx) => {
      for (let i = 0; i < proj.phases.length - 1; i++) {
        const curr = proj.phases[i];
        const next = proj.phases[i + 1];
        const currEnd = new Date(curr.endDate);
        const nextStart = new Date(next.startDate);
        const x1 = (daysBetween(timelineBounds.start, currEnd) / timelineBounds.totalDays) * 100;
        const x2 = (daysBetween(timelineBounds.start, nextStart) / timelineBounds.totalDays) * 100;
        const y = projIdx * rowHeight + rowHeight / 2;
        if (x2 - x1 > 0.2) {
          result.push({ x1, y1: y, x2, y2: y, projectIdx: projIdx });
        }
      }
    });
    return result;
  }, [projects, timelineBounds, rowHeight]);

  if (arrows.length === 0) return null;

  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" preserveAspectRatio="none">
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="5" refY="2" orient="auto">
          <polygon points="0 0, 6 2, 0 4" fill="#94a3b8" />
        </marker>
      </defs>
      {arrows.map((a, i) => (
        <line
          key={i}
          x1={`${a.x1}%`} y1={a.y1}
          x2={`${a.x2}%`} y2={a.y2}
          stroke="#94a3b8"
          strokeWidth="1"
          strokeDasharray="4 3"
          markerEnd="url(#arrowhead)"
          opacity={0.5}
        />
      ))}
    </svg>
  );
}

// ─── Today Marker ────────────────────────────────────────────
function TodayMarker({ leftPercent }: { leftPercent: number }) {
  if (leftPercent < 0 || leftPercent > 100) return null;
  return (
    <div className="absolute top-0 bottom-0 z-30 pointer-events-none" style={{ left: `${leftPercent}%` }}>
      <div className="relative h-full">
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[8px] px-1.5 py-0.5 rounded-b-md whitespace-nowrap shadow-lg" style={{ fontWeight: 700 }}>
          HÔM NAY
        </div>
        <div className="absolute top-5 bottom-0 left-1/2 -translate-x-1/2 w-[2px]"
          style={{ backgroundImage: 'repeating-linear-gradient(to bottom, #ef4444 0, #ef4444 4px, transparent 4px, transparent 8px)' }}
        />
      </div>
    </div>
  );
}

// ─── Milestone Flags ─────────────────────────────────────────
function MilestoneFlags({ milestones, timelineBounds, projects }: {
  milestones: Milestone[];
  timelineBounds: { start: Date; totalDays: number };
  projects: Project[];
}) {
  return (
    <>
      {milestones.map((ms, i) => {
        const projIdx = projects.findIndex(p => p.id === ms.projectId);
        if (projIdx < 0) return null;
        const leftPct = (daysBetween(timelineBounds.start, ms.date) / timelineBounds.totalDays) * 100;
        if (leftPct < 0 || leftPct > 100) return null;
        const color = ms.type === 'go-live' ? '#10b981' : '#f59e0b';
        return (
          <div key={i} className="absolute z-20 pointer-events-none" style={{ left: `${leftPct}%`, top: 0, bottom: 0 }}>
            <div className="relative h-full">
              <div className="absolute -top-0.5 left-1/2 -translate-x-1/2">
                <Flag className="w-3 h-3" style={{ color }} />
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ─── Smart Insight Panel ─────────────────────────────────────
function SmartInsightPanel({ conflicts, isOpen, onToggle }: {
  conflicts: ConflictInfo[];
  isOpen: boolean;
  onToggle: () => void;
}) {
  const { isDark } = useTheme();
  const criticalCount = conflicts.filter(c => c.severity === 'critical').length;
  const warningCount = conflicts.filter(c => c.severity === 'warning').length;
  const idleCount = conflicts.filter(c => c.severity === 'info').length;

  return (
    <div className={`rounded-2xl border shadow-sm overflow-hidden ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-2.5 transition-colors ${isDark ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50/50'}`}
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-br from-amber-400 to-orange-500">
            <Lightbulb className="w-3.5 h-3.5 text-white" />
          </div>
          <span className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>Smart Insights</span>
          {criticalCount > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 animate-pulse" style={{ fontWeight: 700 }}>
              {criticalCount} critical
            </span>
          )}
          {warningCount > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700" style={{ fontWeight: 600 }}>
              {warningCount} warning
            </span>
          )}
          {idleCount > 0 && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-600" style={{ fontWeight: 600 }}>
              {idleCount} idle
            </span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3 space-y-2 max-h-[200px] overflow-y-auto">
              {conflicts.length === 0 ? (
                <div className="text-center py-4 text-gray-400">
                  <Shield className="w-6 h-6 mx-auto mb-1.5 text-emerald-400" />
                  <p className="text-[11px]" style={{ fontWeight: 600 }}>Tất cả OK! Không có conflict</p>
                </div>
              ) : (
                conflicts.map((c, i) => (
                  <div key={i} className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-[11px] ${
                    c.severity === 'critical' ? 'bg-red-50 border-red-100' :
                    c.severity === 'warning' ? 'bg-amber-50 border-amber-100' :
                    'bg-blue-50 border-blue-100'
                  }`}>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      c.severity === 'critical' ? 'bg-red-500' :
                      c.severity === 'warning' ? 'bg-amber-500' :
                      'bg-blue-500'
                    }`}>
                      {c.type === 'overload' ? <AlertTriangle className="w-3 h-3 text-white" /> :
                       c.type === 'double-book' ? <ArrowRightLeft className="w-3 h-3 text-white" /> :
                       <User className="w-3 h-3 text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span style={{ fontWeight: 700 }}>{c.baName}</span>
                        {c.totalWorkload > 0 && (
                          <span className={`text-[9px] px-1 py-0.5 rounded ${
                            c.totalWorkload > 120 ? 'bg-red-200 text-red-800' : 'bg-amber-200 text-amber-800'
                          }`} style={{ fontWeight: 700 }}>{c.totalWorkload}%</span>
                        )}
                      </div>
                      <p className="text-gray-600 mt-0.5">{c.message}</p>
                      {c.projectNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {c.projectNames.map((pn, pi) => (
                            <span key={`${pn}-${pi}`} className="text-[9px] px-1.5 py-[1px] rounded bg-white/80 text-gray-600 border border-gray-200" style={{ fontWeight: 500 }}>{pn}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── BA Suggestion Popover ───────────────────────────────────
function BASuggestionPopover({ suggestions, onClose }: {
  suggestions: BASuggestion[];
  onClose: () => void;
}) {
  const { isDark } = useTheme();
  if (suggestions.length === 0) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.95 }}
      className={`absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border shadow-2xl p-3 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-[11px]" style={{ fontWeight: 700 }}>Gợi ý BA phù hợp</span>
        </div>
        <button onClick={onClose} className="p-0.5 rounded hover:bg-gray-100">
          <X className="w-3 h-3 text-gray-400" />
        </button>
      </div>
      <div className="space-y-1.5">
        {suggestions.map(s => (
          <div key={s.ba.id} className={`flex items-center gap-2 p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-blue-900/20' : 'hover:bg-blue-50'}`}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] shrink-0"
              style={{ background: s.ba.avatar, fontWeight: 700 }}
            >{s.ba.name.split(' ').pop()?.[0]}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className={`text-[10px] ${isDark ? 'text-gray-200' : ''}`} style={{ fontWeight: 600 }}>{s.ba.name.split(' ').slice(-2).join(' ')}</span>
                <span className="text-[8px] px-1 py-[0.5px] rounded-full" style={{ background: SENIORITY_COLORS[s.ba.seniority] + '20', color: SENIORITY_COLORS[s.ba.seniority], fontWeight: 600 }}>{s.ba.seniority}</span>
              </div>
              <div className="flex flex-wrap gap-0.5 mt-0.5">
                {s.reasons.slice(0, 2).map((r, ri) => (
                  <span key={ri} className="text-[8px] text-gray-500">{r}{ri < 1 && s.reasons.length > 1 ? ' •' : ''}</span>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-500" />
                <span className="text-[11px] text-emerald-600" style={{ fontWeight: 700 }}>{s.score}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Minimap ─────────────────────────────────────────────────
function Minimap({ projects, timelineBounds, todayPercent, scrollPercent, viewportPercent, onScrollTo }: {
  projects: Project[];
  timelineBounds: { start: Date; totalDays: number };
  todayPercent: number;
  scrollPercent: number;
  viewportPercent: number;
  onScrollTo: (percent: number) => void;
}) {
  const { isDark } = useTheme();
  const minimapRef = useRef<HTMLDivElement>(null);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!minimapRef.current) return;
    const rect = minimapRef.current.getBoundingClientRect();
    const clickPercent = ((e.clientX - rect.left) / rect.width) * 100;
    onScrollTo(clickPercent);
  }, [onScrollTo]);

  return (
    <div
      ref={minimapRef}
      className={`relative h-10 rounded-lg border cursor-pointer overflow-hidden ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}
      onClick={handleClick}
    >
      {/* Mini project bars */}
      {projects.map((proj, idx) => (
        <div key={proj.id} className="absolute" style={{ top: `${(idx / projects.length) * 100}%`, height: `${100 / projects.length}%`, width: '100%' }}>
          {proj.phases.map((phase) => {
            const ps = new Date(phase.startDate);
            const pe = new Date(phase.endDate);
            const l = (daysBetween(timelineBounds.start, ps) / timelineBounds.totalDays) * 100;
            const w = (daysBetween(ps, pe) / timelineBounds.totalDays) * 100;
            const colors = PHASE_COLORS[phase.name] || PHASE_COLORS.Analysis;
            return (
              <div key={phase.name} className="absolute rounded-[2px]" style={{
                left: `${l}%`, width: `${Math.max(w, 0.5)}%`,
                top: '15%', bottom: '15%',
                background: colors.bg,
                opacity: phase.status === 'Completed' ? 0.3 : 0.7,
              }} />
            );
          })}
        </div>
      ))}
      {/* Today line */}
      {todayPercent >= 0 && todayPercent <= 100 && (
        <div className="absolute top-0 bottom-0 w-[1px] bg-red-500 z-10" style={{ left: `${todayPercent}%` }} />
      )}
      {/* Viewport window */}
      <div
        className="absolute top-0 bottom-0 bg-blue-500/10 border border-blue-400/40 rounded z-20"
        style={{
          left: `${Math.max(0, scrollPercent)}%`,
          width: `${Math.min(viewportPercent, 100 - scrollPercent)}%`,
        }}
      />
    </div>
  );
}

// ─── Resource Heatmap Row ────────────────────────────────────
function ResourceHeatmapRow({ heatmapData }: { heatmapData: HeatmapCell[] }) {
  return (
    <div className="flex h-6">
      {heatmapData.map((cell, i) => (
        <div
          key={i}
          className="flex-1 border-r border-gray-50 flex items-center justify-center group relative"
          style={{ backgroundColor: cell.color + '30' }}
        >
          <span className="text-[8px] text-gray-600" style={{ fontWeight: 600 }}>{cell.utilization}%</span>
          {/* Tooltip */}
          <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block z-50 pointer-events-none">
            <div className="bg-gray-800 text-white text-[9px] px-2 py-1 rounded shadow-lg whitespace-nowrap">
              <div style={{ fontWeight: 600 }}>{cell.period}</div>
              <div>Avg util: {cell.utilization}%</div>
              <div>{cell.baCount} BA active</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────
function GanttContent() {
  const { isDark } = useTheme();
  const appData = useAppData();
  const {
    projectData, pushState, undo, redo, canUndo, canRedo, undoCount, redoCount
  } = useUndoRedo(appData.projects);

  const [baData] = useState<BAProfile[]>(() => deepClone(appData.baProfiles));
  const [zoomLevel, setZoomLevel] = useState<'week' | 'month'>('month');
  const [baFilter, setBAFilter] = useState<'all' | 'available' | 'overloaded'>('all');
  const [searchBA, setSearchBA] = useState('');
  const [actionLog, setActionLog] = useState<LogEntry[]>([]);
  const [showLog, setShowLog] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timelineInnerRef = useRef<HTMLDivElement>(null);

  // Smart feature toggles
  const [showInsights, setShowInsights] = useState(false);
  const [showDependencies, setShowDependencies] = useState(true);
  const [showCriticalPath, setShowCriticalPath] = useState(true);
  const [showProgress, setShowProgress] = useState(true);
  const [showBaseline, setShowBaseline] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [compactMode, setCompactMode] = useState(false);
  const [showMilestones, setShowMilestones] = useState(true);

  // Filters
  const [filterDomain, setFilterDomain] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchProject, setSearchProject] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Suggestion
  const [suggestionTarget, setSuggestionTarget] = useState<{ projectId: string; phaseIndex: number } | null>(null);

  // Scroll tracking for minimap
  const [scrollPercent, setScrollPercent] = useState(0);
  const [viewportPercent, setViewportPercent] = useState(100);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setScrollPercent((scrollLeft / scrollWidth) * 100);
    setViewportPercent((clientWidth / scrollWidth) * 100);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', handleScroll);
      handleScroll();
      return () => el.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll]);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().includes('MAC');
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (mod && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        const desc = undo();
        if (desc) {
          addLog('undo', `Hoàn tác: ${desc}`);
          toast('Hoàn tác thành công', { description: desc, icon: '↩️' });
        }
      }
      if (mod && ((e.key === 'z' && e.shiftKey) || e.key === 'y')) {
        e.preventDefault();
        const desc = redo();
        if (desc) {
          addLog('redo', `Làm lại: ${desc}`);
          toast('Làm lại thành công', { description: desc, icon: '↪️' });
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  const addLog = useCallback((type: LogEntry['type'], description: string, detail?: string) => {
    setActionLog(prev => [{
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      type, description, detail, timestamp: new Date()
    }, ...prev.slice(0, 49)]);
  }, []);

  // ── Smart analysis ──
  const conflicts = useMemo(() => detectConflicts(projectData, baData), [projectData, baData]);
  const criticalPathSet = useMemo(() => showCriticalPath ? detectCriticalPath(projectData) : new Set<string>(), [projectData, showCriticalPath]);
  const milestones = useMemo(() => showMilestones ? computeMilestones(projectData) : [], [projectData, showMilestones]);

  // Store original project data for baseline
  const [baselineData] = useState<Project[]>(() => deepClone(appData.projects));

  // ── Project filtering ──
  const domains = useMemo(() => {
    const set = new Set(projectData.map(p => p.domain));
    return Array.from(set).sort();
  }, [projectData]);

  const statuses = useMemo(() => {
    const set = new Set(projectData.map(p => p.status));
    return Array.from(set).sort();
  }, [projectData]);

  const filteredProjects = useMemo(() => {
    let list = projectData;
    if (filterDomain !== 'all') list = list.filter(p => p.domain === filterDomain);
    if (filterStatus !== 'all') list = list.filter(p => p.status === filterStatus);
    if (searchProject) list = list.filter(p => p.name.toLowerCase().includes(searchProject.toLowerCase()));
    return list;
  }, [projectData, filterDomain, filterStatus, searchProject]);

  // ── Timeline bounds ──
  const timelineBounds = useMemo(() => {
    const allDates = projectData.flatMap(p =>
      p.phases.flatMap(ph => [new Date(ph.startDate), new Date(ph.endDate)])
    );
    const min = new Date(Math.min(...allDates.map(d => d.getTime())));
    const max = new Date(Math.max(...allDates.map(d => d.getTime())));
    const start = addDays(startOfWeek(min), -14);
    const end = addDays(max, 14);
    return { start, end, totalDays: daysBetween(start, end) };
  }, [projectData]);

  const columns = useMemo(() => {
    const cols: { label: string; subLabel: string; startDate: Date; endDate: Date; isToday: boolean }[] = [];
    const today = new Date(2026, 1, 25);
    if (zoomLevel === 'month') {
      let cur = new Date(timelineBounds.start.getFullYear(), timelineBounds.start.getMonth(), 1);
      while (cur < timelineBounds.end) {
        const end = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
        const ml = ['Th01','Th02','Th03','Th04','Th05','Th06','Th07','Th08','Th09','Th10','Th11','Th12'];
        cols.push({ label: ml[cur.getMonth()], subLabel: String(cur.getFullYear()), startDate: new Date(cur), endDate: end,
          isToday: today.getMonth() === cur.getMonth() && today.getFullYear() === cur.getFullYear() });
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      }
    } else {
      let cur = startOfWeek(timelineBounds.start);
      while (cur < timelineBounds.end) {
        const we = addDays(cur, 6);
        cols.push({ label: formatShortDate(cur), subLabel: `W${Math.ceil(daysBetween(new Date(cur.getFullYear(), 0, 1), cur) / 7)}`,
          startDate: new Date(cur), endDate: we, isToday: today >= cur && today <= we });
        cur = addDays(cur, 7);
      }
    }
    return cols;
  }, [zoomLevel, timelineBounds]);

  const todayPercent = useMemo(() => {
    const today = new Date(2026, 1, 25);
    return (daysBetween(timelineBounds.start, today) / timelineBounds.totalDays) * 100;
  }, [timelineBounds]);

  // Heatmap data
  const heatmapData = useMemo(() => {
    if (!showHeatmap) return [];
    return computeHeatmap(projectData, baData, columns);
  }, [showHeatmap, projectData, baData, columns]);

  // ── Filter BAs ──
  const filteredBAs = useMemo(() => {
    let list = baData.filter(ba => !ba.onLeave);
    if (baFilter === 'available') list = list.filter(b => b.utilizationRate < 70);
    if (baFilter === 'overloaded') list = list.filter(b => b.utilizationRate > 85);
    if (searchBA) list = list.filter(b =>
      b.name.toLowerCase().includes(searchBA.toLowerCase()) ||
      b.skills.some(s => s.name.toLowerCase().includes(searchBA.toLowerCase()))
    );
    return list;
  }, [baData, baFilter, searchBA]);

  // ── Suggestions for selected phase ──
  const currentSuggestions = useMemo(() => {
    if (!suggestionTarget) return [];
    const proj = projectData.find(p => p.id === suggestionTarget.projectId);
    if (!proj) return [];
    const phase = proj.phases[suggestionTarget.phaseIndex];
    if (!phase) return [];
    return suggestBAsForPhase(phase, proj, baData, projectData);
  }, [suggestionTarget, projectData, baData]);

  // ── Handle Drop ──
  const handleDrop = useCallback((baId: string, projectId: string, phaseName: string) => {
    const ba = baData.find(b => b.id === baId);
    const proj = projectData.find(p => p.id === projectId);
    if (!ba || !proj) return;
    if (proj.assignedBAs.includes(baId)) {
      toast.error(`${ba.name.split(' ').slice(-2).join(' ')} đã được phân bổ vào ${proj.name}`, { description: 'BA này đã có trong dự án.' });
      return;
    }
    if (ba.utilizationRate > 90) {
      toast.warning(`Cảnh báo: ${ba.name.split(' ').slice(-2).join(' ')} đang quá tải (${ba.utilizationRate}%)`);
    }
    const newData = projectData.map(p =>
      p.id === projectId ? { ...p, assignedBAs: [...p.assignedBAs, baId] } : p
    );
    const shortName = ba.name.split(' ').slice(-2).join(' ');
    const desc = `Assign ${shortName} → ${proj.name} (${phaseName})`;
    pushState(newData, desc);
    addLog('assign', desc, `Workload: ${proj.phases.find(p => p.name === phaseName)?.workloadPercent}%`);
    toast.success(`Đã phân bổ ${shortName} vào ${proj.name}`, { description: `Phase: ${phaseName}` });
  }, [baData, projectData, pushState, addLog]);

  const handleRemoveBA = useCallback((baId: string, projectId: string) => {
    const ba = baData.find(b => b.id === baId);
    const proj = projectData.find(p => p.id === projectId);
    if (!ba || !proj) return;
    const newData = projectData.map(p =>
      p.id === projectId ? { ...p, assignedBAs: p.assignedBAs.filter(id => id !== baId) } : p
    );
    const shortName = ba.name.split(' ').slice(-2).join(' ');
    const desc = `Gỡ ${shortName} khỏi ${proj.name}`;
    pushState(newData, desc);
    addLog('remove', desc);
    toast.info(desc);
  }, [baData, projectData, pushState, addLog]);

  const handleResizePhase = useCallback((projectId: string, phaseIndex: number, side: 'left' | 'right', daysDelta: number) => {
    const proj = projectData.find(p => p.id === projectId);
    if (!proj) return;
    const phase = proj.phases[phaseIndex];
    if (!phase) return;

    const oldStart = new Date(phase.startDate);
    const oldEnd = new Date(phase.endDate);
    let newStart = new Date(oldStart);
    let newEnd = new Date(oldEnd);

    if (side === 'left') {
      newStart = addDays(oldStart, daysDelta);
      if (daysBetween(newStart, newEnd) < MIN_PHASE_DAYS) {
        newStart = addDays(newEnd, -MIN_PHASE_DAYS);
      }
      if (phaseIndex > 0) {
        const prevEnd = new Date(proj.phases[phaseIndex - 1].endDate);
        if (newStart <= prevEnd) newStart = addDays(prevEnd, 1);
      }
    } else {
      newEnd = addDays(oldEnd, daysDelta);
      if (daysBetween(newStart, newEnd) < MIN_PHASE_DAYS) {
        newEnd = addDays(newStart, MIN_PHASE_DAYS);
      }
      if (phaseIndex < proj.phases.length - 1) {
        const nextStart = new Date(proj.phases[phaseIndex + 1].startDate);
        if (newEnd >= nextStart) newEnd = addDays(nextStart, -1);
      }
    }

    const newData = projectData.map(p => {
      if (p.id !== projectId) return p;
      const newPhases = p.phases.map((ph, i) => {
        if (i !== phaseIndex) return ph;
        return { ...ph, startDate: toISODate(newStart), endDate: toISODate(newEnd) };
      });
      const allStarts = newPhases.map(ph => new Date(ph.startDate));
      const allEnds = newPhases.map(ph => new Date(ph.endDate));
      return {
        ...p,
        phases: newPhases,
        startDate: toISODate(new Date(Math.min(...allStarts.map(d => d.getTime())))),
        endDate: toISODate(new Date(Math.max(...allEnds.map(d => d.getTime())))),
      };
    });

    const sideLabel = side === 'left' ? 'bắt đầu' : 'kết thúc';
    const newDate = side === 'left' ? formatFullDate(newStart) : formatFullDate(newEnd);
    const desc = `Resize ${phase.name} (${proj.name}) — ${sideLabel}: ${newDate}`;
    pushState(newData, desc);
    addLog('resize', desc, `${formatFullDate(oldStart)} → ${formatFullDate(oldEnd)}  ⟶  ${formatFullDate(newStart)} → ${formatFullDate(newEnd)}`);
    toast.success(`Đã thay đổi timeline ${phase.name}`, { description: `${proj.name}: ${sideLabel} = ${newDate}` });
  }, [projectData, pushState, addLog]);

  const handleUndo = useCallback(() => {
    const desc = undo();
    if (desc) {
      addLog('undo', `Hoàn tác: ${desc}`);
      toast('Hoàn tác thành công', { description: desc, icon: '↩️' });
    }
  }, [undo, addLog]);

  const handleRedo = useCallback(() => {
    const desc = redo();
    if (desc) {
      addLog('redo', `Làm lại: ${desc}`);
      toast('Làm lại thành công', { description: desc, icon: '↪️' });
    }
  }, [redo, addLog]);

  const handlePhaseClick = useCallback((projectId: string, phaseIndex: number) => {
    if (suggestionTarget?.projectId === projectId && suggestionTarget?.phaseIndex === phaseIndex) {
      setSuggestionTarget(null);
    } else {
      setSuggestionTarget({ projectId, phaseIndex });
    }
  }, [suggestionTarget]);

  const handleMinimapScrollTo = useCallback((percent: number) => {
    if (!scrollRef.current) return;
    const sw = scrollRef.current.scrollWidth;
    const cw = scrollRef.current.clientWidth;
    scrollRef.current.scrollLeft = (percent / 100) * sw - cw / 2;
  }, []);

  // ── Scroll to today ──
  useEffect(() => {
    if (scrollRef.current) {
      const sw = scrollRef.current.scrollWidth;
      const cw = scrollRef.current.clientWidth;
      scrollRef.current.scrollLeft = Math.max(0, (todayPercent / 100) * sw - cw / 2);
    }
  }, [todayPercent]);

  const totalAssigned = projectData.reduce((a, p) => a + p.assignedBAs.length, 0);
  const rowHeight = compactMode ? COMPACT_ROW_HEIGHT : ROW_HEIGHT;

  const logTypeConfig: Record<LogEntry['type'], { icon: React.ReactNode; bg: string; border: string }> = {
    assign: { icon: <CheckCircle2 className="w-3 h-3 text-emerald-500" />, bg: 'bg-emerald-50', border: 'border-emerald-100' },
    remove: { icon: <X className="w-3 h-3 text-red-500" />, bg: 'bg-red-50', border: 'border-red-100' },
    resize: { icon: <MoveHorizontal className="w-3 h-3 text-blue-500" />, bg: 'bg-blue-50', border: 'border-blue-100' },
    undo:   { icon: <Undo2 className="w-3 h-3 text-amber-500" />, bg: 'bg-amber-50', border: 'border-amber-100' },
    redo:   { icon: <Redo2 className="w-3 h-3 text-violet-500" />, bg: 'bg-violet-50', border: 'border-violet-100' },
  };

  // Active project filters count
  const activeFilterCount = (filterDomain !== 'all' ? 1 : 0) + (filterStatus !== 'all' ? 1 : 0) + (searchProject ? 1 : 0);

  return (
    <div className="space-y-3 h-full">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className={`text-[24px] ${isDark ? 'text-gray-100' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>Gantt Timeline & Drag-Drop</h1>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 border border-amber-200">
              <Zap className="w-3 h-3 text-amber-600" />
              <span className="text-[10px] text-amber-700" style={{ fontWeight: 700 }}>Smart Mode</span>
            </div>
          </div>
          <p className={`text-[13px] mt-0.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Kéo thả BA, resize phase, conflict detection, critical path, suggestions & heatmap</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Undo / Redo */}
          <div className={`flex items-center gap-1 border rounded-xl p-1 shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
            <button
              onClick={handleUndo}
              disabled={!canUndo}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] transition-all ${
                canUndo ? (isDark ? 'text-gray-300 hover:bg-blue-900/30 hover:text-blue-400' : 'text-gray-700 hover:bg-blue-50 hover:text-blue-700') + ' active:scale-95' : isDark ? 'text-gray-600 cursor-not-allowed' : 'text-gray-300 cursor-not-allowed'
              }`}
              style={{ fontWeight: 600 }}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
              {undoCount > 0 && (
                <span className="min-w-[18px] h-[18px] flex items-center justify-center text-[9px] bg-blue-100 text-blue-700 rounded-full" style={{ fontWeight: 700 }}>
                  {undoCount}
                </span>
              )}
            </button>
            <div className={`w-px h-5 ${isDark ? 'bg-gray-700' : 'bg-gray-200'}`} />
            <button
              onClick={handleRedo}
              disabled={!canRedo}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] transition-all ${
                canRedo ? (isDark ? 'text-gray-300 hover:bg-violet-900/30 hover:text-violet-400' : 'text-gray-700 hover:bg-violet-50 hover:text-violet-700') + ' active:scale-95' : isDark ? 'text-gray-600 cursor-not-allowed' : 'text-gray-300 cursor-not-allowed'
              }`}
              style={{ fontWeight: 600 }}
              title="Redo (Ctrl+Shift+Z)"
            >
              Redo
              {redoCount > 0 && (
                <span className="min-w-[18px] h-[18px] flex items-center justify-center text-[9px] bg-violet-100 text-violet-700 rounded-full" style={{ fontWeight: 700 }}>
                  {redoCount}
                </span>
              )}
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom */}
          <div className={`flex items-center gap-1 border rounded-xl p-1 shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
            <button onClick={() => setZoomLevel('week')}
              className={`px-3 py-1.5 rounded-lg text-[12px] transition-all ${zoomLevel === 'week' ? 'text-white shadow-sm' : isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-50'}`}
              style={{ fontWeight: 500, ...(zoomLevel === 'week' ? { background: '#006dc0' } : {}) }}
            ><Calendar className="w-3.5 h-3.5 inline mr-1" />Tuần</button>
            <button onClick={() => setZoomLevel('month')}
              className={`px-3 py-1.5 rounded-lg text-[12px] transition-all ${zoomLevel === 'month' ? 'text-white shadow-sm' : isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-50'}`}
              style={{ fontWeight: 500, ...(zoomLevel === 'month' ? { background: '#006dc0' } : {}) }}
            ><Calendar className="w-3.5 h-3.5 inline mr-1" />Tháng</button>
          </div>

          {/* Compact toggle */}
          <button onClick={() => setCompactMode(!compactMode)}
            className={`px-3 py-2 rounded-xl text-[12px] border transition-all shadow-sm ${
              compactMode ? 'bg-blue-50 border-blue-200 text-blue-700' : isDark ? 'bg-gray-900 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
            style={{ fontWeight: 500 }}
            title={compactMode ? 'Chế độ mở rộng' : 'Chế độ thu gọn'}
          >
            {compactMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Project filter */}
          <button onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-xl text-[12px] border transition-all shadow-sm flex items-center gap-1 ${
              showFilters || activeFilterCount > 0 ? 'bg-blue-50 border-blue-200 text-blue-700' : isDark ? 'bg-gray-900 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
            style={{ fontWeight: 500 }}
          >
            <Filter className="w-3.5 h-3.5" />
            {activeFilterCount > 0 && (
              <span className="min-w-[16px] h-[16px] flex items-center justify-center text-[9px] bg-blue-600 text-white rounded-full" style={{ fontWeight: 700 }}>
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Log toggle */}
          <button onClick={() => setShowLog(!showLog)}
            className={`px-3 py-2 rounded-xl text-[12px] border transition-all shadow-sm ${showLog ? 'bg-blue-50 border-blue-200 text-blue-700' : isDark ? 'bg-gray-900 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'}`}
            style={{ fontWeight: 500 }}
          ><Clock className="w-3.5 h-3.5 inline mr-1" />Log ({actionLog.length})</button>
        </div>
      </div>

      {/* Smart Feature Toggles */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: 'deps', label: 'Dependencies', icon: <GitBranch className="w-3 h-3" />, state: showDependencies, toggle: () => setShowDependencies(!showDependencies) },
          { key: 'critical', label: 'Critical Path', icon: <Zap className="w-3 h-3" />, state: showCriticalPath, toggle: () => setShowCriticalPath(!showCriticalPath) },
          { key: 'progress', label: 'Progress', icon: <Activity className="w-3 h-3" />, state: showProgress, toggle: () => setShowProgress(!showProgress) },
          { key: 'heatmap', label: 'Heatmap', icon: <BarChart3 className="w-3 h-3" />, state: showHeatmap, toggle: () => setShowHeatmap(!showHeatmap) },
          { key: 'baseline', label: 'Baseline', icon: <Layers className="w-3 h-3" />, state: showBaseline, toggle: () => setShowBaseline(!showBaseline) },
          { key: 'milestones', label: 'Milestones', icon: <Flag className="w-3 h-3" />, state: showMilestones, toggle: () => setShowMilestones(!showMilestones) },
          { key: 'minimap', label: 'Minimap', icon: <Map className="w-3 h-3" />, state: showMinimap, toggle: () => setShowMinimap(!showMinimap) },
        ].map(item => (
          <button
            key={item.key}
            onClick={item.toggle}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] border transition-all ${
              item.state
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : isDark ? 'bg-gray-900 border-gray-700 text-gray-500 hover:text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300'
            }`}
            style={{ fontWeight: 600 }}
          >
            {item.state ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {item.icon}
            {item.label}
          </button>
        ))}

        {/* Legend */}
        <div className="ml-auto flex items-center gap-3 text-[11px]">
          {Object.entries(PHASE_COLORS).map(([name, colors]) => (
            <span key={name} className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded" style={{ background: colors.gradient }} />
              <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>{name}</span>
            </span>
          ))}
          <span className="text-gray-300">|</span>
          <span className="text-gray-400 flex items-center gap-1">
            <Users className="w-3 h-3" />{totalAssigned} BA
          </span>
          <span className="text-gray-400 flex items-center gap-1">
            <Briefcase className="w-3 h-3" />{filteredProjects.length}/{projectData.length}
          </span>
        </div>
      </div>

      {/* Project Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className={`flex items-center gap-3 p-3 rounded-xl border shadow-sm ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Tìm dự án..."
                  className={`pl-8 pr-3 py-1.5 border rounded-lg text-[12px] outline-none focus:border-blue-300 w-48 ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
                  value={searchProject}
                  onChange={(e) => setSearchProject(e.target.value)}
                />
              </div>
              <select
                value={filterDomain}
                onChange={(e) => setFilterDomain(e.target.value)}
                className={`px-3 py-1.5 border rounded-lg text-[12px] outline-none focus:border-blue-300 ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
              >
                <option value="all">Tất cả Domain</option>
                {domains.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className={`px-3 py-1.5 border rounded-lg text-[12px] outline-none focus:border-blue-300 ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
              >
                <option value="all">Tất cả Status</option>
                {statuses.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setFilterDomain('all'); setFilterStatus('all'); setSearchProject(''); }}
                  className="text-[11px] text-red-500 hover:text-red-700 flex items-center gap-1"
                  style={{ fontWeight: 600 }}
                >
                  <X className="w-3 h-3" /> Reset
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smart Insights Panel */}
      <SmartInsightPanel conflicts={conflicts} isOpen={showInsights} onToggle={() => setShowInsights(!showInsights)} />

      {/* Main Content */}
      <div className="flex gap-3 flex-1 min-h-0" style={{ height: 'calc(100vh - 410px)' }}>
        {/* BA Pool */}
        <div className={`w-[260px] shrink-0 rounded-2xl border shadow-sm flex flex-col overflow-hidden ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
          <div className={`p-3 border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#006dc0' }}>
                <Users className="w-3.5 h-3.5 text-white" />
              </div>
              <span className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>BA Pool</span>
              <span className={`text-[11px] ml-auto ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{filteredBAs.length}</span>
            </div>
            <div className="relative mb-2">
              <input type="text" placeholder="Tìm BA hoặc kỹ năng..."
                className={`w-full border rounded-lg pl-8 pr-3 py-1.5 text-[12px] outline-none focus:border-blue-300 transition-colors ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200'}`}
                value={searchBA} onChange={(e) => setSearchBA(e.target.value)} />
              <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            </div>
            <div className="flex gap-1">
              {([
                { key: 'all', label: 'Tất cả' },
                { key: 'available', label: 'Rảnh' },
                { key: 'overloaded', label: 'Quá tải' },
              ] as const).map((f) => (
                <button key={f.key} onClick={() => setBAFilter(f.key)}
                  className={`flex-1 text-[10px] py-1.5 rounded-md transition-all ${
                    baFilter === f.key ? 'text-white shadow-sm' : isDark ? 'bg-gray-800 text-gray-400 hover:bg-gray-700' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                  }`} style={{ fontWeight: 600, ...(baFilter === f.key ? { background: '#006dc0' } : {}) }}>{f.label}</button>
              ))}
            </div>
          </div>

          {/* BA suggestion section */}
          <AnimatePresence>
            {suggestionTarget && currentSuggestions.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className={`border-b overflow-hidden ${isDark ? 'border-amber-800 bg-gradient-to-b from-amber-900/20 to-amber-900/10' : 'border-amber-200 bg-gradient-to-b from-amber-50 to-amber-50/30'}`}
              >
                <div className="p-2.5">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span className="text-[10px] text-amber-700" style={{ fontWeight: 700 }}>Gợi ý cho phase đã chọn</span>
                    <button onClick={() => setSuggestionTarget(null)} className="ml-auto p-0.5 rounded hover:bg-amber-200/50">
                      <X className="w-3 h-3 text-amber-500" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {currentSuggestions.slice(0, 3).map(s => (
                      <DraggableBACard key={s.ba.id} ba={s.ba} isRecommended />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {filteredBAs.map(ba => <DraggableBACard key={ba.id} ba={ba} />)}
            {filteredBAs.length === 0 && (
              <div className="text-center py-8 text-gray-400">
                <User className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-[12px]">Không tìm thấy BA</p>
              </div>
            )}
          </div>
          <div className={`p-2.5 border-t ${isDark ? 'border-gray-700 bg-gradient-to-r from-blue-950/50 to-sky-950/50' : 'border-gray-100 bg-gradient-to-r from-blue-50 to-sky-50'}`}>
            <div className="flex items-center gap-1.5 text-[10px] text-blue-600">
              <Sparkles className="w-3 h-3" />
              <span style={{ fontWeight: 600 }}>Click phase → gợi ý BA | Kéo BA → phase</span>
            </div>
          </div>
        </div>

        {/* Gantt Chart */}
        <div className={`flex-1 rounded-2xl border shadow-sm flex flex-col overflow-hidden ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
          <div className="flex-1 flex overflow-hidden">
            {/* Project name column */}
            <div className={`w-[180px] shrink-0 border-r flex flex-col ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
              <div className={`h-14 border-b flex items-center px-4 ${isDark ? 'border-gray-700 bg-gray-800/50' : 'border-gray-100 bg-gray-50/50'}`}>
                <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>DỰ ÁN</span>
              </div>
              {/* Heatmap label row */}
              {showHeatmap && (
                <div className={`h-6 border-b flex items-center px-4 ${isDark ? 'border-gray-700 bg-gradient-to-r from-orange-900/20 to-amber-900/20' : 'border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50'}`}>
                  <span className="text-[9px] text-amber-600 flex items-center gap-1" style={{ fontWeight: 600 }}>
                    <BarChart3 className="w-3 h-3" />Resource Heatmap
                  </span>
                </div>
              )}
              <div className="flex-1 overflow-y-auto">
                {filteredProjects.map((proj, idx) => {
                  return (
                    <div key={proj.id}
                      className={`flex items-center px-3 border-b ${isDark ? (idx % 2 === 0 ? 'bg-gray-900 border-gray-800' : 'bg-gray-800/30 border-gray-800') : (idx % 2 === 0 ? 'bg-white border-gray-50' : 'bg-gray-50/30 border-gray-50')}`}
                      style={{ height: rowHeight }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className={`text-[12px] truncate ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>{proj.name}</p>
                          {proj.assignedBAs.some(baId => conflicts.some(c => c.baId === baId && c.severity === 'critical')) && (
                            <AlertTriangle className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-[9px] px-1.5 py-[1px] rounded-full ${isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'}`} style={{ fontWeight: 500 }}>{proj.domain}</span>
                          <span className={`text-[9px] px-1.5 py-[1px] rounded-full ${
                            proj.status === 'In Progress' ? 'bg-emerald-100 text-emerald-700' :
                            proj.status === 'UAT' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
                          }`} style={{ fontWeight: 600 }}>{proj.status}</span>
                        </div>
                        {!compactMode && (
                          <div className="flex items-center gap-0.5 mt-1">
                            {proj.assignedBAs.slice(0, 5).map(baId => {
                              const ba = baData.find(b => b.id === baId);
                              const hasConflict = conflicts.some(c => c.baId === baId && c.severity === 'critical');
                              return ba ? (
                                <div key={ba.id}
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center text-white text-[7px] ${
                                    hasConflict ? 'border-red-400 ring-1 ring-red-300' : 'border-white'
                                  }`}
                                  style={{ background: ba.avatar, fontWeight: 700 }} title={ba.name}
                                >{ba.name.split(' ').pop()?.[0]}</div>
                              ) : null;
                            })}
                            {proj.assignedBAs.length > 5 && <span className="text-[8px] text-gray-400 ml-0.5">+{proj.assignedBAs.length - 5}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Scrollable timeline */}
            <div className="flex-1 overflow-auto" ref={scrollRef}>
              <div ref={timelineInnerRef}
                style={{ minWidth: zoomLevel === 'week' ? `${columns.length * 80}px` : `${columns.length * 120}px` }}>
                {/* Column headers */}
                <div className={`h-14 border-b flex sticky top-0 z-20 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
                  {columns.map((col, idx) => (
                    <div key={idx}
                      className={`flex-1 flex flex-col items-center justify-center border-r ${isDark ? 'border-gray-800' : 'border-gray-50'} ${col.isToday ? (isDark ? 'bg-red-900/20' : 'bg-red-50/50') : ''}`}>
                      <span className={`text-[11px] ${col.isToday ? 'text-red-600' : isDark ? 'text-gray-300' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{col.label}</span>
                      <span className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{col.subLabel}</span>
                    </div>
                  ))}
                </div>

                {/* Resource Heatmap */}
                {showHeatmap && (
                  <div className={`border-b sticky top-14 z-20 ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}>
                    <ResourceHeatmapRow heatmapData={heatmapData} />
                  </div>
                )}

                {/* Project rows */}
                <div className="relative">
                  {/* Dependency arrows */}
                  {showDependencies && (
                    <DependencyArrows
                      projects={filteredProjects}
                      timelineBounds={timelineBounds}
                      rowHeight={rowHeight}
                    />
                  )}

                  {filteredProjects.map((proj, idx) => {
                    const baselineProj = baselineData.find(bp => bp.id === proj.id);

                    return (
                      <div key={proj.id}
                        className={`relative border-b ${isDark ? (idx % 2 === 0 ? 'bg-gray-900 border-gray-800' : 'bg-gray-800/30 border-gray-800') : (idx % 2 === 0 ? 'bg-white border-gray-50' : 'bg-gray-50/30 border-gray-50')}`}
                        style={{ height: rowHeight }}
                      >
                        {/* Grid lines */}
                        <div className="absolute inset-0 flex pointer-events-none">
                          {columns.map((col, ci) => (
                            <div key={ci} className={`flex-1 border-r ${isDark ? 'border-gray-800' : 'border-gray-50'} ${col.isToday ? (isDark ? 'bg-red-900/10' : 'bg-red-50/30') : ''}`} />
                          ))}
                        </div>
                        {/* Phase bars */}
                        {proj.phases.map((phase, pi) => {
                          const ps = new Date(phase.startDate);
                          const pe = new Date(phase.endDate);
                          const l = (daysBetween(timelineBounds.start, ps) / timelineBounds.totalDays) * 100;
                          const w = (daysBetween(ps, pe) / timelineBounds.totalDays) * 100;
                          const abs = proj.assignedBAs.map(id => baData.find(b => b.id === id)).filter((b): b is BAProfile => !!b);
                          const isCritical = criticalPathSet.has(`${proj.id}-${phase.name}`);

                          // Baseline position
                          let baselineLeft: number | undefined;
                          let baselineWidth: number | undefined;
                          if (showBaseline && baselineProj) {
                            const bp = baselineProj.phases[pi];
                            if (bp) {
                              const bps = new Date(bp.startDate);
                              const bpe = new Date(bp.endDate);
                              baselineLeft = (daysBetween(timelineBounds.start, bps) / timelineBounds.totalDays) * 100;
                              baselineWidth = (daysBetween(bps, bpe) / timelineBounds.totalDays) * 100;
                            }
                          }

                          return (
                            <PhaseDropZone
                              key={phase.name}
                              project={proj} phase={phase} phaseIndex={pi}
                              assignedBAs={abs}
                              onDrop={handleDrop} onRemoveBA={handleRemoveBA}
                              onResizePhase={handleResizePhase}
                              left={l} width={w}
                              timelineTotalDays={timelineBounds.totalDays}
                              timelineContainerRef={timelineInnerRef}
                              isCritical={isCritical}
                              showProgress={showProgress}
                              showBaseline={showBaseline}
                              baselineLeft={baselineLeft}
                              baselineWidth={baselineWidth}
                              compact={compactMode}
                              onPhaseClick={handlePhaseClick}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
                  <TodayMarker leftPercent={todayPercent} />
                  {showMilestones && (
                    <MilestoneFlags milestones={milestones} timelineBounds={timelineBounds} projects={filteredProjects} />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Minimap */}
          {showMinimap && (
            <div className={`px-4 py-2 border-t ${isDark ? 'border-gray-700 bg-gray-800/50' : 'border-gray-100 bg-gray-50/50'}`}>
              <div className="flex items-center gap-2 mb-1">
                <Map className="w-3 h-3 text-gray-400" />
                <span className="text-[9px] text-gray-400" style={{ fontWeight: 600 }}>TIMELINE OVERVIEW</span>
              </div>
              <Minimap
                projects={filteredProjects}
                timelineBounds={timelineBounds}
                todayPercent={todayPercent}
                scrollPercent={scrollPercent}
                viewportPercent={viewportPercent}
                onScrollTo={handleMinimapScrollTo}
              />
            </div>
          )}
        </div>

        {/* Action Log Panel */}
        <AnimatePresence>
          {showLog && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className={`shrink-0 rounded-2xl border shadow-sm flex flex-col overflow-hidden ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-100'}`}
            >
              <div className={`p-3 border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] ${isDark ? 'text-gray-100' : ''}`} style={{ fontWeight: 700 }}>Lịch sử thao tác</span>
                  <button onClick={() => setShowLog(false)} className="p-1 rounded hover:bg-gray-100">
                    <X className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  {canUndo && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700" style={{ fontWeight: 600 }}>
                      {undoCount} undo
                    </span>
                  )}
                  {canRedo && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-700" style={{ fontWeight: 600 }}>
                      {redoCount} redo
                    </span>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {actionLog.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-[11px]">Chưa có thao tác nào</p>
                    <p className="text-[10px] text-gray-300 mt-1">Kéo thả BA hoặc resize phase</p>
                  </div>
                ) : (
                  actionLog.map((log) => {
                    const cfg = logTypeConfig[log.type];
                    return (
                      <motion.div key={log.id}
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        className={`p-2.5 rounded-lg border text-[11px] ${cfg.bg} ${cfg.border}`}>
                        <div className="flex items-center gap-1.5 mb-1">
                          {cfg.icon}
                          <span className="text-gray-800" style={{ fontWeight: 700 }}>
                            {log.type === 'assign' ? 'Assign' : log.type === 'remove' ? 'Remove' :
                             log.type === 'resize' ? 'Resize' : log.type === 'undo' ? 'Undo' : 'Redo'}
                          </span>
                          <span className="text-[9px] text-gray-400 ml-auto">
                            {log.timestamp.toLocaleTimeString('vi-VN')}
                          </span>
                        </div>
                        <p className="text-gray-600" style={{ fontWeight: 500 }}>{log.description}</p>
                        {log.detail && (
                          <p className="text-[10px] text-gray-400 mt-0.5">{log.detail}</p>
                        )}
                      </motion.div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Wrapper ─────────────────────────────────────────────────
export function GanttTimeline() {
  return (
    <DndProvider backend={HTML5Backend}>
      <GanttContent />
    </DndProvider>
  );
}
