// ==================== BA PROFILES ====================
export interface Skill {
  name: string;
  level: number; // 1-5
  category: 'technical' | 'domain' | 'soft';
}

export interface BAProfile {
  id: string;
  name: string;
  avatar: string;
  role: string;
  seniority: 'Junior' | 'Mid' | 'Senior' | 'Lead';
  skills: Skill[];
  domains: string[];
  utilizationRate: number;
  currentProjects: string[];
  netCapacity: number; // hours per week available
  totalCapacity: number; // 40 hours
  onLeave: boolean;
  joinDate: string;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  domain: string;
  status: 'Planning' | 'In Progress' | 'UAT' | 'Completed' | 'On Hold';
  startDate: string;
  endDate: string;
  currentPhase: 'Analysis' | 'Development' | 'UAT' | 'Handover';
  assignedBAs: string[];
  requiredSkills: string[];
  phases: ProjectPhase[];
  bugsReduced: number;
  roi: number;
}

export interface ProjectPhase {
  name: string;
  startDate: string;
  endDate: string;
  workloadPercent: number;
  status: 'Completed' | 'Active' | 'Upcoming';
}

export interface AllocationSuggestion {
  baId: string;
  baName: string;
  matchScore: number;
  reasons: string[];
  currentWorkload: number;
  availableFrom: string;
}

export interface ConflictAlert {
  id: string;
  baName: string;
  baId: string;
  type: 'overload' | 'conflict' | 'idle';
  severity: 'high' | 'medium' | 'low';
  message: string;
  projects: string[];
  date: string;
}

// ==================== MOCK DATA ====================

const avatarColors = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7',
  '#14b8a6', '#84cc16', '#e11d48', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#4f46e5'];

