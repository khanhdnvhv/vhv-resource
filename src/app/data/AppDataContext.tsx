import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import {
  baProfiles as defaultBAs,
  projects as defaultProjects,
  conflictAlerts as defaultAlerts,
  monthlyUtilization,
  skillGrowthData,
  projectROIData,
} from './mock-data';
import type { BAProfile, Project, ConflictAlert, Skill } from './mock-data';

// ─── Types ──────────────────────────────────────────────────
export interface SkillCatalogItem { name: string; category: Skill['category']; description: string; }
export interface DomainCatalogItem { name: string; description: string; icon: string; }
export interface SeniorityItem { name: string; color: string; desc: string; minYears: number; }
export interface RoleItem { name: string; }
export interface SystemThresholds {
  overloadPercent: number; optimalMinPercent: number; optimalMaxPercent: number;
  idlePercent: number; defaultCapacityHours: number; maxProjectsPerBA: number; minSkillLevelForAssign: number;
}
export interface GeneralInfo {
  teamName: string;
  orgName: string;
  leadName: string;
}

export interface PhaseEffortProfile {
  phase: string;
  label: string;
  min: number;
  max: number;
  color: string;
  desc: string;
}

interface AppDataContextType {
  // Core mutable data
  baProfiles: BAProfile[];
  projects: Project[];
  conflictAlerts: ConflictAlert[];

  // Catalogs & config
  skillCatalog: SkillCatalogItem[];
  domainCatalog: DomainCatalogItem[];
  seniorityList: SeniorityItem[];
  roleList: RoleItem[];
  thresholds: SystemThresholds;
  generalInfo: GeneralInfo;
  effortProfiles: PhaseEffortProfile[];

  // Derived data
  seniorityDistribution: { name: string; value: number; color: string }[];
  domainDistribution: { name: string; count: number }[];

  // Static chart data
  monthlyUtilization: typeof monthlyUtilization;
  skillGrowthData: typeof skillGrowthData;
  projectROIData: typeof projectROIData;

  // Setters
  setBaProfiles: (fn: BAProfile[] | ((prev: BAProfile[]) => BAProfile[])) => void;
  setProjects: (fn: Project[] | ((prev: Project[]) => Project[])) => void;
  setSkillCatalog: (items: SkillCatalogItem[]) => void;
  setDomainCatalog: (items: DomainCatalogItem[]) => void;
  setSeniorityList: (items: SeniorityItem[]) => void;
  setRoleList: (items: RoleItem[]) => void;
  setThresholds: (t: SystemThresholds) => void;
  setGeneralInfo: (info: GeneralInfo) => void;
  setEffortProfiles: (profiles: PhaseEffortProfile[]) => void;

  // Persistence
  resetToDefaults: () => void;
  lastSaved: string | null;
}

// ─── LocalStorage Keys ──────────────────────────────────────
const LS_BA = 'ba-hub-ba-profiles';
const LS_PROJ = 'ba-hub-projects';
const LS_SKILL_CAT = 'ba-hub-skill-catalog';
const LS_DOMAIN_CAT = 'ba-hub-domain-catalog';
const LS_SENIORITY = 'ba-hub-seniority';
const LS_ROLES = 'ba-hub-roles';
const LS_THRESHOLDS = 'ba-hub-thresholds';
const LS_GENERAL = 'ba-hub-general-info';
const LS_EFFORT_PROFILES = 'ba-hub-effort-profiles';
const LS_LAST_SAVED = 'ba-hub-last-saved';

function loadFromLS<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return fallback();
}

function saveToLS(key: string, data: unknown) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}

