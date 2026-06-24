import { useState, useMemo, useCallback } from 'react';
import { NavLink } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lightbulb, Plus, Trash2, ArrowRight, Users, Briefcase,
  TrendingUp, TrendingDown, BarChart3, AlertTriangle, CheckCircle2,
  Copy, Save, RotateCcw, ChevronDown, Zap, Target, X,
  ArrowLeftRight, Shield, Flame, Eye
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell, Legend, RadarChart,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { toast } from 'sonner';
import { useAppData } from '../data/AppDataContext';
import { useActivityLog } from '../data/ActivityLogContext';
import { useTheme } from '../data/ThemeContext';
import type { BAProfile, Project } from '../data/mock-data';

const PRIMARY = '#006dc0';

interface ScenarioAction {
  id: string;
  type: 'assign' | 'remove' | 'transfer' | 'adjust-util';
  baId: string;
  projectId?: string;
  targetProjectId?: string;
  newUtil?: number;
  description: string;
}

interface Scenario {
  id: string;
  name: string;
  actions: ScenarioAction[];
  createdAt: string;
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function applyScenario(
  baseBAs: BAProfile[],
  baseProjects: Project[],
  actions: ScenarioAction[]
): { bas: BAProfile[]; projects: Project[] } {
  const bas = deepClone(baseBAs);
  const projects = deepClone(baseProjects);

  actions.forEach(action => {
    const ba = bas.find(b => b.id === action.baId);
    if (!ba) return;

    if (action.type === 'assign' && action.projectId) {
      const proj = projects.find(p => p.id === action.projectId);
      if (proj && !proj.assignedBAs.includes(ba.id)) {
        proj.assignedBAs.push(ba.id);
        if (!ba.currentProjects.includes(proj.id)) ba.currentProjects.push(proj.id);
        ba.utilizationRate = Math.min(100, ba.utilizationRate + 15);
        ba.netCapacity = Math.max(0, ba.netCapacity - 6);
      }
    } else if (action.type === 'remove' && action.projectId) {
      const proj = projects.find(p => p.id === action.projectId);
      if (proj) {
        proj.assignedBAs = proj.assignedBAs.filter(id => id !== ba.id);
        ba.currentProjects = ba.currentProjects.filter(id => id !== proj.id);
        ba.utilizationRate = Math.max(0, ba.utilizationRate - 15);
        ba.netCapacity = Math.min(ba.totalCapacity, ba.netCapacity + 6);
      }
    } else if (action.type === 'transfer' && action.projectId && action.targetProjectId) {
      const fromProj = projects.find(p => p.id === action.projectId);
      const toProj = projects.find(p => p.id === action.targetProjectId);
      if (fromProj && toProj) {
        fromProj.assignedBAs = fromProj.assignedBAs.filter(id => id !== ba.id);
        ba.currentProjects = ba.currentProjects.filter(id => id !== fromProj.id);
        if (!toProj.assignedBAs.includes(ba.id)) toProj.assignedBAs.push(ba.id);
        if (!ba.currentProjects.includes(toProj.id)) ba.currentProjects.push(toProj.id);
      }
    } else if (action.type === 'adjust-util' && action.newUtil !== undefined) {
      ba.utilizationRate = action.newUtil;
      ba.netCapacity = Math.round(ba.totalCapacity * (1 - action.newUtil / 100));
    }
  });

  return { bas, projects };
}

function computeMetrics(bas: BAProfile[], projects: Project[]) {
  const activeBAs = bas.filter(b => !b.onLeave);
  const avgUtil = activeBAs.length > 0
    ? Math.round(activeBAs.reduce((a, b) => a + b.utilizationRate, 0) / activeBAs.length)
    : 0;
  const overloaded = activeBAs.filter(b => b.utilizationRate > 85).length;
  const idle = activeBAs.filter(b => b.utilizationRate < 40 && b.currentProjects.length === 0).length;
  const optimal = activeBAs.filter(b => b.utilizationRate >= 40 && b.utilizationRate <= 85).length;
  const totalCapacity = activeBAs.reduce((a, b) => a + b.netCapacity, 0);

  return { avgUtil, overloaded, idle, optimal, totalCapacity, totalBAs: activeBAs.length };
}

export function WhatIfScenario() {
  const { baProfiles, projects, setBaProfiles, setProjects } = useAppData();
  const { addEntry } = useActivityLog();
  const { isDark } = useTheme();

  const [scenarios, setScenarios] = useState<Scenario[]>([
    { id: 'sc-1', name: 'Scenario A', actions: [], createdAt: new Date().toISOString() },
  ]);
  const [activeScenarioId, setActiveScenarioId] = useState('sc-1');
  const [showAddAction, setShowAddAction] = useState(false);

  // New action form
  const [actionType, setActionType] = useState<ScenarioAction['type']>('assign');
  const [selectedBA, setSelectedBA] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [targetProject, setTargetProject] = useState('');
  const [newUtil, setNewUtil] = useState(70);

  const activeScenario = scenarios.find(s => s.id === activeScenarioId)!;

  // Compute before/after metrics
  const baseMetrics = useMemo(() => computeMetrics(baProfiles, projects), [baProfiles, projects]);

  const scenarioResult = useMemo(() => {
    const { bas, projects: projs } = applyScenario(baProfiles, projects, activeScenario.actions);
    return { bas, projects: projs, metrics: computeMetrics(bas, projs) };
  }, [baProfiles, projects, activeScenario.actions]);

  const addAction = useCallback(() => {
    if (!selectedBA) return;
    const ba = baProfiles.find(b => b.id === selectedBA);
    if (!ba) return;

    let desc = '';
    if (actionType === 'assign') {
      const proj = projects.find(p => p.id === selectedProject);
      desc = `Assign ${ba.name.split(' ').slice(-2).join(' ')} vào ${proj?.name || 'N/A'}`;
    } else if (actionType === 'remove') {
      const proj = projects.find(p => p.id === selectedProject);
      desc = `Remove ${ba.name.split(' ').slice(-2).join(' ')} khỏi ${proj?.name || 'N/A'}`;
    } else if (actionType === 'transfer') {
      const from = projects.find(p => p.id === selectedProject);
      const to = projects.find(p => p.id === targetProject);
      desc = `Transfer ${ba.name.split(' ').slice(-2).join(' ')}: ${from?.name || 'N/A'} -> ${to?.name || 'N/A'}`;
    } else {
      desc = `Adjust ${ba.name.split(' ').slice(-2).join(' ')} utilization -> ${newUtil}%`;
    }

    const newAction: ScenarioAction = {
      id: `act-${Date.now()}`,
      type: actionType,
      baId: selectedBA,
      projectId: selectedProject || undefined,
      targetProjectId: targetProject || undefined,
      newUtil: actionType === 'adjust-util' ? newUtil : undefined,
      description: desc,
    };

    setScenarios(prev => prev.map(s =>
      s.id === activeScenarioId
        ? { ...s, actions: [...s.actions, newAction] }
        : s
    ));
    setShowAddAction(false);
    setSelectedBA('');
    setSelectedProject('');
    setTargetProject('');
  }, [actionType, selectedBA, selectedProject, targetProject, newUtil, activeScenarioId, baProfiles, projects]);

  const removeAction = (actionId: string) => {
    setScenarios(prev => prev.map(s =>
      s.id === activeScenarioId
        ? { ...s, actions: s.actions.filter(a => a.id !== actionId) }
        : s
    ));
  };

  const addNewScenario = () => {
    const id = `sc-${Date.now()}`;
    setScenarios(prev => [...prev, {
      id, name: `Scenario ${String.fromCharCode(65 + prev.length)}`,
      actions: [], createdAt: new Date().toISOString()
    }]);
    setActiveScenarioId(id);
  };

  const applyToReal = useCallback(() => {
    if (activeScenario.actions.length === 0) return;
    // Apply computed scenario state to the real global state
    setBaProfiles(scenarioResult.bas);
    setProjects(scenarioResult.projects);
    // Only log after mutations succeed
    addEntry({
      type: 'scenario',
      category: 'Allocation',
      title: `Áp dụng ${activeScenario.name}`,
      detail: `${activeScenario.actions.length} thay đổi đã được áp dụng vào hệ thống thực.`,
      icon: 'lightbulb',
    });
    toast.success(`Đã áp dụng ${activeScenario.name} (${activeScenario.actions.length} thay đổi)`);
  }, [activeScenario, scenarioResult, setBaProfiles, setProjects, addEntry]);

  // Comparison chart data
  const comparisonData = useMemo(() => [
    { name: 'Avg Util', before: baseMetrics.avgUtil, after: scenarioResult.metrics.avgUtil },
    { name: 'Overloaded', before: baseMetrics.overloaded, after: scenarioResult.metrics.overloaded },
    { name: 'Idle', before: baseMetrics.idle, after: scenarioResult.metrics.idle },
    { name: 'Optimal', before: baseMetrics.optimal, after: scenarioResult.metrics.optimal },
  ], [baseMetrics, scenarioResult.metrics]);

  // BA impact comparison
  const baImpact = useMemo(() => {
    return activeScenario.actions.map(action => {
      const ba = baProfiles.find(b => b.id === action.baId);
      const newBa = scenarioResult.bas.find(b => b.id === action.baId);
      if (!ba || !newBa) return null;
      return {
        name: ba.name.split(' ').slice(-2).join(' '),
        beforeUtil: ba.utilizationRate,
        afterUtil: newBa.utilizationRate,
        delta: newBa.utilizationRate - ba.utilizationRate,
      };
    }).filter(Boolean) as { name: string; beforeUtil: number; afterUtil: number; delta: number }[];
  }, [activeScenario.actions, baProfiles, scenarioResult.bas]);

  const metricDelta = (before: number, after: number, inverse = false) => {
    const d = after - before;
    if (d === 0) return <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>-</span>;
    const isGood = inverse ? d < 0 : d > 0;
    return (
      <span className={`flex items-center gap-0.5 ${isGood ? 'text-emerald-500' : 'text-red-500'}`}>
        {isGood ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {d > 0 ? '+' : ''}{d}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-[22px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
            What-If Scenario Modeling
          </h1>
          <p className={`text-[13px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
            Mô phỏng kịch bản phân bổ nguồn lực & so sánh impact
          </p>
        </div>
      </div>

      {/* Scenario Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {scenarios.map(s => (
          <button
            key={s.id}
            onClick={() => setActiveScenarioId(s.id)}
            className={`px-4 py-2 rounded-xl text-[12px] transition-colors border ${
              s.id === activeScenarioId
                ? 'bg-[#006dc0] text-white border-[#006dc0]'
                : isDark ? 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
            }`}
            style={{ fontWeight: s.id === activeScenarioId ? 600 : 500 }}
          >
            <Lightbulb className="w-3.5 h-3.5 inline mr-1.5" />
            {s.name}
            {s.actions.length > 0 && (
              <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full bg-white/20">{s.actions.length}</span>
            )}
          </button>
        ))}
        <button
          onClick={addNewScenario}
          className={`px-3 py-2 rounded-xl text-[12px] border border-dashed transition-colors ${
            isDark ? 'border-gray-700 text-gray-500 hover:bg-gray-800' : 'border-gray-300 text-gray-400 hover:bg-gray-50'
          }`}
        >
          <Plus className="w-3.5 h-3.5 inline mr-1" /> Thêm
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Actions */}
        <div className={`lg:col-span-1 rounded-2xl border ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
          <div className={`px-4 py-3 border-b flex items-center justify-between ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
            <div>
              <h3 className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
                Hành động ({activeScenario.actions.length})
              </h3>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setShowAddAction(true)}
                className="px-3 py-1.5 rounded-lg text-white text-[11px]"
                style={{ background: PRIMARY, fontWeight: 600 }}
              >
                <Plus className="w-3 h-3 inline mr-1" /> Thêm
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2 max-h-[500px] overflow-y-auto">
            {activeScenario.actions.length === 0 ? (
              <div className="text-center py-10">
                <Lightbulb className={`w-10 h-10 mx-auto mb-2 ${isDark ? 'text-gray-700' : 'text-gray-200'}`} />
                <p className={`text-[12px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Thêm hành động để mô phỏng</p>
                <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-700' : 'text-gray-400'}`}>
                  Assign, remove, transfer BA giữa các dự án
                </p>
              </div>
            ) : (
              activeScenario.actions.map((action, idx) => {
                const typeConfig: Record<string, { icon: React.ElementType; color: string; label: string }> = {
                  assign: { icon: Plus, color: '#22c55e', label: 'Assign' },
                  remove: { icon: X, color: '#ef4444', label: 'Remove' },
                  transfer: { icon: ArrowLeftRight, color: '#3b82f6', label: 'Transfer' },
                  'adjust-util': { icon: BarChart3, color: '#f59e0b', label: 'Adjust' },
                };
                const cfg = typeConfig[action.type];
                const Icon = cfg.icon;
                return (
                  <motion.div
                    key={action.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`p-3 rounded-xl border ${isDark ? 'bg-gray-800/50 border-gray-700' : 'bg-gray-50 border-gray-200/50'}`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: `${cfg.color}20`, color: cfg.color }}>
                        <Icon className="w-3 h-3" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: `${cfg.color}15`, color: cfg.color, fontWeight: 600 }}>
                            {cfg.label}
                          </span>
                          <span className={`text-[9px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>#{idx + 1}</span>
                        </div>
                        <p className={`text-[11px] mt-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                          {action.description}
                        </p>
                      </div>
                      <button onClick={() => removeAction(action.id)}
                        className={`p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>

          {/* Apply button */}
          {activeScenario.actions.length > 0 && (
            <div className={`px-4 py-3 border-t ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
              <button onClick={applyToReal}
                className="w-full px-4 py-2.5 rounded-xl text-white text-[12px] flex items-center justify-center gap-2"
                style={{ background: PRIMARY, fontWeight: 600 }}>
                <Zap className="w-4 h-4" /> Áp dụng vào hệ thống thực
              </button>
            </div>
          )}
        </div>

        {/* Right: Impact Analysis */}
        <div className="lg:col-span-2 space-y-4">
          {/* Before vs After KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Avg Utilization', before: `${baseMetrics.avgUtil}%`, after: `${scenarioResult.metrics.avgUtil}%`, delta: metricDelta(baseMetrics.avgUtil, scenarioResult.metrics.avgUtil) },
              { label: 'Overloaded BAs', before: baseMetrics.overloaded, after: scenarioResult.metrics.overloaded, delta: metricDelta(baseMetrics.overloaded, scenarioResult.metrics.overloaded, true) },
              { label: 'Idle BAs', before: baseMetrics.idle, after: scenarioResult.metrics.idle, delta: metricDelta(baseMetrics.idle, scenarioResult.metrics.idle, true) },
              { label: 'Optimal Zone', before: baseMetrics.optimal, after: scenarioResult.metrics.optimal, delta: metricDelta(baseMetrics.optimal, scenarioResult.metrics.optimal) },
            ].map((kpi, i) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`rounded-2xl border p-4 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}
              >
                <p className={`text-[10px] mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{kpi.label}</p>
                <div className="flex items-end gap-2">
                  <div>
                    <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Hiện tại</p>
                    <p className={`text-[18px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>{kpi.before}</p>
                  </div>
                  <ArrowRight className={`w-4 h-4 mb-1 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                  <div>
                    <p className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Scenario</p>
                    <p className={`text-[18px] ${isDark ? 'text-gray-100' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>{kpi.after}</p>
                  </div>
                  <div className="text-[11px] mb-1" style={{ fontWeight: 600 }}>{kpi.delta}</div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Comparison Chart */}
          <div className={`rounded-2xl border p-5 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
            <h3 className={`text-[14px] mb-4 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
              So sánh Before / After
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={comparisonData}>
                <CartesianGrid key="cg" strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f3f4f6'} />
                <XAxis key="xa" dataKey="name" tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }} />
                <YAxis key="ya" tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }} />
                <Tooltip key="tt" />
                <Legend key="lg" />
                <Bar key="b1" dataKey="before" name="Hiện tại" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar key="b2" dataKey="after" name="Scenario" fill={PRIMARY} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* BA Impact Table */}
          {baImpact.length > 0 && (
            <div className={`rounded-2xl border ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'}`}>
              <div className={`px-5 py-3 border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                <h3 className={`text-[14px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>
                  BA Impact Detail
                </h3>
              </div>
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {baImpact.map((ba, i) => (
                  <div key={`${ba.name}-${i}`} className="px-5 py-3 flex items-center gap-4">
                    <span className={`text-[12px] flex-1 ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>
                      {ba.name}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className={`text-[12px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{ba.beforeUtil}%</span>
                      <ArrowRight className={`w-3 h-3 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                      <span className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 700 }}>{ba.afterUtil}%</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded ${
                        ba.delta > 0 ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' :
                        ba.delta < 0 ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' :
                        isDark ? 'bg-gray-800 text-gray-500' : 'bg-gray-100 text-gray-500'
                      }`} style={{ fontWeight: 600 }}>
                        {ba.delta > 0 ? '+' : ''}{ba.delta}%
                      </span>
                      {/* Util bar */}
                      <div className="w-20 h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                        <div className="h-full rounded-full transition-all"
                          style={{
                            width: `${ba.afterUtil}%`,
                            background: ba.afterUtil > 85 ? '#ef4444' : ba.afterUtil > 70 ? '#f59e0b' : '#22c55e'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Action Modal */}
      <AnimatePresence>
        {showAddAction && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            onClick={() => setShowAddAction(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className={`w-[480px] max-w-full rounded-2xl shadow-2xl border ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}
              onClick={e => e.stopPropagation()}
            >
              <div className={`px-5 py-4 border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                <div className="flex items-center justify-between">
                  <h3 className={`text-[15px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>
                    Thêm hành động
                  </h3>
                  <button onClick={() => setShowAddAction(false)} className={isDark ? 'text-gray-500' : 'text-gray-400'}>
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {/* Action type */}
                <div>
                  <label className={`text-[11px] mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>Loại hành động</label>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { value: 'assign', label: 'Assign BA', icon: Plus },
                      { value: 'remove', label: 'Remove BA', icon: X },
                      { value: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
                      { value: 'adjust-util', label: 'Adjust Util', icon: BarChart3 },
                    ].map(t => (
                      <button
                        key={t.value}
                        onClick={() => setActionType(t.value as ScenarioAction['type'])}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] border transition-colors ${
                          actionType === t.value
                            ? 'bg-[#006dc0] text-white border-[#006dc0]'
                            : isDark ? 'bg-gray-800 text-gray-400 border-gray-700' : 'bg-gray-50 text-gray-500 border-gray-200'
                        }`}
                        style={{ fontWeight: actionType === t.value ? 600 : 500 }}
                      >
                        <t.icon className="w-3 h-3" /> {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* BA Select */}
                <div>
                  <label className={`text-[11px] mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>Chọn BA</label>
                  <select
                    value={selectedBA}
                    onChange={e => setSelectedBA(e.target.value)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-[12px] ${
                      isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-700'
                    }`}
                  >
                    <option value="">-- Chọn BA --</option>
                    {baProfiles.filter(b => !b.onLeave).map(ba => (
                      <option key={ba.id} value={ba.id}>
                        {ba.name} ({ba.seniority}, {ba.utilizationRate}%)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Project Select */}
                {(actionType === 'assign' || actionType === 'remove' || actionType === 'transfer') && (
                  <div>
                    <label className={`text-[11px] mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>
                      {actionType === 'remove' ? 'Dự án cần remove' : 'Dự án'}
                    </label>
                    <select
                      value={selectedProject}
                      onChange={e => setSelectedProject(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-[12px] ${
                        isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-700'
                      }`}
                    >
                      <option value="">-- Chọn dự án --</option>
                      {projects.filter(p => p.status !== 'Completed').map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Target project for transfer */}
                {actionType === 'transfer' && (
                  <div>
                    <label className={`text-[11px] mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>
                      Dự án đích
                    </label>
                    <select
                      value={targetProject}
                      onChange={e => setTargetProject(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border text-[12px] ${
                        isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-700'
                      }`}
                    >
                      <option value="">-- Chọn dự án đích --</option>
                      {projects.filter(p => p.status !== 'Completed' && p.id !== selectedProject).map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Util slider */}
                {actionType === 'adjust-util' && (
                  <div>
                    <label className={`text-[11px] mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`} style={{ fontWeight: 600 }}>
                      Utilization mới: <span style={{ color: PRIMARY }}>{newUtil}%</span>
                    </label>
                    <input
                      type="range" min={0} max={100} value={newUtil}
                      onChange={e => setNewUtil(Number(e.target.value))}
                      className="w-full accent-[#006dc0]"
                    />
                  </div>
                )}
              </div>

              <div className={`px-5 py-4 border-t flex justify-end gap-2 ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                <button onClick={() => setShowAddAction(false)}
                  className={`px-4 py-2 rounded-xl text-[12px] ${isDark ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-600'}`}
                  style={{ fontWeight: 500 }}>
                  Hủy
                </button>
                <button onClick={addAction}
                  disabled={!selectedBA}
                  className="px-4 py-2 rounded-xl text-white text-[12px] disabled:opacity-50"
                  style={{ background: PRIMARY, fontWeight: 600 }}>
                  <Plus className="w-3 h-3 inline mr-1" /> Thêm hành động
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
