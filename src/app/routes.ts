import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { LoginPage } from './pages/LoginPage';
import { Dashboard } from './pages/Dashboard';
import { SkillMatrix } from './pages/SkillMatrix';
import { WorkloadForecast } from './pages/WorkloadForecast';
import { SmartAllocation } from './pages/SmartAllocation';
import { EfficiencyDashboard } from './pages/EfficiencyDashboard';
import { GanttTimeline } from './pages/GanttTimeline';
import { BADetail } from './pages/BADetail';
import { ProjectDetail } from './pages/ProjectDetail';
import { SkillGapAnalysis } from './pages/SkillGapAnalysis';
import { WhatIfScenario } from './pages/WhatIfScenario';
import { ResourceCalendar } from './pages/ResourceCalendar';

// Match the Vite `base` so routing works under /vhv-resource/ on GitHub Pages
// and at / during local dev.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export const router = createBrowserRouter([
  { path: '/login', Component: LoginPage },
  {
    Component: RequireAuth,
    children: [
      {
        path: '/',
        Component: Layout,
        children: [
          { index: true, Component: Dashboard },
          { path: 'skill-matrix', Component: SkillMatrix },
          { path: 'workload', Component: WorkloadForecast },
          { path: 'gantt', Component: GanttTimeline },
          { path: 'allocation', Component: SmartAllocation },
          { path: 'efficiency', Component: EfficiencyDashboard },
          { path: 'skill-gap', Component: SkillGapAnalysis },
          { path: 'what-if', Component: WhatIfScenario },
          { path: 'calendar', Component: ResourceCalendar },
          { path: 'ba/:id', Component: BADetail },
          { path: 'project/:id', Component: ProjectDetail },
        ],
      },
    ],
  },
], { basename });