export const baProfiles: BAProfile[] = [
  {
    id: 'ba-01', name: 'Nguyen Van An', avatar: avatarColors[0], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'BPMN', level: 4, category: 'technical' },
      { name: 'UML', level: 4, category: 'technical' },
      { name: 'Jira', level: 5, category: 'technical' },
      { name: 'Stakeholder Mgmt', level: 5, category: 'soft' },
    ],
    domains: ['Healthcare', 'Finance'],
    utilizationRate: 92,
    currentProjects: ['proj-01', 'proj-03'],
    netCapacity: 3, totalCapacity: 40, onLeave: false, joinDate: '2020-03-15'
  },
  {
    id: 'ba-02', name: 'Tran Thi Bich', avatar: avatarColors[1], role: 'Lead BA',
    seniority: 'Lead',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'BPMN', level: 5, category: 'technical' },
      { name: 'Power BI', level: 4, category: 'technical' },
      { name: 'API Design', level: 4, category: 'technical' },
      { name: 'Leadership', level: 5, category: 'soft' },
    ],
    domains: ['E-commerce', 'Logistics'],
    utilizationRate: 88,
    currentProjects: ['proj-02'],
    netCapacity: 5, totalCapacity: 40, onLeave: false, joinDate: '2019-06-01'
  },
  {
    id: 'ba-03', name: 'Le Hoang Cuong', avatar: avatarColors[2], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'SQL', level: 3, category: 'technical' },
      { name: 'UML', level: 4, category: 'technical' },
      { name: 'Figma', level: 3, category: 'technical' },
      { name: 'Communication', level: 4, category: 'soft' },
    ],
    domains: ['Healthcare', 'Insurance'],
    utilizationRate: 45,
    currentProjects: ['proj-01'],
    netCapacity: 22, totalCapacity: 40, onLeave: false, joinDate: '2021-09-10'
  },
  {
    id: 'ba-04', name: 'Pham Duc Dung', avatar: avatarColors[3], role: 'Junior BA',
    seniority: 'Junior',
    skills: [
      { name: 'SQL', level: 2, category: 'technical' },
      { name: 'Excel', level: 4, category: 'technical' },
      { name: 'Jira', level: 3, category: 'technical' },
    ],
    domains: ['Retail'],
    utilizationRate: 30,
    currentProjects: [],
    netCapacity: 28, totalCapacity: 40, onLeave: false, joinDate: '2024-01-15'
  },
  {
    id: 'ba-05', name: 'Vo Thi Em', avatar: avatarColors[4], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'BPMN', level: 5, category: 'technical' },
      { name: 'SQL', level: 4, category: 'technical' },
      { name: 'Confluence', level: 5, category: 'technical' },
      { name: 'API Design', level: 5, category: 'technical' },
      { name: 'Negotiation', level: 4, category: 'soft' },
    ],
    domains: ['Finance', 'Banking'],
    utilizationRate: 95,
    currentProjects: ['proj-04', 'proj-05'],
    netCapacity: 2, totalCapacity: 40, onLeave: false, joinDate: '2020-11-01'
  },
  {
    id: 'ba-06', name: 'Hoang Van Phuc', avatar: avatarColors[5], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'UML', level: 3, category: 'technical' },
      { name: 'BPMN', level: 3, category: 'technical' },
      { name: 'Figma', level: 4, category: 'technical' },
      { name: 'User Research', level: 4, category: 'soft' },
    ],
    domains: ['E-commerce', 'EdTech'],
    utilizationRate: 65,
    currentProjects: ['proj-02'],
    netCapacity: 14, totalCapacity: 40, onLeave: false, joinDate: '2022-04-20'
  },
  {
    id: 'ba-07', name: 'Nguyen Thi Giang', avatar: avatarColors[6], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'Power BI', level: 5, category: 'technical' },
      { name: 'BPMN', level: 4, category: 'technical' },
      { name: 'Data Modeling', level: 5, category: 'technical' },
    ],
    domains: ['Finance', 'Insurance'],
    utilizationRate: 78,
    currentProjects: ['proj-03'],
    netCapacity: 9, totalCapacity: 40, onLeave: false, joinDate: '2021-01-10'
  },
  {
    id: 'ba-08', name: 'Do Van Hieu', avatar: avatarColors[7], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'SQL', level: 4, category: 'technical' },
      { name: 'API Design', level: 3, category: 'technical' },
      { name: 'Jira', level: 4, category: 'technical' },
    ],
    domains: ['Healthcare', 'Pharma'],
    utilizationRate: 55,
    currentProjects: ['proj-05'],
    netCapacity: 18, totalCapacity: 40, onLeave: false, joinDate: '2022-07-15'
  },
  {
    id: 'ba-09', name: 'Bui Thi Inh', avatar: avatarColors[8], role: 'Junior BA',
    seniority: 'Junior',
    skills: [
      { name: 'Excel', level: 3, category: 'technical' },
      { name: 'SQL', level: 2, category: 'technical' },
      { name: 'Figma', level: 3, category: 'technical' },
    ],
    domains: ['Retail', 'E-commerce'],
    utilizationRate: 20,
    currentProjects: [],
    netCapacity: 32, totalCapacity: 40, onLeave: true, joinDate: '2024-06-01'
  },
  {
    id: 'ba-10', name: 'Truong Van Kien', avatar: avatarColors[9], role: 'Lead BA',
    seniority: 'Lead',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'BPMN', level: 5, category: 'technical' },
      { name: 'UML', level: 5, category: 'technical' },
      { name: 'Power BI', level: 4, category: 'technical' },
      { name: 'Stakeholder Mgmt', level: 5, category: 'soft' },
      { name: 'Leadership', level: 5, category: 'soft' },
    ],
    domains: ['Banking', 'Finance', 'Insurance'],
    utilizationRate: 85,
    currentProjects: ['proj-04'],
    netCapacity: 6, totalCapacity: 40, onLeave: false, joinDate: '2018-02-01'
  },
  {
    id: 'ba-11', name: 'Ly Thi Lien', avatar: avatarColors[10], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'BPMN', level: 4, category: 'technical' },
      { name: 'Confluence', level: 4, category: 'technical' },
      { name: 'User Research', level: 5, category: 'soft' },
    ],
    domains: ['Healthcare', 'EdTech'],
    utilizationRate: 72,
    currentProjects: ['proj-01'],
    netCapacity: 11, totalCapacity: 40, onLeave: false, joinDate: '2022-11-01'
  },
  {
    id: 'ba-12', name: 'Ngo Van Minh', avatar: avatarColors[11], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'API Design', level: 5, category: 'technical' },
      { name: 'BPMN', level: 4, category: 'technical' },
      { name: 'Negotiation', level: 5, category: 'soft' },
    ],
    domains: ['Logistics', 'Supply Chain'],
    utilizationRate: 82,
    currentProjects: ['proj-06'],
    netCapacity: 7, totalCapacity: 40, onLeave: false, joinDate: '2020-08-15'
  },
  {
    id: 'ba-13', name: 'Dang Thi Nhu', avatar: avatarColors[12], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'UML', level: 4, category: 'technical' },
      { name: 'Figma', level: 5, category: 'technical' },
      { name: 'SQL', level: 3, category: 'technical' },
    ],
    domains: ['E-commerce', 'Retail'],
    utilizationRate: 60,
    currentProjects: ['proj-06'],
    netCapacity: 16, totalCapacity: 40, onLeave: false, joinDate: '2023-02-01'
  },
  {
    id: 'ba-14', name: 'Cao Van Oanh', avatar: avatarColors[13], role: 'Junior BA',
    seniority: 'Junior',
    skills: [
      { name: 'Jira', level: 3, category: 'technical' },
      { name: 'Excel', level: 4, category: 'technical' },
      { name: 'Communication', level: 3, category: 'soft' },
    ],
    domains: ['Retail'],
    utilizationRate: 40,
    currentProjects: ['proj-02'],
    netCapacity: 24, totalCapacity: 40, onLeave: false, joinDate: '2024-09-01'
  },
  {
    id: 'ba-15', name: 'Phan Thi Phuong', avatar: avatarColors[14], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'BPMN', level: 5, category: 'technical' },
      { name: 'SQL', level: 4, category: 'technical' },
      { name: 'Power BI', level: 4, category: 'technical' },
      { name: 'Data Modeling', level: 4, category: 'technical' },
    ],
    domains: ['Insurance', 'Finance'],
    utilizationRate: 75,
    currentProjects: ['proj-03', 'proj-05'],
    netCapacity: 10, totalCapacity: 40, onLeave: false, joinDate: '2021-05-10'
  },
  {
    id: 'ba-16', name: 'Vu Van Quang', avatar: avatarColors[15], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'SQL', level: 4, category: 'technical' },
      { name: 'UML', level: 3, category: 'technical' },
      { name: 'API Design', level: 4, category: 'technical' },
    ],
    domains: ['Healthcare', 'Pharma'],
    utilizationRate: 50,
    currentProjects: ['proj-01'],
    netCapacity: 20, totalCapacity: 40, onLeave: false, joinDate: '2023-06-15'
  },
  {
    id: 'ba-17', name: 'Dinh Thi Ren', avatar: avatarColors[16], role: 'Lead BA',
    seniority: 'Lead',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'BPMN', level: 5, category: 'technical' },
      { name: 'Power BI', level: 5, category: 'technical' },
      { name: 'Leadership', level: 5, category: 'soft' },
      { name: 'Stakeholder Mgmt', level: 5, category: 'soft' },
    ],
    domains: ['Banking', 'Finance', 'E-commerce'],
    utilizationRate: 90,
    currentProjects: ['proj-04', 'proj-06'],
    netCapacity: 4, totalCapacity: 40, onLeave: false, joinDate: '2019-01-15'
  },
  {
    id: 'ba-18', name: 'Mai Van Son', avatar: avatarColors[17], role: 'Mid BA',
    seniority: 'Mid',
    skills: [
      { name: 'Confluence', level: 4, category: 'technical' },
      { name: 'BPMN', level: 3, category: 'technical' },
      { name: 'Figma', level: 4, category: 'technical' },
    ],
    domains: ['EdTech', 'SaaS'],
    utilizationRate: 35,
    currentProjects: [],
    netCapacity: 26, totalCapacity: 40, onLeave: false, joinDate: '2023-10-01'
  },
  {
    id: 'ba-19', name: 'Le Thi Thao', avatar: avatarColors[18], role: 'Senior BA',
    seniority: 'Senior',
    skills: [
      { name: 'SQL', level: 5, category: 'technical' },
      { name: 'BPMN', level: 4, category: 'technical' },
      { name: 'API Design', level: 4, category: 'technical' },
      { name: 'User Research', level: 5, category: 'soft' },
    ],
    domains: ['Healthcare', 'Pharma', 'Insurance'],
    utilizationRate: 70,
    currentProjects: ['proj-05'],
    netCapacity: 12, totalCapacity: 40, onLeave: false, joinDate: '2021-03-01'
  },
  {
    id: 'ba-20', name: 'Tran Van Uyen', avatar: avatarColors[19], role: 'Junior BA',
    seniority: 'Junior',
    skills: [
      { name: 'Excel', level: 3, category: 'technical' },
      { name: 'Jira', level: 2, category: 'technical' },
      { name: 'SQL', level: 2, category: 'technical' },
    ],
    domains: ['Retail'],
    utilizationRate: 25,
    currentProjects: [],
    netCapacity: 30, totalCapacity: 40, onLeave: false, joinDate: '2025-01-10'
  },
];

