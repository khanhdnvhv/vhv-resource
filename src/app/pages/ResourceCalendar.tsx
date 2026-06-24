import { useState, useMemo, useCallback } from 'react';
import { NavLink } from 'react-router';
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Filter,
  Users, Briefcase, Eye, EyeOff, GripVertical,
  ArrowRight, Palmtree, AlertTriangle, Milestone, Layers,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  addDays, addMonths, subMonths, addWeeks, subWeeks,
  isSameMonth, isToday, isWithinInterval,
  parseISO, differenceInDays, eachDayOfInterval
} from 'date-fns';
import { vi } from 'date-fns/locale';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { toast } from 'sonner';
import { useActivityLog } from '../data/ActivityLogContext';

const PRIMARY = '#006dc0';

// ─── Mock Leave Data ─────────────────────────────────────────
interface LeaveEntry {
  baId: string;
  startDate: string;
  endDate: string;
  type: 'annual' | 'sick' | 'personal' | 'training';
  note: string;
}

const mockLeaves: LeaveEntry[] = [
  { baId: 'ba-09', startDate: '2026-03-02', endDate: '2026-03-13', type: 'annual', note: 'Nghỉ phép năm' },
  { baId: 'ba-04', startDate: '2026-03-16', endDate: '2026-03-18', type: 'personal', note: 'Việc cá nhân' },
  { baId: 'ba-01', startDate: '2026-03-23', endDate: '2026-03-25', type: 'training', note: 'Training AWS' },
  { baId: 'ba-07', startDate: '2026-03-09', endDate: '2026-03-11', type: 'sick', note: 'Nghỉ ốm' },
  { baId: 'ba-12', startDate: '2026-04-01', endDate: '2026-04-03', type: 'annual', note: 'Nghỉ phép' },
  { baId: 'ba-17', startDate: '2026-03-30', endDate: '2026-04-02', type: 'training', note: 'PMP Training' },
  { baId: 'ba-05', startDate: '2026-04-06', endDate: '2026-04-10', type: 'annual', note: 'Nghỉ phép dài' },
  { baId: 'ba-02', startDate: '2026-03-19', endDate: '2026-03-20', type: 'personal', note: 'Việc gia đình' },
  { baId: 'ba-15', startDate: '2026-04-14', endDate: '2026-04-16', type: 'sick', note: 'Nghỉ ốm' },
  { baId: 'ba-10', startDate: '2026-03-05', endDate: '2026-03-06', type: 'personal', note: 'Họp phụ huynh' },
  { baId: 'ba-13', startDate: '2026-04-20', endDate: '2026-04-24', type: 'annual', note: 'Du lịch' },
  { baId: 'ba-06', startDate: '2026-03-12', endDate: '2026-03-13', type: 'training', note: 'Figma Workshop' },
];

// ─── Calendar Event Types ────────────────────────────────────
interface CalendarEvent {
  id: string;
  title: string;
  date: Date;
  endDate?: Date;
  type: 'phase-start' | 'phase-end' | 'phase-transition' | 'milestone' | 'leave' | 'assignment';
  color: string;
  baId?: string;
  projectId?: string;
  projectName?: string;
  phaseName?: string;
  baName?: string;
  leaveType?: string;
  meta?: string;
}

const PROJECT_COLORS = ['#006dc0', '#8b5cf6', '#059669', '#ea580c', '#dc2626', '#0891b2'];
const LEAVE_COLORS: Record<string, string> = {
  annual: '#f59e0b', sick: '#ef4444', personal: '#8b5cf6', training: '#06b6d4'
};
const LEAVE_LABELS: Record<string, string> = {
  annual: 'Phép năm', sick: 'Nghỉ ốm', personal: 'Cá nhân', training: 'Training'
};

type ViewMode = 'month' | 'week';
type FilterSeniority = 'All' | 'Junior' | 'Mid' | 'Senior' | 'Lead';