// ─── Initializers ───────────────────────────────────────────
function buildInitialSkillCatalog(): SkillCatalogItem[] {
  const map = new Map<string, SkillCatalogItem>();
  defaultBAs.forEach(ba => ba.skills.forEach(s => {
    if (!map.has(s.name)) map.set(s.name, { name: s.name, category: s.category, description: '' });
  }));
  ['Wireframing', 'Prototyping', 'Testing', 'Data Analytics', 'Agile/Scrum'].forEach(name => {
    if (!map.has(name)) map.set(name, { name, category: 'technical', description: '' });
  });
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function buildInitialDomainCatalog(): DomainCatalogItem[] {
  const set = new Set<string>();
  defaultBAs.forEach(ba => ba.domains.forEach(d => set.add(d)));
  defaultProjects.forEach(p => set.add(p.domain));
  return Array.from(set).sort().map(d => ({ name: d, description: '', icon: '🏢' }));
}

function buildInitialSeniority(): SeniorityItem[] {
  return [
    { name: 'Lead', color: '#06b6d4', desc: 'Dẫn dắt team, review deliverables, mentoring', minYears: 5 },
    { name: 'Senior', color: '#8b5cf6', desc: 'Tự chủ dự án, tư vấn stakeholder, coaching', minYears: 3 },
    { name: 'Mid', color: '#3b82f6', desc: 'Phân tích nghiệp vụ, viết SRS, wireframe', minYears: 1 },
    { name: 'Junior', color: '#f97316', desc: 'Hỗ trợ phân tích, learning on-the-job', minYears: 0 },
  ];
}

function buildInitialRoles(): RoleItem[] {
  return Array.from(new Set(defaultBAs.map(b => b.role))).sort().map(n => ({ name: n }));
}

const defaultThresholds: SystemThresholds = {
  overloadPercent: 85, optimalMaxPercent: 85, optimalMinPercent: 40, idlePercent: 40,
  defaultCapacityHours: 40, maxProjectsPerBA: 4, minSkillLevelForAssign: 3,
};

const defaultGeneralInfo: GeneralInfo = {
  teamName: 'VHV BA Team',
  orgName: 'Văn Hóa Việt (VHV)',
  leadName: 'Project Manager',
};

const defaultEffortProfiles: PhaseEffortProfile[] = [
  { phase: 'Analysis',    label: 'Analysis',       min: 80, max: 100, color: 'bg-blue-500',    desc: 'Elicitation, Design, Workshops' },
  { phase: 'Development', label: 'Dev Support',    min: 20, max: 30,  color: 'bg-emerald-500', desc: 'Clarify requirements, Q&A' },
  { phase: 'UAT',         label: 'UAT & Training', min: 70, max: 90,  color: 'bg-amber-500',   desc: 'Test support, Bug triage' },
  { phase: 'Handover',    label: 'Handover',       min: 60, max: 75,  color: 'bg-purple-500',  desc: 'Documentation, Knowledge transfer' },
];

// ─── Context ────────────────────────────────────────────────
const AppDataContext = createContext<AppDataContextType | null>(null);

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}