export const projects: Project[] = [
  {
    id: 'proj-01', name: 'MedDental CRM', client: 'MedDental Corp', domain: 'Healthcare',
    status: 'In Progress', startDate: '2025-11-01', endDate: '2026-06-30',
    currentPhase: 'Development',
    assignedBAs: ['ba-01', 'ba-03', 'ba-11', 'ba-16'],
    requiredSkills: ['SQL', 'BPMN', 'UML'],
    phases: [
      { name: 'Analysis', startDate: '2025-11-01', endDate: '2026-01-15', workloadPercent: 90, status: 'Completed' },
      { name: 'Development', startDate: '2026-01-16', endDate: '2026-04-30', workloadPercent: 25, status: 'Active' },
      { name: 'UAT', startDate: '2026-05-01', endDate: '2026-06-15', workloadPercent: 80, status: 'Upcoming' },
      { name: 'Handover', startDate: '2026-06-16', endDate: '2026-06-30', workloadPercent: 70, status: 'Upcoming' },
    ],
    bugsReduced: 34, roi: 145
  },
  {
    id: 'proj-02', name: 'ShopEase Platform', client: 'ShopEase Ltd', domain: 'E-commerce',
    status: 'In Progress', startDate: '2026-01-10', endDate: '2026-08-31',
    currentPhase: 'Analysis',
    assignedBAs: ['ba-02', 'ba-06', 'ba-14'],
    requiredSkills: ['BPMN', 'API Design', 'Figma'],
    phases: [
      { name: 'Analysis', startDate: '2026-01-10', endDate: '2026-03-31', workloadPercent: 85, status: 'Active' },
      { name: 'Development', startDate: '2026-04-01', endDate: '2026-07-15', workloadPercent: 20, status: 'Upcoming' },
      { name: 'UAT', startDate: '2026-07-16', endDate: '2026-08-20', workloadPercent: 75, status: 'Upcoming' },
      { name: 'Handover', startDate: '2026-08-21', endDate: '2026-08-31', workloadPercent: 65, status: 'Upcoming' },
    ],
    bugsReduced: 12, roi: 120
  },
  {
    id: 'proj-03', name: 'InsureFlow Digital', client: 'VietInsure', domain: 'Insurance',
    status: 'UAT', startDate: '2025-08-01', endDate: '2026-03-31',
    currentPhase: 'UAT',
    assignedBAs: ['ba-01', 'ba-07', 'ba-15'],
    requiredSkills: ['SQL', 'Power BI', 'Data Modeling'],
    phases: [
      { name: 'Analysis', startDate: '2025-08-01', endDate: '2025-10-31', workloadPercent: 95, status: 'Completed' },
      { name: 'Development', startDate: '2025-11-01', endDate: '2026-01-31', workloadPercent: 30, status: 'Completed' },
      { name: 'UAT', startDate: '2026-02-01', endDate: '2026-03-15', workloadPercent: 85, status: 'Active' },
      { name: 'Handover', startDate: '2026-03-16', endDate: '2026-03-31', workloadPercent: 75, status: 'Upcoming' },
    ],
    bugsReduced: 52, roi: 180
  },
  {
    id: 'proj-04', name: 'SmartBank Core', client: 'VietBank', domain: 'Banking',
    status: 'In Progress', startDate: '2025-12-01', endDate: '2026-09-30',
    currentPhase: 'Analysis',
    assignedBAs: ['ba-05', 'ba-10', 'ba-17'],
    requiredSkills: ['SQL', 'BPMN', 'API Design'],
    phases: [
      { name: 'Analysis', startDate: '2025-12-01', endDate: '2026-03-31', workloadPercent: 100, status: 'Active' },
      { name: 'Development', startDate: '2026-04-01', endDate: '2026-07-31', workloadPercent: 25, status: 'Upcoming' },
      { name: 'UAT', startDate: '2026-08-01', endDate: '2026-09-15', workloadPercent: 90, status: 'Upcoming' },
      { name: 'Handover', startDate: '2026-09-16', endDate: '2026-09-30', workloadPercent: 70, status: 'Upcoming' },
    ],
    bugsReduced: 8, roi: 95
  },
  {
    id: 'proj-05', name: 'PharmaCare System', client: 'PharmaCo', domain: 'Pharma',
    status: 'In Progress', startDate: '2026-01-05', endDate: '2026-07-31',
    currentPhase: 'Analysis',
    assignedBAs: ['ba-05', 'ba-08', 'ba-15', 'ba-19'],
    requiredSkills: ['SQL', 'BPMN', 'Confluence'],
    phases: [
      { name: 'Analysis', startDate: '2026-01-05', endDate: '2026-03-15', workloadPercent: 80, status: 'Active' },
      { name: 'Development', startDate: '2026-03-16', endDate: '2026-06-15', workloadPercent: 20, status: 'Upcoming' },
      { name: 'UAT', startDate: '2026-06-16', endDate: '2026-07-20', workloadPercent: 75, status: 'Upcoming' },
      { name: 'Handover', startDate: '2026-07-21', endDate: '2026-07-31', workloadPercent: 60, status: 'Upcoming' },
    ],
    bugsReduced: 5, roi: 88
  },
  {
    id: 'proj-06', name: 'LogiTrack Hub', client: 'VietLogistics', domain: 'Logistics',
    status: 'In Progress', startDate: '2025-10-15', endDate: '2026-05-31',
    currentPhase: 'Development',
    assignedBAs: ['ba-12', 'ba-13', 'ba-17'],
    requiredSkills: ['API Design', 'UML', 'SQL'],
    phases: [
      { name: 'Analysis', startDate: '2025-10-15', endDate: '2025-12-31', workloadPercent: 90, status: 'Completed' },
      { name: 'Development', startDate: '2026-01-01', endDate: '2026-04-15', workloadPercent: 30, status: 'Active' },
      { name: 'UAT', startDate: '2026-04-16', endDate: '2026-05-20', workloadPercent: 80, status: 'Upcoming' },
      { name: 'Handover', startDate: '2026-05-21', endDate: '2026-05-31', workloadPercent: 65, status: 'Upcoming' },
    ],
    bugsReduced: 28, roi: 155
  },
];