// ─── Draggable Event Chip ────────────────────────────────────
function DraggableEvent({ event, isDark, compact }: { event: CalendarEvent; isDark: boolean; compact?: boolean }) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'CALENDAR_EVENT',
    item: { event },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    canDrag: event.type === 'assignment' || event.type === 'leave',
  }), [event]);

  const isLeave = event.type === 'leave';
  const isPhase = event.type === 'phase-start' || event.type === 'phase-end' || event.type === 'phase-transition';
  const isMilestone = event.type === 'milestone';

  return (
    <div
      ref={drag as unknown as React.Ref<HTMLDivElement>}
      className={`group flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] truncate cursor-pointer transition-all ${
        isDragging ? 'opacity-40 scale-95' : 'opacity-100 hover:scale-[1.02]'
      } ${(event.type === 'assignment' || event.type === 'leave') ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{
        background: isLeave
          ? `${event.color}18`
          : isPhase || isMilestone
            ? `${event.color}15`
            : `${event.color}20`,
        color: event.color,
        borderLeft: `2px solid ${event.color}`,
        fontWeight: 500,
      }}
      title={`${event.title}${event.meta ? ` — ${event.meta}` : ''}`}
    >
      {isLeave && <Palmtree className="w-2.5 h-2.5 shrink-0" />}
      {isPhase && <Layers className="w-2.5 h-2.5 shrink-0" />}
      {isMilestone && <Milestone className="w-2.5 h-2.5 shrink-0" />}
      {event.type === 'assignment' && <GripVertical className="w-2.5 h-2.5 shrink-0 opacity-0 group-hover:opacity-60" />}
      <span className="truncate">{compact ? event.title.split(' — ')[0] : event.title}</span>
    </div>
  );
}

// ─── Droppable Day Cell ──────────────────────────────────────
function DroppableDayCell({
  date, events, isDark, isCurrentMonth, onDrop, isExpanded, onToggleExpand, viewMode,
}: {
  date: Date;
  events: CalendarEvent[];
  isDark: boolean;
  isCurrentMonth: boolean;
  onDrop: (event: CalendarEvent, newDate: Date) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  viewMode: ViewMode;
}) {
  const [{ isOver, canDrop }, drop] = useDrop(() => ({
    accept: 'CALENDAR_EVENT',
    drop: (item: { event: CalendarEvent }) => {
      onDrop(item.event, date);
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  }), [date, onDrop]);

  const today = isToday(date);
  const maxVisible = viewMode === 'week' ? 6 : 3;
  const visibleEvents = isExpanded ? events : events.slice(0, maxVisible);
  const hiddenCount = events.length - maxVisible;

  return (
    <div
      ref={drop as unknown as React.Ref<HTMLDivElement>}
      className={`relative border-r border-b transition-colors min-h-[100px] ${
        viewMode === 'week' ? 'min-h-[140px]' : ''
      } ${
        isDark ? 'border-gray-800' : 'border-gray-100'
      } ${
        !isCurrentMonth ? (isDark ? 'bg-gray-900/50' : 'bg-gray-50/50') : ''
      } ${
        isOver && canDrop ? (isDark ? 'bg-blue-900/30' : 'bg-blue-50') : ''
      } ${
        today ? (isDark ? 'bg-blue-950/30' : 'bg-blue-50/40') : ''
      }`}
    >
      {/* Date number */}
      <div className="flex items-center justify-between px-1.5 pt-1">
        <span className={`text-[11px] w-6 h-6 flex items-center justify-center rounded-full transition-colors ${
          today
            ? 'bg-[#006dc0] text-white'
            : isCurrentMonth
              ? (isDark ? 'text-gray-300' : 'text-gray-700')
              : (isDark ? 'text-gray-600' : 'text-gray-400')
        }`} style={{ fontWeight: today ? 700 : isCurrentMonth ? 500 : 400 }}>
          {format(date, 'd')}
        </span>
        {events.length > 0 && (
          <span className={`text-[9px] px-1 rounded ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
            {events.length}
          </span>
        )}
      </div>

      {/* Events */}
      <div className="px-1 pb-1 space-y-0.5 mt-0.5">
        {visibleEvents.map((ev) => (
          <DraggableEvent key={ev.id} event={ev} isDark={isDark} compact={viewMode === 'month'} />
        ))}
        {!isExpanded && hiddenCount > 0 && (
          <button
            onClick={onToggleExpand}
            className={`text-[9px] px-1.5 py-0.5 rounded w-full text-left transition-colors ${
              isDark ? 'text-gray-500 hover:text-gray-300 hover:bg-gray-800' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
            }`}
            style={{ fontWeight: 500 }}
          >
            +{hiddenCount} more
          </button>
        )}
        {isExpanded && hiddenCount > 0 && (
          <button
            onClick={onToggleExpand}
            className={`text-[9px] px-1.5 py-0.5 rounded w-full text-left transition-colors ${
              isDark ? 'text-gray-500 hover:text-gray-300 hover:bg-gray-800' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
            }`}
            style={{ fontWeight: 500 }}
          >
            Show less
          </button>
        )}
      </div>

      {/* Drop indicator */}
      {isOver && canDrop && (
        <div className="absolute inset-0 border-2 border-dashed rounded pointer-events-none" style={{ borderColor: PRIMARY }} />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export function ResourceCalendar() {
  const { baProfiles, projects } = useAppData();
  const { isDark } = useTheme();
  const { addEntry } = useActivityLog();

  // State
  const [currentDate, setCurrentDate] = useState(new Date(2026, 2, 7)); // March 7, 2026
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [showFilters, setShowFilters] = useState(true);
  const [filterSeniority, setFilterSeniority] = useState<FilterSeniority>('All');
  const [filterProject, setFilterProject] = useState<string>('all');
  const [filterBA, setFilterBA] = useState<string[]>([]);
  const [showLeaves, setShowLeaves] = useState(true);
  const [showPhases, setShowPhases] = useState(true);
  const [showMilestones, setShowMilestones] = useState(true);
  const [showAssignments, setShowAssignments] = useState(true);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [leaves] = useState<LeaveEntry[]>(mockLeaves);
  const [hoveredEvent, setHoveredEvent] = useState<CalendarEvent | null>(null);

  // ─── Navigation ────────────────────────────────────────────
  const goNext = () => setCurrentDate(prev => viewMode === 'month' ? addMonths(prev, 1) : addWeeks(prev, 1));
  const goPrev = () => setCurrentDate(prev => viewMode === 'month' ? subMonths(prev, 1) : subWeeks(prev, 1));
  const goToday = () => setCurrentDate(new Date(2026, 2, 7));

  // ─── Filtered BAs ─────────────────────────────────────────
  const filteredBAs = useMemo(() => {
    let bas = baProfiles;
    if (filterSeniority !== 'All') bas = bas.filter(b => b.seniority === filterSeniority);
    if (filterProject !== 'all') bas = bas.filter(b => b.currentProjects.includes(filterProject));
    if (filterBA.length > 0) bas = bas.filter(b => filterBA.includes(b.id));
    return bas;
  }, [baProfiles, filterSeniority, filterProject, filterBA]);

  const filteredBAIds = useMemo(() => new Set(filteredBAs.map(b => b.id)), [filteredBAs]);

  // ─── Build Calendar Events ────────────────────────────────
  const calendarEvents = useMemo(() => {
    const events: CalendarEvent[] = [];

    // Phase events from projects
    if (showPhases || showMilestones) {
      projects.forEach((proj, pIdx) => {
        const color = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];
        const hasFilteredBA = proj.assignedBAs.some(id => filteredBAIds.has(id));
        if (filterProject !== 'all' && proj.id !== filterProject) return;
        if (filterProject === 'all' && !hasFilteredBA && filterBA.length > 0) return;

        proj.phases.forEach((phase) => {
          const start = parseISO(phase.startDate);
          const end = parseISO(phase.endDate);

          if (showPhases) {
            events.push({
              id: `phase-start-${proj.id}-${phase.name}`,
              title: `▶ ${proj.name} — ${phase.name}`,
              date: start,
              type: 'phase-start',
              color,
              projectId: proj.id,
              projectName: proj.name,
              phaseName: phase.name,
              meta: `${format(start, 'dd/MM')} → ${format(end, 'dd/MM')} | Workload ${phase.workloadPercent}%`,
            });
            events.push({
              id: `phase-end-${proj.id}-${phase.name}`,
              title: `■ ${proj.name} — End ${phase.name}`,
              date: end,
              type: 'phase-end',
              color,
              projectId: proj.id,
              projectName: proj.name,
              phaseName: phase.name,
              meta: `Kết thúc ${phase.name}`,
            });
          }

          if (showMilestones && phase.status === 'Active') {
            events.push({
              id: `milestone-${proj.id}-${phase.name}`,
              title: `★ ${proj.name} — ${phase.name} Active`,
              date: start,
              type: 'milestone',
              color: '#f59e0b',
              projectId: proj.id,
              projectName: proj.name,
              phaseName: phase.name,
              meta: `Phase đang hoạt động — ${phase.workloadPercent}% workload`,
            });
          }
        });

        // Phase transitions
        if (showPhases) {
          for (let i = 0; i < proj.phases.length - 1; i++) {
            const endCurrent = parseISO(proj.phases[i].endDate);
            const startNext = parseISO(proj.phases[i + 1].startDate);
            if (differenceInDays(startNext, endCurrent) <= 3) {
              events.push({
                id: `transition-${proj.id}-${i}`,
                title: `⇄ ${proj.name}: ${proj.phases[i].name} → ${proj.phases[i + 1].name}`,
                date: startNext,
                type: 'phase-transition',
                color,
                projectId: proj.id,
                projectName: proj.name,
                phaseName: `${proj.phases[i].name} → ${proj.phases[i + 1].name}`,
                meta: 'Phase transition',
              });
            }
          }
        }
      });
    }

    // Leave events
    if (showLeaves) {
      leaves.forEach((leave) => {
        if (!filteredBAIds.has(leave.baId)) return;
        const ba = baProfiles.find(b => b.id === leave.baId);
        if (!ba) return;

        const start = parseISO(leave.startDate);
        const end = parseISO(leave.endDate);
        const days = eachDayOfInterval({ start, end });

        days.forEach((day, idx) => {
          events.push({
            id: `leave-${leave.baId}-${leave.startDate}-${idx}`,
            title: `${ba.name} — ${LEAVE_LABELS[leave.type]}`,
            date: day,
            endDate: end,
            type: 'leave',
            color: LEAVE_COLORS[leave.type],
            baId: leave.baId,
            baName: ba.name,
            leaveType: leave.type,
            meta: leave.note,
          });
        });
      });
    }

    // BA assignment events (show on first day of each active phase)
    if (showAssignments) {
      projects.forEach((proj, pIdx) => {
        const color = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];
        if (filterProject !== 'all' && proj.id !== filterProject) return;

        proj.phases.forEach((phase) => {
          if (phase.status !== 'Active') return;
          const start = parseISO(phase.startDate);

          proj.assignedBAs.forEach((baId) => {
            if (!filteredBAIds.has(baId)) return;
            const ba = baProfiles.find(b => b.id === baId);
            if (!ba) return;

            events.push({
              id: `assign-${proj.id}-${phase.name}-${baId}`,
              title: `${ba.name} — ${proj.name}`,
              date: start,
              type: 'assignment',
              color,
              baId,
              baName: ba.name,
              projectId: proj.id,
              projectName: proj.name,
              phaseName: phase.name,
              meta: `${ba.role} | ${phase.workloadPercent}% workload`,
            });
          });
        });
      });
    }

    return events;
  }, [projects, baProfiles, leaves, filteredBAIds, filterProject, filterBA, showLeaves, showPhases, showMilestones, showAssignments]);

  // ─── Group events by date ─────────────────────────────────
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    calendarEvents.forEach(ev => {
      const key = format(ev.date, 'yyyy-MM-dd');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    });
    return map;
  }, [calendarEvents]);

  // ─── Calendar days ────────────────────────────────────────
  const calendarDays = useMemo(() => {
    if (viewMode === 'month') {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
      const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
      const days: Date[] = [];
      let day = calStart;
      while (day <= calEnd) {
        days.push(day);
        day = addDays(day, 1);
      }
      return days;
    } else {
      const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    }
  }, [currentDate, viewMode]);

  // ─── Drag & Drop Handler ──────────────────────────────────
  const handleDrop = useCallback((event: CalendarEvent, newDate: Date) => {
    if (event.type === 'leave' && event.baId) {
      const ba = baProfiles.find(b => b.id === event.baId);
      toast.success(`Đã chuyển ngày nghỉ của ${ba?.name || 'BA'} sang ${format(newDate, 'dd/MM/yyyy')}`);
      addEntry({
        type: 'update',
        category: 'Calendar',
        title: `Reschedule leave — ${ba?.name}`,
        detail: `Chuyển ngày nghỉ sang ${format(newDate, 'dd/MM/yyyy')}`,
        icon: 'calendar',
      });
    } else if (event.type === 'assignment' && event.projectId && event.phaseName) {
      toast.success(`Đã reschedule ${event.baName} trong ${event.projectName} sang ${format(newDate, 'dd/MM/yyyy')}`);
      addEntry({
        type: 'update',
        category: 'Calendar',
        title: `Reschedule assignment — ${event.baName}`,
        detail: `${event.projectName} / ${event.phaseName} → ${format(newDate, 'dd/MM/yyyy')}`,
        icon: 'calendar',
      });
    }
  }, [baProfiles, addEntry]);

  // ─── Toggle expand day ────────────────────────────────────
  const toggleExpand = useCallback((dateKey: string) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      if (next.has(dateKey)) next.delete(dateKey);
      else next.add(dateKey);
      return next;
    });
  }, []);

  // ─── Stats ────────────────────────────────────────────────
  const stats = useMemo(() => {
    const onLeaveToday = leaves.filter(l => {
      const today = new Date(2026, 2, 7);
      try {
        return isWithinInterval(today, { start: parseISO(l.startDate), end: parseISO(l.endDate) })
          && filteredBAIds.has(l.baId);
      } catch { return false; }
    });
    const activePhases = projects.reduce((acc, p) => acc + p.phases.filter(ph => ph.status === 'Active').length, 0);
    const overloadBAs = filteredBAs.filter(b => b.utilizationRate > 90);
    const upcomingTransitions = calendarEvents.filter(e => e.type === 'phase-transition').length;

    return { onLeaveToday: onLeaveToday.length, activePhases, overloadBAs: overloadBAs.length, upcomingTransitions };
  }, [leaves, projects, filteredBAs, filteredBAIds, calendarEvents]);

  const weekDayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  const clearFilters = () => {
    setFilterSeniority('All');
    setFilterProject('all');
    setFilterBA([]);
  };

  const hasActiveFilters = filterSeniority !== 'All' || filterProject !== 'all' || filterBA.length > 0;

  return (
    <DndProvider backend={HTML5Backend}>
      <div className={`p-4 md:p-6 space-y-4 ${isDark ? 'text-gray-200' : 'text-gray-800'}`}>
        {/* ═══ Header ═══ */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${PRIMARY}15` }}>
              <CalendarIcon className="w-5 h-5" style={{ color: PRIMARY }} />
            </div>
            <div>
              <h1 className={`text-[20px] ${isDark ? 'text-white' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>
                Resource Calendar
              </h1>
              <p className={`text-[12px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                Lịch tài nguyên • BA availability • Leave • Milestones
              </p>
            </div>
          </div>

          {/* View toggle + Navigation */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* View mode */}
            <div className={`flex rounded-lg border overflow-hidden ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-gray-50'}`}>
              {(['month', 'week'] as ViewMode[]).map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1.5 text-[11px] transition-colors ${
                    viewMode === mode
                      ? 'text-white'
                      : isDark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'
                  }`}
                  style={{
                    fontWeight: viewMode === mode ? 600 : 500,
                    background: viewMode === mode ? PRIMARY : 'transparent',
                  }}
                >
                  {mode === 'month' ? 'Tháng' : 'Tuần'}
                </button>
              ))}
            </div>

            {/* Nav arrows */}
            <div className="flex items-center gap-1">
              <button onClick={goPrev} className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={goToday} className={`px-2.5 py-1 rounded-lg text-[11px] transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-gray-100 text-gray-600'}`} style={{ fontWeight: 600 }}>
                Hôm nay
              </button>
              <button onClick={goNext} className={`p-1.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Current date label */}
            <span className={`text-[14px] ${isDark ? 'text-white' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
              {viewMode === 'month'
                ? format(currentDate, 'MMMM yyyy', { locale: vi })
                : `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'dd/MM')} — ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'dd/MM/yyyy')}`
              }
            </span>

            {/* Filter toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors border ${
                showFilters
                  ? 'text-white border-transparent'
                  : isDark ? 'text-gray-400 border-gray-700 hover:bg-gray-800' : 'text-gray-500 border-gray-200 hover:bg-gray-50'
              }`}
              style={{
                fontWeight: 500,
                background: showFilters ? PRIMARY : 'transparent',
              }}
            >
              <Filter className="w-3.5 h-3.5" />
              Bộ lọc
              {hasActiveFilters && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
          </div>
        </div>

        {/* ═══ Stats Bar ═══ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Đang nghỉ hôm nay', value: stats.onLeaveToday, icon: Palmtree, color: '#f59e0b', bg: '#f59e0b' },
            { label: 'Phase đang hoạt động', value: stats.activePhases, icon: Layers, color: '#059669', bg: '#059669' },
            { label: 'BA quá tải (>90%)', value: stats.overloadBAs, icon: AlertTriangle, color: '#ef4444', bg: '#ef4444' },
            { label: 'Phase transitions', value: stats.upcomingTransitions, icon: ArrowRight, color: PRIMARY, bg: PRIMARY },
          ].map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
              }`}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${s.bg}15` }}>
                <s.icon className="w-4 h-4" style={{ color: s.color }} />
              </div>
              <div>
                <div className={`text-[18px] ${isDark ? 'text-white' : 'text-gray-900'}`} style={{ fontWeight: 700 }}>{s.value}</div>
                <div className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 500 }}>{s.label}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ═══ Filters Panel ═══ */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className={`rounded-xl border p-4 space-y-3 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[12px] ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontWeight: 600 }}>
                    <Filter className="w-3.5 h-3.5 inline mr-1.5" />Bộ lọc
                  </span>
                  {hasActiveFilters && (
                    <button onClick={clearFilters} className="flex items-center gap-1 text-[10px] text-red-500 hover:text-red-400" style={{ fontWeight: 500 }}>
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Seniority */}
                  <div>
                    <label className={`text-[10px] mb-1 block ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>SENIORITY</label>
                    <div className="flex flex-wrap gap-1">
                      {(['All', 'Junior', 'Mid', 'Senior', 'Lead'] as FilterSeniority[]).map(s => (
                        <button
                          key={s}
                          onClick={() => setFilterSeniority(s)}
                          className={`px-2.5 py-1 rounded-md text-[10px] transition-colors border ${
                            filterSeniority === s
                              ? 'text-white border-transparent'
                              : isDark ? 'text-gray-400 border-gray-700 hover:bg-gray-800' : 'text-gray-500 border-gray-200 hover:bg-gray-50'
                          }`}
                          style={{
                            fontWeight: filterSeniority === s ? 600 : 500,
                            background: filterSeniority === s ? PRIMARY : 'transparent',
                          }}
                        >
                          {s === 'All' ? 'Tất cả' : s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Project */}
                  <div>
                    <label className={`text-[10px] mb-1 block ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>DỰ ÁN</label>
                    <select
                      value={filterProject}
                      onChange={e => setFilterProject(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border transition-colors ${
                        isDark ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-700'
                      }`}
                    >
                      <option value="all">Tất cả dự án</option>
                      {projects.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* BA Filter */}
                  <div>
                    <label className={`text-[10px] mb-1 block ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>
                      BA ({filterBA.length > 0 ? `${filterBA.length} đã chọn` : 'Tất cả'})
                    </label>
                    <div className={`max-h-[80px] overflow-y-auto rounded-lg border p-1.5 space-y-0.5 ${
                      isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'
                    }`}>
                      {baProfiles.slice(0, 10).map(ba => (
                        <label key={ba.id} className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
                          isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'
                        }`}>
                          <input
                            type="checkbox"
                            checked={filterBA.includes(ba.id)}
                            onChange={() => {
                              setFilterBA(prev =>
                                prev.includes(ba.id)
                                  ? prev.filter(id => id !== ba.id)
                                  : [...prev, ba.id]
                              );
                            }}
                            className="w-3 h-3 rounded"
                          />
                          <span className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[7px] shrink-0" style={{ background: ba.avatar, fontWeight: 700 }}>
                            {ba.name.split(' ').pop()?.[0]}
                          </span>
                          <span className={isDark ? 'text-gray-300' : 'text-gray-600'} style={{ fontWeight: 500 }}>{ba.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Event type toggles */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: isDark ? '#1f2937' : '#f3f4f6' }}>
                  <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>Hiển thị:</span>
                  {[
                    { key: 'phases', label: 'Phases', state: showPhases, set: setShowPhases, color: PRIMARY },
                    { key: 'milestones', label: 'Milestones', state: showMilestones, set: setShowMilestones, color: '#f59e0b' },
                    { key: 'leaves', label: 'Ngày nghỉ', state: showLeaves, set: setShowLeaves, color: '#ef4444' },
                    { key: 'assignments', label: 'Assignments', state: showAssignments, set: setShowAssignments, color: '#8b5cf6' },
                  ].map(toggle => (
                    <button
                      key={toggle.key}
                      onClick={() => toggle.set(!toggle.state)}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] transition-all border ${
                        toggle.state
                          ? 'border-transparent text-white'
                          : isDark ? 'border-gray-700 text-gray-500' : 'border-gray-200 text-gray-400'
                      }`}
                      style={{
                        fontWeight: 500,
                        background: toggle.state ? toggle.color : 'transparent',
                        opacity: toggle.state ? 1 : 0.6,
                      }}
                    >
                      {toggle.state ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {toggle.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══ Legend ═══ */}
        <div className="flex flex-wrap items-center gap-3">
          <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>Chú thích:</span>
          {[
            { label: 'Phase Start', color: PRIMARY, icon: '▶' },
            { label: 'Phase End', color: '#059669', icon: '■' },
            { label: 'Transition', color: '#8b5cf6', icon: '⇄' },
            { label: 'Milestone', color: '#f59e0b', icon: '★' },
          ].map(l => (
            <span key={l.label} className={`flex items-center gap-1 text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              <span style={{ color: l.color }}>{l.icon}</span> {l.label}
            </span>
          ))}
          <span className="mx-1 text-[10px]" style={{ color: isDark ? '#4b5563' : '#d1d5db' }}>|</span>
          {Object.entries(LEAVE_LABELS).map(([key, label]) => (
            <span key={key} className="flex items-center gap-1 text-[10px]">
              <span className="w-2 h-2 rounded-full" style={{ background: LEAVE_COLORS[key] }} />
              <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>{label}</span>
            </span>
          ))}
          <span className="mx-1 text-[10px]" style={{ color: isDark ? '#4b5563' : '#d1d5db' }}>|</span>
          <span className={`flex items-center gap-1 text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            <GripVertical className="w-3 h-3" /> Kéo thả để reschedule
          </span>
        </div>

        {/* ═══ Calendar Grid ═══ */}
        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          {/* Weekday headers */}
          <div className="grid grid-cols-7">
            {weekDayLabels.map((d, i) => (
              <div
                key={d}
                className={`text-center py-2 text-[11px] border-b border-r ${
                  isDark ? 'border-gray-800 text-gray-400 bg-gray-900/50' : 'border-gray-100 text-gray-500 bg-gray-50/50'
                } ${i >= 5 ? (isDark ? 'text-amber-500/60' : 'text-amber-600/60') : ''}`}
                style={{ fontWeight: 600 }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className={`grid grid-cols-7 ${viewMode === 'week' ? '' : ''}`}>
            {calendarDays.map((day) => {
              const dateKey = format(day, 'yyyy-MM-dd');
              const dayEvents = eventsByDate.get(dateKey) || [];
              const isCurrentMonth = viewMode === 'week' || isSameMonth(day, currentDate);

              return (
                <DroppableDayCell
                  key={dateKey}
                  date={day}
                  events={dayEvents}
                  isDark={isDark}
                  isCurrentMonth={isCurrentMonth}
                  onDrop={handleDrop}
                  isExpanded={expandedDays.has(dateKey)}
                  onToggleExpand={() => toggleExpand(dateKey)}
                  viewMode={viewMode}
                />
              );
            })}
          </div>
        </div>

        {/* ═══ BA Availability Sidebar / Bottom Panel ═══ */}
        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <div className={`px-4 py-3 border-b flex items-center justify-between ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: PRIMARY }} />
              <span className={`text-[13px] ${isDark ? 'text-white' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
                BA Availability — {format(currentDate, 'MMMM yyyy', { locale: vi })}
              </span>
            </div>
            <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
              {filteredBAs.length} BA hiển thị
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              {/* Header row with dates */}
              <div className="grid" style={{ gridTemplateColumns: '180px 1fr' }}>
                <div className={`px-3 py-2 border-r border-b text-[10px] ${isDark ? 'border-gray-800 text-gray-500 bg-gray-900/50' : 'border-gray-100 text-gray-400 bg-gray-50/50'}`} style={{ fontWeight: 600 }}>
                  BA
                </div>
                <div className={`grid border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}
                  style={{ gridTemplateColumns: `repeat(${viewMode === 'week' ? 7 : Math.min(calendarDays.length, 35)}, 1fr)` }}
                >
                  {(viewMode === 'week' ? calendarDays : calendarDays.slice(0, 35)).map((day) => {
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    return (
                      <div
                        key={format(day, 'yyyy-MM-dd')}
                        className={`text-center py-1.5 border-r text-[8px] ${
                          isDark ? 'border-gray-800' : 'border-gray-100'
                        } ${isToday(day) ? 'font-bold' : ''} ${
                          isWeekend ? (isDark ? 'text-amber-500/50 bg-amber-500/5' : 'text-amber-600/50 bg-amber-50/30') : (isDark ? 'text-gray-500' : 'text-gray-400')
                        }`}
                        style={{ fontWeight: isToday(day) ? 700 : 500 }}
                      >
                        {format(day, 'd')}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* BA rows */}
              {filteredBAs.slice(0, 12).map((ba) => {
                const baLeaves = leaves.filter(l => l.baId === ba.id);
                const baProjects = projects.filter(p => p.assignedBAs.includes(ba.id));
                const displayDays = viewMode === 'week' ? calendarDays : calendarDays.slice(0, 35);

                return (
                  <div key={ba.id} className="grid" style={{ gridTemplateColumns: '180px 1fr' }}>
                    {/* BA info */}
                    <NavLink
                      to={`/ba/${ba.id}`}
                      className={`flex items-center gap-2 px-3 py-2 border-r border-b transition-colors ${
                        isDark ? 'border-gray-800 hover:bg-gray-800/50' : 'border-gray-100 hover:bg-gray-50'
                      }`}
                    >
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] shrink-0" style={{ background: ba.avatar, fontWeight: 700 }}>
                        {ba.name.split(' ').pop()?.[0]}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-[11px] truncate ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                          {ba.name}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{ba.seniority}</span>
                          <span className={`text-[9px] px-1 rounded ${
                            ba.utilizationRate > 90
                              ? 'text-red-500 bg-red-500/10'
                              : ba.utilizationRate > 70
                                ? 'text-amber-500 bg-amber-500/10'
                                : ba.utilizationRate > 40
                                  ? 'text-emerald-500 bg-emerald-500/10'
                                  : isDark ? 'text-gray-400 bg-gray-800' : 'text-gray-400 bg-gray-100'
                          }`} style={{ fontWeight: 600 }}>
                            {ba.utilizationRate}%
                          </span>
                        </div>
                      </div>
                    </NavLink>

                    {/* Day cells for this BA */}
                    <div className={`grid border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}
                      style={{ gridTemplateColumns: `repeat(${displayDays.length}, 1fr)` }}
                    >
                      {displayDays.map((day) => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                        const isOnLeave = baLeaves.some(l => {
                          try {
                            return isWithinInterval(day, { start: parseISO(l.startDate), end: parseISO(l.endDate) });
                          } catch { return false; }
                        });
                        const leaveEntry = baLeaves.find(l => {
                          try {
                            return isWithinInterval(day, { start: parseISO(l.startDate), end: parseISO(l.endDate) });
                          } catch { return false; }
                        });

                        // Check if BA is working on a project phase this day
                        const activeProject = baProjects.find(p =>
                          p.phases.some(ph => {
                            try {
                              return isWithinInterval(day, { start: parseISO(ph.startDate), end: parseISO(ph.endDate) })
                                && (ph.status === 'Active' || ph.status === 'Upcoming');
                            } catch { return false; }
                          })
                        );

                        const activePhase = activeProject?.phases.find(ph => {
                          try {
                            return isWithinInterval(day, { start: parseISO(ph.startDate), end: parseISO(ph.endDate) });
                          } catch { return false; }
                        });

                        const pIdx = activeProject ? projects.indexOf(activeProject) : -1;
                        const projectColor = pIdx >= 0 ? PROJECT_COLORS[pIdx % PROJECT_COLORS.length] : undefined;

                        let bgColor = 'transparent';
                        let title = '';

                        if (isOnLeave && leaveEntry) {
                          bgColor = `${LEAVE_COLORS[leaveEntry.type]}35`;
                          title = `${LEAVE_LABELS[leaveEntry.type]}: ${leaveEntry.note}`;
                        } else if (activePhase && projectColor) {
                          const opacity = activePhase.workloadPercent > 80 ? '40' : activePhase.workloadPercent > 50 ? '25' : '15';
                          bgColor = `${projectColor}${opacity}`;
                          title = `${activeProject!.name} — ${activePhase.name} (${activePhase.workloadPercent}%)`;
                        } else if (isWeekend) {
                          bgColor = isDark ? 'rgba(245,158,11,0.03)' : 'rgba(245,158,11,0.04)';
                        }

                        return (
                          <div
                            key={dateStr}
                            className={`border-r h-[32px] transition-colors relative ${
                              isDark ? 'border-gray-800' : 'border-gray-100'
                            } ${isToday(day) ? (isDark ? 'ring-1 ring-inset ring-blue-500/30' : 'ring-1 ring-inset ring-blue-300/50') : ''}`}
                            style={{ background: bgColor }}
                            title={title}
                          >
                            {isOnLeave && (
                              <div className="absolute inset-0 flex items-center justify-center">
                                <Palmtree className="w-3 h-3" style={{ color: LEAVE_COLORS[leaveEntry?.type || 'annual'], opacity: 0.6 }} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {filteredBAs.length > 12 && (
            <div className={`px-4 py-2 text-center text-[11px] border-t ${isDark ? 'border-gray-800 text-gray-500' : 'border-gray-100 text-gray-400'}`}>
              +{filteredBAs.length - 12} BA khác • Dùng bộ lọc để thu hẹp danh sách
            </div>
          )}
        </div>

        {/* ═══ Project Timeline Overview ═══ */}
        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <div className={`px-4 py-3 border-b flex items-center gap-2 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
            <Briefcase className="w-4 h-4" style={{ color: PRIMARY }} />
            <span className={`text-[13px] ${isDark ? 'text-white' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
              Project Phases Timeline
            </span>
          </div>

          <div className="p-4 space-y-3">
            {projects.map((proj, pIdx) => {
              if (filterProject !== 'all' && proj.id !== filterProject) return null;
              const color = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];
              const projStart = parseISO(proj.startDate);
              const projEnd = parseISO(proj.endDate);
              const totalDays = differenceInDays(projEnd, projStart) || 1;

              return (
                <div key={proj.id} className={`rounded-lg border p-3 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <NavLink to={`/project/${proj.id}`} className="flex items-center gap-2 group">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                      <span className={`text-[12px] group-hover:underline ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                        {proj.name}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'}`}>
                        {proj.status}
                      </span>
                    </NavLink>
                    <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                      {format(projStart, 'dd/MM/yy')} → {format(projEnd, 'dd/MM/yy')}
                    </span>
                  </div>

                  {/* Phase bars */}
                  <div className="relative h-6 rounded-md overflow-hidden" style={{ background: isDark ? '#111827' : '#f9fafb' }}>
                    {proj.phases.map((phase, phIdx) => {
                      const phStart = parseISO(phase.startDate);
                      const phEnd = parseISO(phase.endDate);
                      const left = Math.max(0, (differenceInDays(phStart, projStart) / totalDays) * 100);
                      const width = Math.max(2, (differenceInDays(phEnd, phStart) / totalDays) * 100);

                      const phaseColors: Record<string, string> = {
                        'Completed': '#059669',
                        'Active': color,
                        'Upcoming': isDark ? '#374151' : '#d1d5db',
                      };

                      return (
                        <div
                          key={phIdx}
                          className="absolute top-0 h-full flex items-center justify-center transition-all"
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            background: phaseColors[phase.status] || '#9ca3af',
                            opacity: phase.status === 'Upcoming' ? 0.5 : 0.85,
                            borderRadius: phIdx === 0 ? '6px 0 0 6px' : phIdx === proj.phases.length - 1 ? '0 6px 6px 0' : '0',
                          }}
                          title={`${phase.name}: ${format(phStart, 'dd/MM')} → ${format(phEnd, 'dd/MM')} (${phase.workloadPercent}% workload)`}
                        >
                          <span className="text-[8px] text-white truncate px-1" style={{ fontWeight: 600 }}>
                            {phase.name}
                          </span>
                        </div>
                      );
                    })}

                    {/* Today marker */}
                    {(() => {
                      const today = new Date(2026, 2, 7);
                      try {
                        if (isWithinInterval(today, { start: projStart, end: projEnd })) {
                          const pos = (differenceInDays(today, projStart) / totalDays) * 100;
                          return (
                            <div
                              className="absolute top-0 h-full w-0.5 bg-red-500 z-10"
                              style={{ left: `${pos}%` }}
                              title="Hôm nay"
                            >
                              <div className="absolute -top-1 -left-1 w-2 h-2 rounded-full bg-red-500" />
                            </div>
                          );
                        }
                      } catch {}
                      return null;
                    })()}
                  </div>

                  {/* Assigned BAs */}
                  <div className="flex items-center gap-1 mt-2">
                    <span className={`text-[9px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`} style={{ fontWeight: 500 }}>Team:</span>
                    <div className="flex -space-x-1">
                      {proj.assignedBAs.slice(0, 5).map(baId => {
                        const ba = baProfiles.find(b => b.id === baId);
                        if (!ba) return null;
                        return (
                          <NavLink
                            key={baId}
                            to={`/ba/${baId}`}
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[7px] border border-white dark:border-gray-900 hover:scale-110 transition-transform"
                            style={{ background: ba.avatar, fontWeight: 700 }}
                            title={ba.name}
                          >
                            {ba.name.split(' ').pop()?.[0]}
                          </NavLink>
                        );
                      })}
                      {proj.assignedBAs.length > 5 && (
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[7px] border ${
                          isDark ? 'bg-gray-800 text-gray-400 border-gray-900' : 'bg-gray-100 text-gray-500 border-white'
                        }`} style={{ fontWeight: 600 }}>
                          +{proj.assignedBAs.length - 5}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </DndProvider>
  );
}