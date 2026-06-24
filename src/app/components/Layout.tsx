import { NavLink, Outlet, useLocation } from 'react-router';
import {
  LayoutDashboard, Users, BarChart3, Zap, TrendingUp,
  Bell, Search, GanttChart, ChevronDown,
  Settings, LogOut, Moon, Sun, HelpCircle, User, Briefcase,
  Clock, Download, Target, Lightbulb, Calendar
} from 'lucide-react';
import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';
import { useActivityLog } from '../data/ActivityLogContext';
import { useAuth } from '../data/AuthContext';
import { MascotChat } from './MascotChat';
import { SystemSettings } from './SystemSettings';
import { ActivityLogDrawer } from './ActivityLogDrawer';
import { exportAllDataCSV } from '../data/exportUtils';
import vcmLogo from '../../assets/logo_7d764.png';

const PRIMARY = '#006dc0';
const PRIMARY_DARK = '#005a9e';
const PRIMARY_LIGHT = '#e8f4fd';

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Hub', shortLabel: 'Hub' },
  { path: '/skill-matrix', icon: Users, label: 'Năng lực', shortLabel: 'Skills' },
  { path: '/workload', icon: BarChart3, label: 'Workload', shortLabel: 'Load' },
  { path: '/gantt', icon: GanttChart, label: 'Gantt', shortLabel: 'Gantt' },
  { path: '/allocation', icon: Zap, label: 'Phân bổ', shortLabel: 'Allocate' },
  { path: '/efficiency', icon: TrendingUp, label: 'Hiệu suất', shortLabel: 'ROI' },
  { path: '/calendar', icon: Calendar, label: 'Lịch', shortLabel: 'Cal' },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Command Center',
  '/skill-matrix': 'Dynamic Skill & Capacity Matrix',
  '/workload': 'Phase-based Workload Forecasting',
  '/gantt': 'Gantt Timeline & Resource Allocation',
  '/allocation': 'Smart Allocation Engine',
  '/efficiency': 'Efficiency & Value Dashboard',
  '/skill-gap': 'Skill Gap Analysis',
  '/what-if': 'What-If Scenario Modeling',
  '/calendar': 'Resource Calendar',
};