export const conflictAlerts: ConflictAlert[] = [
  {
    id: 'alert-01', baName: 'Vo Thi Em', baId: 'ba-05',
    type: 'overload', severity: 'high',
    message: 'BA đang tham gia 2 phase Analysis cùng lúc (SmartBank Core + PharmaCare System). Workload dự kiến: 180%',
    projects: ['SmartBank Core', 'PharmaCare System'],
    date: '2026-02-25'
  },
  {
    id: 'alert-02', baName: 'Nguyen Van An', baId: 'ba-01',
    type: 'conflict', severity: 'high',
    message: 'Trùng lịch UAT của InsureFlow Digital và Dev Support của MedDental CRM. Tổng workload: 115%',
    projects: ['InsureFlow Digital', 'MedDental CRM'],
    date: '2026-02-25'
  },
  {
    id: 'alert-03', baName: 'Pham Duc Dung', baId: 'ba-04',
    type: 'idle', severity: 'medium',
    message: 'Không được phân bổ vào dự án nào. Idle 3 tuần liên t��c. Gợi ý assign vào ShopEase Platform.',
    projects: [],
    date: '2026-02-25'
  },
  {
    id: 'alert-04', baName: 'Mai Van Son', baId: 'ba-18',
    type: 'idle', severity: 'medium',
    message: 'Utilization rate chỉ 35%. Có thể hỗ trợ thêm dự án LogiTrack Hub phase Development.',
    projects: [],
    date: '2026-02-25'
  },
  {
    id: 'alert-05', baName: 'Dinh Thi Ren', baId: 'ba-17',
    type: 'overload', severity: 'high',
    message: 'Tham gia SmartBank Core (Analysis 100%) + LogiTrack Hub (Dev 30%). Tổng: 130%. Cần giảm tải.',
    projects: ['SmartBank Core', 'LogiTrack Hub'],
    date: '2026-02-25'
  },
];

