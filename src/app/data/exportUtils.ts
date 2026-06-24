import type { BAProfile, Project } from './mock-data';

function escapeCSV(val: string | number | boolean): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCSV(content: string, filename: string) {
  const BOM = '\uFEFF'; // UTF-8 BOM for Excel compatibility
  const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBAProfilesCSV(profiles: BAProfile[]) {
  const headers = ['ID', 'Tên', 'Vai trò', 'Cấp bậc', 'Utilization (%)', 'Net Capacity (h/w)', 'Total Capacity (h/w)', 'Domains', 'Skills', 'Dự án hiện tại', 'Nghỉ phép', 'Ngày gia nhập'];
  const rows = profiles.map(ba => [
    escapeCSV(ba.id),
    escapeCSV(ba.name),
    escapeCSV(ba.role),
    escapeCSV(ba.seniority),
    ba.utilizationRate,
    ba.netCapacity,
    ba.totalCapacity,
    escapeCSV(ba.domains.join('; ')),
    escapeCSV(ba.skills.map(s => `${s.name}(Lv${s.level})`).join('; ')),
    escapeCSV(ba.currentProjects.join('; ')),
    ba.onLeave ? 'Có' : 'Không',
    escapeCSV(ba.joinDate),
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  downloadCSV(csv, `BA_Profiles_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportProjectsCSV(projects: Project[]) {
  const headers = ['ID', 'Tên dự án', 'Khách hàng', 'Domain', 'Trạng thái', 'Phase hiện tại', 'Ngày bắt đầu', 'Ngày kết thúc', 'BA được phân bổ', 'Skills yêu cầu', 'Bugs giảm', 'ROI (%)'];
  const rows = projects.map(p => [
    escapeCSV(p.id),
    escapeCSV(p.name),
    escapeCSV(p.client),
    escapeCSV(p.domain),
    escapeCSV(p.status),
    escapeCSV(p.currentPhase),
    escapeCSV(p.startDate),
    escapeCSV(p.endDate),
    escapeCSV(p.assignedBAs.join('; ')),
    escapeCSV(p.requiredSkills.join('; ')),
    p.bugsReduced,
    p.roi,
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  downloadCSV(csv, `Projects_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportSkillMatrixCSV(profiles: BAProfile[]) {
  // Get all unique skills
  const allSkills = new Set<string>();
  profiles.forEach(ba => ba.skills.forEach(s => allSkills.add(s.name)));
  const skillNames = Array.from(allSkills).sort();

  const headers = ['Tên BA', 'Cấp bậc', 'Utilization (%)', ...skillNames];
  const rows = profiles.map(ba => {
    const skillMap = new Map(ba.skills.map(s => [s.name, s.level]));
    return [
      escapeCSV(ba.name),
      escapeCSV(ba.seniority),
      ba.utilizationRate,
      ...skillNames.map(sn => skillMap.get(sn) || 0),
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  downloadCSV(csv, `Skill_Matrix_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportEfficiencyCSV(projects: Project[], profiles: BAProfile[]) {
  const avgUtil = Math.round(profiles.reduce((a, b) => a + b.utilizationRate, 0) / profiles.length);
  const totalBugs = projects.reduce((a, b) => a + b.bugsReduced, 0);
  const avgROI = Math.round(projects.reduce((a, b) => a + b.roi, 0) / projects.length);

  let csv = 'EFFICIENCY DASHBOARD REPORT\n';
  csv += `Ngày xuất,${new Date().toLocaleDateString('vi-VN')}\n`;
  csv += `Tổng BA,${profiles.length}\n`;
  csv += `Tổng dự án,${projects.length}\n`;
  csv += `Avg Utilization,${avgUtil}%\n`;
  csv += `Total Bugs Reduced,${totalBugs}\n`;
  csv += `Avg ROI,${avgROI}%\n\n`;

  csv += 'DỰ ÁN CHI TIẾT\n';
  csv += 'Tên,Khách hàng,Domain,Bugs giảm,ROI (%)\n';
  projects.forEach(p => {
    csv += `${escapeCSV(p.name)},${escapeCSV(p.client)},${escapeCSV(p.domain)},${p.bugsReduced},${p.roi}\n`;
  });

  downloadCSV(csv, `Efficiency_Report_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportAllDataCSV(profiles: BAProfile[], projects: Project[]) {
  exportBAProfilesCSV(profiles);
  setTimeout(() => exportProjectsCSV(projects), 300);
}