export function Layout() {
  const location = useLocation();
  const { conflictAlerts, baProfiles, projects, lastSaved } = useAppData();
  const { isDark, toggle: toggleTheme } = useTheme();
  const { logout } = useAuth();
  const [showAlerts, setShowAlerts] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { entryCount, addEntry: addActivityEntry } = useActivityLog();
  const highAlerts = conflictAlerts.filter(a => a.severity === 'high').length;

  // Determine page title including detail pages
  const isBADetail = location.pathname.startsWith('/ba/');
  const isProjectDetail = location.pathname.startsWith('/project/');
  const detailId = isBADetail ? location.pathname.split('/ba/')[1] : isProjectDetail ? location.pathname.split('/project/')[1] : null;

  const pageTitle = useMemo(() => {
    if (isBADetail && detailId) {
      const ba = baProfiles.find(b => b.id === detailId);
      return ba ? `BA Profile — ${ba.name}` : 'BA Profile';
    }
    if (isProjectDetail && detailId) {
      const proj = projects.find(p => p.id === detailId);
      return proj ? `Project — ${proj.name}` : 'Project Detail';
    }
    return PAGE_TITLES[location.pathname] || 'BA Smart Hub';
  }, [location.pathname, isBADetail, isProjectDetail, detailId, baProfiles, projects]);

  const isHub = location.pathname === '/';

  // Search results
  const searchResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return { modules: navItems, bas: [], projects: [] };

    const modules = navItems.filter(i =>
      i.label.toLowerCase().includes(q) || (PAGE_TITLES[i.path] || '').toLowerCase().includes(q)
    );
    const bas = baProfiles.filter(b =>
      b.name.toLowerCase().includes(q) || b.role.toLowerCase().includes(q) || b.domains.some(d => d.toLowerCase().includes(q))
    ).slice(0, 5);
    const projs = projects.filter(p =>
      p.name.toLowerCase().includes(q) || p.client.toLowerCase().includes(q) || p.domain.toLowerCase().includes(q)
    ).slice(0, 5);
    return { modules, bas, projects: projs };
  }, [searchQuery, baProfiles, projects]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearch(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'h') {
        e.preventDefault();
        setShowActivityLog(prev => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setShowSettings(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowSearch(false);
        setShowAlerts(false);
        setShowProfile(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (showSearch && searchInputRef.current) searchInputRef.current.focus();
  }, [showSearch]);

  useEffect(() => {
    setShowAlerts(false);
    setShowProfile(false);
  }, [location.pathname]);

  return (
    <div className={`flex flex-col h-full transition-colors duration-300 ${isDark ? 'bg-gray-950' : 'bg-white'}`} style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* ═══ Top Navigation Bar ═══ */}
      <header className="relative z-50 shrink-0">
        <div className="h-[72px] flex items-center px-5 gap-4 shadow-md" style={{ background: isDark ? '#0a1929' : PRIMARY }}>
          {/* Brand */}
          <NavLink to="/" className="flex items-center gap-3 shrink-0 group mr-2">
            <div className="h-11 rounded-lg bg-white flex items-center justify-center px-3 shadow-md group-hover:bg-white/90 transition-all overflow-hidden">
              <img src={vcmLogo} alt="VCM Logo" className="h-7 w-auto object-contain" />
            </div>
            <div className="hidden md:block">
              <span className="text-white tracking-tight text-[16px]" style={{ fontWeight: 700 }}>BA Smart Hub</span>
              <span className="text-white/60 block -mt-0.5 text-[10px]" style={{ fontWeight: 500, letterSpacing: '0.06em' }}>VĂN HÓA VIỆT • COMMAND CENTER</span>
            </div>
          </NavLink>

          <div className="w-px h-7 bg-white/20 hidden md:block" />

          {/* Navigation tabs */}
          <nav className="flex items-center gap-0.5 flex-1 overflow-x-auto scrollbar-hide">
            {navItems.map((item) => {
              const isActive = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
              return (
                <NavLink key={item.path} to={item.path} end={item.path === '/'}>
                  <div className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] transition-all duration-200 whitespace-nowrap ${
                    isActive ? 'text-white' : 'text-white/50 hover:text-white/80 hover:bg-white/10'
                  }`} style={{ fontWeight: isActive ? 600 : 500 }}>
                    <item.icon className="w-[15px] h-[15px]" />
                    <span className="hidden lg:inline text-[13px]">{item.label}</span>
                    <span className="lg:hidden">{item.shortLabel}</span>
                    {isActive && (
                      <motion.div
                        layoutId="nav-active"
                        className="absolute inset-0 bg-white/15 rounded-lg border border-white/20"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                      />
                    )}
                  </div>
                </NavLink>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={() => setShowSearch(true)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white/60 hover:text-white hover:bg-white/15 transition-all">
              <Search className="w-3.5 h-3.5" />
              <span className="text-[11px] hidden md:inline">Tìm kiếm</span>
              <kbd className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-white/50 border border-white/10 hidden md:inline" style={{ fontWeight: 500 }}>⌘K</kbd>
            </button>

            {/* Dark mode toggle */}
            <button onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white" title={isDark ? 'Light mode' : 'Dark mode'}>
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Activity Log */}
            <button onClick={() => setShowActivityLog(true)}
              className="relative p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white" title="Activity Log (⌘H)">
              <Clock className="w-4 h-4" />
              {entryCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-cyan-500 rounded-full flex items-center justify-center text-[7px] text-white border border-white/30" style={{ fontWeight: 700 }}>{entryCount > 9 ? '9+' : entryCount}</span>
              )}
            </button>

            {/* Export Data */}
            <button onClick={() => { exportAllDataCSV(baProfiles, projects); addActivityEntry({ type: 'export', category: 'Export', title: 'Export toàn bộ dữ liệu', detail: `Xuất ${baProfiles.length} BA profiles + ${projects.length} dự án ra CSV.`, icon: 'download' }); toast.success('Export CSV thành công!'); }}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white" title="Export toàn bộ dữ liệu CSV">
              <Download className="w-4 h-4" />
            </button>

            {/* Settings gear */}
            <button onClick={() => setShowSettings(true)}
              className="p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white" title="Cài đặt hệ thống (⌘,)">
              <Settings className="w-4 h-4" />
            </button>

            {/* Notifications */}
            <div className="relative">
              <button onClick={() => { setShowAlerts(!showAlerts); setShowProfile(false); }}
                className="relative p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white">
                <Bell className="w-4 h-4" />
                {highAlerts > 0 && (
                  <>
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white" />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-400 rounded-full animate-ping" />
                  </>
                )}
              </button>
              <AnimatePresence>
                {showAlerts && (
                  <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className={`absolute right-0 top-11 w-[380px] rounded-2xl shadow-2xl border overflow-hidden z-[200] ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
                    <div className={`p-3.5 border-b flex items-center justify-between ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                      <span className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Thông báo</span>
                      <span className="text-[10px] text-red-500 px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-900/30" style={{ fontWeight: 600 }}>{highAlerts} critical</span>
                    </div>
                    <div className="max-h-[360px] overflow-y-auto">
                      {conflictAlerts.map((alert) => (
                        <div key={alert.id} className={`p-3 border-b transition-colors cursor-pointer ${isDark ? 'border-gray-800 hover:bg-gray-800/50' : 'border-gray-50 hover:bg-gray-50/50'}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${alert.severity === 'high' ? 'bg-red-500' : alert.severity === 'medium' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                            <span className={`text-[12px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 600 }}>{alert.baName}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded ml-auto ${
                              alert.type === 'overload' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' : alert.type === 'conflict' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                            }`} style={{ fontWeight: 600 }}>
                              {alert.type === 'overload' ? 'Quá tải' : alert.type === 'conflict' ? 'Xung đột' : 'Nhàn rỗi'}
                            </span>
                          </div>
                          <p className={`text-[11px] leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{alert.message}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile */}
            <div className="relative">
              <button onClick={() => { setShowProfile(!showProfile); setShowAlerts(false); }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors">
                <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[10px] shadow-sm" style={{ color: PRIMARY, fontWeight: 800 }}>PM</div>
                <ChevronDown className="w-3 h-3 text-white/50" />
              </button>
              <AnimatePresence>
                {showProfile && (
                  <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className={`absolute right-0 top-11 w-[220px] rounded-2xl shadow-2xl border overflow-hidden z-[200] ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
                    <div className={`p-3 border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                      <p className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-800'}`} style={{ fontWeight: 700 }}>Leader VHV</p>
                      <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>leadervhv &bull; VHV</p>
                    </div>
                    <div className="p-1.5">
                      <button onClick={() => { setShowSettings(true); setShowProfile(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${isDark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-50'}`} style={{ fontWeight: 500 }}>
                        <Settings className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} /> Cài đặt hệ thống
                      </button>
                      <button onClick={() => { toggleTheme(); setShowProfile(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${isDark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-50'}`} style={{ fontWeight: 500 }}>
                        {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-gray-400" />}
                        {isDark ? 'Light mode' : 'Dark mode'}
                      </button>
                      <button className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] transition-colors ${isDark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-50'}`} style={{ fontWeight: 500 }}>
                        <HelpCircle className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} /> Trợ giúp
                      </button>
                      <div className={`border-t mt-1 pt-1 ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                        <button onClick={logout} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" style={{ fontWeight: 500 }}>
                          <LogOut className="w-3.5 h-3.5" /> Đăng xuất
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Sub-header breadcrumb */}
        {!isHub && (
          <div className={`h-[40px] border-b flex items-center px-6 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200/80'}`}>
            <div className="flex items-center gap-2 text-[12px]">
              <NavLink to="/" className="hover:opacity-80 transition-opacity" style={{ color: PRIMARY, fontWeight: 500 }}>Hub</NavLink>
              <span className={isDark ? 'text-gray-600' : 'text-gray-300'}>/</span>
              <span className={isDark ? 'text-gray-300' : 'text-gray-700'} style={{ fontWeight: 600 }}>{pageTitle}</span>
            </div>
            <div className={`ml-auto flex items-center gap-2 text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
              {lastSaved && (
                <>
                  <span className={`hidden sm:inline ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Đã lưu</span>
                  <span className="w-1 h-1 rounded-full bg-gray-300 hidden sm:block" />
                </>
              )}
              <span className="hidden sm:inline">07/03/2026</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-emerald-600" style={{ fontWeight: 500 }}>Hệ thống hoạt động</span>
            </div>
          </div>
        )}
      </header>

      {/* ═══ Search Overlay (Enhanced) ═══ */}
      <AnimatePresence>
        {showSearch && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-start justify-center pt-[15vh]"
            onClick={() => { setShowSearch(false); setSearchQuery(''); }}>
            <motion.div initial={{ opacity: 0, y: -20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -20, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`w-[560px] max-w-[90vw] rounded-2xl shadow-2xl border overflow-hidden ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}
              onClick={(e) => e.stopPropagation()}>
              <div className={`flex items-center gap-3 px-4 py-3 border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                <Search className={`w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                <input ref={searchInputRef} type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm BA, dự án, module..."
                  className={`flex-1 outline-none text-[14px] bg-transparent ${isDark ? 'placeholder:text-gray-600 text-gray-200' : 'placeholder:text-gray-400 text-gray-800'}`} />
                <kbd className={`text-[10px] px-2 py-1 rounded border ${isDark ? 'bg-gray-800 text-gray-500 border-gray-700' : 'bg-gray-100 text-gray-400 border-gray-200'}`} style={{ fontWeight: 500 }}>ESC</kbd>
              </div>
              <div className="p-2 max-h-[400px] overflow-y-auto">
                {/* Modules */}
                {searchResults.modules.length > 0 && (
                  <>
                    <p className={`text-[10px] px-3 py-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>MODULES</p>
                    {searchResults.modules.map((item) => (
                      <NavLink key={item.path} to={item.path} onClick={() => { setShowSearch(false); setSearchQuery(''); }}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: isDark ? '#1e3a5f' : PRIMARY_LIGHT }}>
                          <item.icon className="w-4 h-4" style={{ color: PRIMARY }} />
                        </div>
                        <div>
                          <p className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{item.label}</p>
                          <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{PAGE_TITLES[item.path]}</p>
                        </div>
                      </NavLink>
                    ))}
                  </>
                )}

                {/* BA results */}
                {searchResults.bas.length > 0 && (
                  <>
                    <p className={`text-[10px] px-3 py-2 mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>BA PROFILES</p>
                    {searchResults.bas.map((ba) => (
                      <NavLink key={ba.id} to={`/ba/${ba.id}`} onClick={() => { setShowSearch(false); setSearchQuery(''); }}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-[11px]"
                          style={{ background: ba.avatar, fontWeight: 600 }}>
                          {ba.name.split(' ').pop()?.[0]}
                        </div>
                        <div className="flex-1">
                          <p className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{ba.name}</p>
                          <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{ba.role} &bull; {ba.seniority} &bull; {ba.utilizationRate}% util</p>
                        </div>
                        <User className={`w-3.5 h-3.5 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                      </NavLink>
                    ))}
                  </>
                )}

                {/* Project results */}
                {searchResults.projects.length > 0 && (
                  <>
                    <p className={`text-[10px] px-3 py-2 mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} style={{ fontWeight: 600 }}>PROJECTS</p>
                    {searchResults.projects.map((proj) => (
                      <NavLink key={proj.id} to={`/project/${proj.id}`} onClick={() => { setShowSearch(false); setSearchQuery(''); }}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}>
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: isDark ? '#1e3a5f' : PRIMARY_LIGHT }}>
                          <Briefcase className="w-4 h-4" style={{ color: PRIMARY }} />
                        </div>
                        <div className="flex-1">
                          <p className={`text-[13px] ${isDark ? 'text-gray-200' : 'text-gray-700'}`} style={{ fontWeight: 600 }}>{proj.name}</p>
                          <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{proj.client} &bull; {proj.domain} &bull; {proj.status}</p>
                        </div>
                        <Briefcase className={`w-3.5 h-3.5 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                      </NavLink>
                    ))}
                  </>
                )}

                {/* Empty state */}
                {searchQuery && searchResults.modules.length === 0 && searchResults.bas.length === 0 && searchResults.projects.length === 0 && (
                  <div className="py-8 text-center">
                    <Search className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-700' : 'text-gray-200'}`} />
                    <p className={`text-[13px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Không tìm thấy kết quả cho &ldquo;{searchQuery}&rdquo;</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ Content Area ═══ */}
      <main className={`flex-1 overflow-auto transition-colors duration-300 ${isDark ? 'bg-gray-950' : 'bg-[#f7f9fc]'}`}>
        <div className={isHub ? '' : 'p-6'}>
          <Outlet />
        </div>
      </main>

      {/* ═══ Mascot Chat ═══ */}
      <MascotChat />

      {/* ═══ System Settings ═══ */}
      <AnimatePresence>
        {showSettings && <SystemSettings isOpen={showSettings} onClose={() => setShowSettings(false)} />}
      </AnimatePresence>

      {/* ═══ Activity Log Drawer ═══ */}
      <ActivityLogDrawer isOpen={showActivityLog} onClose={() => setShowActivityLog(false)} />
    </div>
  );
}