// Monthly utilization data for charts
export const monthlyUtilization = [
  { month: 'Sep 25', avg: 62, target: 75, burnout: 90 },
  { month: 'Oct 25', avg: 68, target: 75, burnout: 90 },
  { month: 'Nov 25', avg: 78, target: 75, burnout: 90 },
  { month: 'Dec 25', avg: 72, target: 75, burnout: 90 },
  { month: 'Jan 26', avg: 74, target: 75, burnout: 90 },
  { month: 'Feb 26', avg: 71, target: 75, burnout: 90 },
  { month: 'Mar 26', avg: 79, target: 75, burnout: 90 },
  { month: 'Apr 26', avg: 65, target: 75, burnout: 90 },
  { month: 'May 26', avg: 82, target: 75, burnout: 90 },
];

export const skillGrowthData = [
  { quarter: 'Q1 2025', sql: 3.2, bpmn: 2.8, uml: 2.5, api: 2.1, powerbi: 1.8 },
  { quarter: 'Q2 2025', sql: 3.4, bpmn: 3.0, uml: 2.7, api: 2.4, powerbi: 2.2 },
  { quarter: 'Q3 2025', sql: 3.6, bpmn: 3.3, uml: 2.9, api: 2.8, powerbi: 2.5 },
  { quarter: 'Q4 2025', sql: 3.8, bpmn: 3.5, uml: 3.1, api: 3.1, powerbi: 2.9 },
  { quarter: 'Q1 2026', sql: 4.0, bpmn: 3.7, uml: 3.3, api: 3.4, powerbi: 3.2 },
];