// ─── Provider ───────────────────────────────────────────────
export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [baProfiles, setBaProfiles] = useState<BAProfile[]>(() =>
    loadFromLS(LS_BA, () => JSON.parse(JSON.stringify(defaultBAs)))
  );
  const [projects, setProjects] = useState<Project[]>(() =>
    loadFromLS(LS_PROJ, () => JSON.parse(JSON.stringify(defaultProjects)))
  );
  const [skillCatalog, setSkillCatalog] = useState<SkillCatalogItem[]>(() =>
    loadFromLS(LS_SKILL_CAT, buildInitialSkillCatalog)
  );
  const [domainCatalog, setDomainCatalog] = useState<DomainCatalogItem[]>(() =>
    loadFromLS(LS_DOMAIN_CAT, buildInitialDomainCatalog)
  );
  const [seniorityList, setSeniorityList] = useState<SeniorityItem[]>(() =>
    loadFromLS(LS_SENIORITY, buildInitialSeniority)
  );
  const [roleList, setRoleList] = useState<RoleItem[]>(() =>
    loadFromLS(LS_ROLES, buildInitialRoles)
  );
  const [thresholds, setThresholds] = useState<SystemThresholds>(() =>
    loadFromLS(LS_THRESHOLDS, () => defaultThresholds)
  );
  const [generalInfo, setGeneralInfo] = useState<GeneralInfo>(() =>
    loadFromLS(LS_GENERAL, () => ({ ...defaultGeneralInfo }))
  );
  const [effortProfiles, setEffortProfiles] = useState<PhaseEffortProfile[]>(() =>
    loadFromLS(LS_EFFORT_PROFILES, () => [...defaultEffortProfiles])
  );
  const [lastSaved, setLastSaved] = useState<string | null>(() => {
    try { return localStorage.getItem(LS_LAST_SAVED); } catch { return null; }
  });

  // Auto-save to localStorage
  useEffect(() => {
    const ts = new Date().toISOString();
    saveToLS(LS_BA, baProfiles);
    saveToLS(LS_PROJ, projects);
    saveToLS(LS_SKILL_CAT, skillCatalog);
    saveToLS(LS_DOMAIN_CAT, domainCatalog);
    saveToLS(LS_SENIORITY, seniorityList);
    saveToLS(LS_ROLES, roleList);
    saveToLS(LS_THRESHOLDS, thresholds);
    saveToLS(LS_GENERAL, generalInfo);
    saveToLS(LS_EFFORT_PROFILES, effortProfiles);
    saveToLS(LS_LAST_SAVED, ts);
    setLastSaved(ts);
  }, [baProfiles, projects, skillCatalog, domainCatalog, seniorityList, roleList, thresholds, generalInfo, effortProfiles]);

  // Reset to defaults
  const resetToDefaults = useCallback(() => {
    setBaProfiles(JSON.parse(JSON.stringify(defaultBAs)));
    setProjects(JSON.parse(JSON.stringify(defaultProjects)));
    setSkillCatalog(buildInitialSkillCatalog());
    setDomainCatalog(buildInitialDomainCatalog());
    setSeniorityList(buildInitialSeniority());
    setRoleList(buildInitialRoles());
    setThresholds(defaultThresholds);
    setGeneralInfo({ ...defaultGeneralInfo });
    setEffortProfiles([...defaultEffortProfiles]);
    [LS_BA, LS_PROJ, LS_SKILL_CAT, LS_DOMAIN_CAT, LS_SENIORITY, LS_ROLES, LS_THRESHOLDS, LS_GENERAL, LS_EFFORT_PROFILES, LS_LAST_SAVED].forEach(k => {
      try { localStorage.removeItem(k); } catch {}
    });
    setLastSaved(null);
  }, []);

  // Derive conflict alerts from live BA data
  const conflictAlerts = useMemo<ConflictAlert[]>(() => {
    const alerts: ConflictAlert[] = [];
    baProfiles.forEach(ba => {
      if (ba.utilizationRate > thresholds.overloadPercent) {
        const projNames = ba.currentProjects.map(pid => projects.find(p => p.id === pid)?.name || pid);
        alerts.push({
          id: `alert-overload-${ba.id}`, baName: ba.name, baId: ba.id, type: 'overload', severity: 'high',
          message: `Utilization ${ba.utilizationRate}% vượt ngưỡng ${thresholds.overloadPercent}%. Đang tham gia ${projNames.join(', ')}.`,
          projects: projNames, date: new Date().toISOString().slice(0, 10),
        });
      } else if (ba.utilizationRate < thresholds.idlePercent && !ba.onLeave && ba.currentProjects.length === 0) {
        alerts.push({
          id: `alert-idle-${ba.id}`, baName: ba.name, baId: ba.id, type: 'idle', severity: 'medium',
          message: `Utilization ${ba.utilizationRate}% dưới ngưỡng ${thresholds.idlePercent}%. Không có dự án nào. Gợi ý assign vào dự án phù hợp.`,
          projects: [], date: new Date().toISOString().slice(0, 10),
        });
      }
    });
    // Also keep any original alerts that match still-existing BAs
    defaultAlerts.forEach(a => {
      if (baProfiles.some(b => b.id === a.baId) && !alerts.some(x => x.baId === a.baId && x.type === a.type)) {
        alerts.push(a);
      }
    });
    return alerts.sort((a, b) => (a.severity === 'high' ? -1 : 1) - (b.severity === 'high' ? -1 : 1));
  }, [baProfiles, projects, thresholds]);

  // Derive seniority distribution from live data
  const seniorityDistribution = useMemo(() => {
    return seniorityList.map(s => ({
      name: s.name,
      value: baProfiles.filter(b => b.seniority === s.name).length,
      color: s.color,
    })).filter(d => d.value > 0);
  }, [baProfiles, seniorityList]);

  // Derive domain distribution from live data
  const domainDistribution = useMemo(() => {
    const map = new Map<string, number>();
    baProfiles.forEach(ba => ba.domains.forEach(d => map.set(d, (map.get(d) || 0) + 1)));
    return Array.from(map.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }, [baProfiles]);

  // Stable setter wrappers
  const handleSetBaProfiles = useCallback((fn: BAProfile[] | ((prev: BAProfile[]) => BAProfile[])) => {
    setBaProfiles(fn);
  }, []);

  const handleSetProjects = useCallback((fn: Project[] | ((prev: Project[]) => Project[])) => {
    setProjects(fn);
  }, []);

  const value = useMemo<AppDataContextType>(() => ({
    baProfiles, projects, conflictAlerts,
    skillCatalog, domainCatalog, seniorityList, roleList, thresholds,
    generalInfo, effortProfiles,
    seniorityDistribution, domainDistribution,
    monthlyUtilization, skillGrowthData, projectROIData,
    setBaProfiles: handleSetBaProfiles,
    setProjects: handleSetProjects,
    setSkillCatalog, setDomainCatalog, setSeniorityList, setRoleList, setThresholds,
    setGeneralInfo, setEffortProfiles,
    resetToDefaults, lastSaved,
  }), [
    baProfiles, projects, conflictAlerts,
    skillCatalog, domainCatalog, seniorityList, roleList, thresholds,
    generalInfo, effortProfiles,
    seniorityDistribution, domainDistribution,
    handleSetBaProfiles, handleSetProjects,
    resetToDefaults, lastSaved,
  ]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}