export const projectROIData = [
  { name: 'MedDental CRM', bugs: 34, roi: 145, satisfaction: 88 },
  { name: 'ShopEase Platform', bugs: 12, roi: 120, satisfaction: 82 },
  { name: 'InsureFlow Digital', bugs: 52, roi: 180, satisfaction: 94 },
  { name: 'SmartBank Core', bugs: 8, roi: 95, satisfaction: 78 },
  { name: 'PharmaCare System', bugs: 5, roi: 88, satisfaction: 75 },
  { name: 'LogiTrack Hub', bugs: 28, roi: 155, satisfaction: 91 },
];

export const seniorityDistribution = [
  { name: 'Junior', value: 4, color: '#f97316' },
  { name: 'Mid', value: 8, color: '#3b82f6' },
  { name: 'Senior', value: 5, color: '#8b5cf6' },
  { name: 'Lead', value: 3, color: '#06b6d4' },
];

export const domainDistribution = [
  { name: 'Healthcare', count: 7 },
  { name: 'Finance', count: 6 },
  { name: 'E-commerce', count: 5 },
  { name: 'Insurance', count: 4 },
  { name: 'Banking', count: 3 },
  { name: 'Logistics', count: 3 },
  { name: 'Pharma', count: 3 },
  { name: 'Retail', count: 4 },
  { name: 'EdTech', count: 2 },
  { name: 'SaaS', count: 1 },
];
