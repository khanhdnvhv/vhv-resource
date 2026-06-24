import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { createPortal } from 'react-dom';
import {
  X, Send, Sparkles,
  Lightbulb, BarChart3, Users, Zap, TrendingUp,
  Bot, Trash2, ThumbsUp, ThumbsDown, Copy, Check,
  ExternalLink, AlertTriangle, Briefcase, User,
  ChevronRight, Clock, Search
} from 'lucide-react';
import { useAppData } from '../data/AppDataContext';
import { useTheme } from '../data/ThemeContext';

const PRIMARY = '#006dc0';
const PRIMARY_DARK = '#005a9e';
const PRIMARY_LIGHT = '#e8f4fd';

// ─── Types ───────────────────────────────────────────────────
type OwlMood = 'neutral' | 'happy' | 'thinking' | 'alert' | 'celebrate';
type CardType = 'ba-profile' | 'project-status' | 'kpi-strip' | 'alert-card';

interface RichCard {
  type: CardType;
  data: any;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: string[];
  cards?: RichCard[];
  mood?: OwlMood;
  reaction?: 'up' | 'down' | null;
  navLink?: { label: string; path: string };
}

// ─── Smart Response Engine (v2) ──────────────────────────────
function generateResponse(
  input: string, history: ChatMessage[],
  baProfiles: import('../data/mock-data').BAProfile[],
  projects: import('../data/mock-data').Project[],
  conflictAlerts: import('../data/mock-data').ConflictAlert[],
): {
  content: string; suggestions: string[]; cards?: RichCard[];
  mood: OwlMood; navLink?: { label: string; path: string };
} {
  const lower = input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const activeBAs = baProfiles.filter(b => !b.onLeave).length;
  const avgUtil = Math.round(baProfiles.reduce((a, b) => a + b.utilizationRate, 0) / baProfiles.length);
  const overloaded = baProfiles.filter(b => b.utilizationRate > 85);
  const idle = baProfiles.filter(b => b.utilizationRate < 40 && !b.onLeave);
  const activeProjects = projects.filter(p => p.status === 'In Progress' || p.status === 'UAT');
  const highAlerts = conflictAlerts.filter(a => a.severity === 'high');
  const avgROI = Math.round(projects.reduce((a, p) => a + p.roi, 0) / projects.length);
  const totalBugs = projects.reduce((a, p) => a + p.bugsReduced, 0);

  // ── BA name lookup ──
  const baNameMatch = baProfiles.find(b => {
    const parts = b.name.toLowerCase().split(' ');
    return parts.some(p => lower.includes(p) && p.length > 2);
  });

  if (baNameMatch && (lower.includes('ai la') || lower.includes('thong tin') || lower.includes('info') || lower.includes('profile') || lower.includes('ho so') || lower.includes(baNameMatch.name.toLowerCase().split(' ').pop()!))) {
    const projNames = baNameMatch.currentProjects.map(pid => {
      const p = projects.find(pp => pp.id === pid);
      return p ? p.name : pid;
    });
    return {
      content: `📋 **Hồ sơ ${baNameMatch.name}:**\n\n• Vai trò: **${baNameMatch.role}** (${baNameMatch.seniority})\n• Utilization: **${baNameMatch.utilizationRate}%** ${baNameMatch.utilizationRate > 85 ? '🔴' : baNameMatch.utilizationRate < 40 ? '💤' : '✅'}\n• Capacity trống: **${baNameMatch.netCapacity}h** / ${baNameMatch.totalCapacity}h mỗi tuần\n• Domains: ${baNameMatch.domains.join(', ')}\n• Dự án hiện tại: ${projNames.length > 0 ? projNames.join(', ') : 'Chưa assign'}\n• Top Skills: ${baNameMatch.skills.slice(0, 4).map(s => `${s.name} (${s.level}/5)`).join(', ')}\n• Ngày gia nhập: ${baNameMatch.joinDate}\n• Trạng thái: ${baNameMatch.onLeave ? '🏖️ Đang nghỉ phép' : '🟢 Đang làm việc'}`,
      suggestions: ['So sánh với BA khác', `Gợi ý task cho ${baNameMatch.name.split(' ').pop()}`, 'Danh sách team'],
      cards: [{ type: 'ba-profile', data: baNameMatch }],
      mood: 'happy',
      navLink: { label: 'Xem Skill Matrix', path: '/skill-matrix' },
    };
  }

  // ── Daily briefing / tổng quan ──
  if (lower.includes('tong quan') || lower.includes('briefing') || lower.includes('overview') || lower.includes('bao cao') || lower.includes('tom tat') || lower.includes('report')) {
    return {
      content: `📊 **Daily Briefing — 27/02/2026:**\n\n🏢 **Team:** ${activeBAs}/${baProfiles.length} BA đang hoạt động\n📈 **Utilization trung bình:** ${avgUtil}% ${avgUtil >= 75 ? '✅ Đạt mục tiêu' : '⚠️ Dưới 75%'}\n🔴 **Quá tải (>85%):** ${overloaded.length} BA\n💤 **Nhàn rỗi (<40%):** ${idle.length} BA\n📋 **Dự án đang chạy:** ${activeProjects.length}/${projects.length}\n⚠️ **Cảnh báo critical:** ${highAlerts.length}\n💰 **Avg ROI:** ${avgROI}%\n🐛 **Tổng bugs giảm:** ${totalBugs}\n\n${overloaded.length > 0 ? `⚡ **Hành động cần thiết:** Giảm tải cho ${overloaded.slice(0, 2).map(b => b.name.split(' ').pop()).join(' & ')}` : '🎉 Mọi thứ đang ổn!'}`,
      suggestions: ['Chi tiết BA quá tải', 'Dự án đang chạy', 'Gợi ý phân bổ'],
      cards: [{ type: 'kpi-strip', data: { activeBAs, avgUtil, overloaded: overloaded.length, idle: idle.length, projects: activeProjects.length, alerts: highAlerts.length } }],
      mood: overloaded.length > 2 ? 'alert' : 'happy',
    };
  }

  // ── Utilization / workload ──
  if (lower.includes('utilization') || lower.includes('workload') || lower.includes('tai') || lower.includes('khoi luong') || lower.includes('cong viec')) {
    return {
      content: `📊 **Utilization Team BA:**\n\n• Trung bình: **${avgUtil}%** ${avgUtil >= 75 ? '✅' : '⚠️'}\n• BA hoạt động: **${activeBAs}/${baProfiles.length}**\n• Quá tải (>85%): **${overloaded.length}** BA ${overloaded.length > 0 ? `— ${overloaded.slice(0, 3).map(b => b.name.split(' ').pop()).join(', ')}` : ''}\n• Nhàn rỗi (<40%): **${idle.length}** BA ${idle.length > 0 ? `— ${idle.slice(0, 3).map(b => b.name.split(' ').pop()).join(', ')}` : ''}\n\n${overloaded.length > 0 ? '💡 Nên điều chuyển task từ BA quá tải sang nhàn rỗi.' : '🎉 Workload đang cân bằng tốt!'}`,
      suggestions: ['Ai đang quá tải?', 'BA nhàn rỗi', 'Gợi ý phân bổ'],
      mood: overloaded.length > 2 ? 'alert' : 'happy',
      navLink: { label: 'Mở Workload Forecast', path: '/workload' },
    };
  }

  // ── Overloaded ──
  if (lower.includes('qua tai') || lower.includes('overload') || lower.includes('stress') || lower.includes('nang')) {
    if (overloaded.length === 0) {
      return { content: '🎉 Không có BA nào đang quá tải. Team hoạt động ở mức hợp lý!', suggestions: ['Dự án đang chạy', 'Dự báo tuần tới', 'Tổng quan'], mood: 'celebrate' };
    }
    return {
      content: `🚨 **${overloaded.length} BA đang quá tải:**\n\n${overloaded.map(b => `• **${b.name}** — ${b.role} | **${b.utilizationRate}%** | ${b.currentProjects.length} dự án | Trống: ${b.netCapacity}h`).join('\n')}\n\n💡 **Khuyến nghị:**\n1. Ưu tiên giảm tải BA >90%\n2. Chuyển task không critical sang BA nhàn rỗi\n3. Kiểm tra deadline phase để đánh giá khẩn cấp`,
      suggestions: ['BA nhàn rỗi có thể nhận', 'Gợi ý phân bổ', 'Cảnh báo xung đột'],
      cards: overloaded.slice(0, 3).map(b => ({ type: 'ba-profile' as CardType, data: b })),
      mood: 'alert',
      navLink: { label: 'Mở Smart Allocation', path: '/allocation' },
    };
  }

  // ── Idle ──
  if (lower.includes('nhan roi') || lower.includes('idle') || lower.includes('ranh') || lower.includes('trong')) {
    if (idle.length === 0) {
      return { content: '📌 Không có BA nhàn rỗi (<40%). Tất cả đang bận.', suggestions: ['Ai quá tải?', 'Tổng quan', 'Capacity team'], mood: 'thinking' };
    }
    return {
      content: `💤 **${idle.length} BA đang nhàn rỗi:**\n\n${idle.map(b => `• **${b.name}** — ${b.role} | **${b.utilizationRate}%** | Skills: ${b.skills.slice(0, 3).map(s => s.name).join(', ')} | Trống: ${b.netCapacity}h`).join('\n')}\n\n💡 **Gợi ý:**\n1. Assign vào dự án thiếu người\n2. Training & upskill\n3. Hỗ trợ cross-team`,
      suggestions: ['Dự án cần BA', 'Phân bổ thông minh', 'Training plan'],
      cards: idle.slice(0, 3).map(b => ({ type: 'ba-profile' as CardType, data: b })),
      mood: 'thinking',
    };
  }

  // ── Projects ──
  if (lower.includes('du an') || lower.includes('project') || lower.includes('tien do')) {
    return {
      content: `📋 **${activeProjects.length} dự án đang hoạt động:**\n\n${activeProjects.map(p => `• **${p.name}** — ${p.client} | Phase: **${p.currentPhase}** | ${p.assignedBAs.length} BA | ROI: ${p.roi}%`).join('\n')}\n\n📈 Tổng: **${projects.length}** dự án | **${projects.reduce((a, p) => a + p.assignedBAs.length, 0)}** BA assigned`,
      suggestions: ['Rủi ro deadline', 'ROI các dự án', 'Thêm BA vào dự án'],
      cards: activeProjects.slice(0, 2).map(p => ({ type: 'project-status' as CardType, data: p })),
      mood: 'happy',
      navLink: { label: 'Mở Gantt Timeline', path: '/gantt' },
    };
  }

  // ── Alerts ──
  if (lower.includes('canh bao') || lower.includes('alert') || lower.includes('xung dot') || lower.includes('conflict') || lower.includes('risk')) {
    return {
      content: `⚠️ **${highAlerts.length} cảnh báo critical:**\n\n${highAlerts.map(a => `• 🔴 **${a.baName}** — ${a.type === 'overload' ? 'Quá tải' : a.type === 'conflict' ? 'Xung đột' : 'Nhàn rỗi'}: ${a.message}`).join('\n')}\n\n📊 Tổng: **${conflictAlerts.length}** cảnh báo`,
      suggestions: ['Xử lý cảnh báo', 'BA quá tải', 'Gợi ý giải quyết'],
      cards: highAlerts.slice(0, 2).map(a => ({ type: 'alert-card' as CardType, data: a })),
      mood: 'alert',
    };
  }

  // ── Skills ──
  if (lower.includes('skill') || lower.includes('ky nang') || lower.includes('nang luc') || lower.includes('competency') || lower.includes('matrix')) {
    const topSkills: Record<string, number> = {};
    baProfiles.forEach(b => b.skills.forEach(s => { topSkills[s.name] = (topSkills[s.name] || 0) + 1; }));
    const sorted = Object.entries(topSkills).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      content: `🎯 **Ma trận kỹ năng team:**\n\n${sorted.map(([name, count]) => `• **${name}** — ${count}/${baProfiles.length} BA (${Math.round(count / baProfiles.length * 100)}%)`).join('\n')}\n\n📊 **Seniority:** Lead: ${baProfiles.filter(b => b.seniority === 'Lead').length} | Senior: ${baProfiles.filter(b => b.seniority === 'Senior').length} | Mid: ${baProfiles.filter(b => b.seniority === 'Mid').length} | Junior: ${baProfiles.filter(b => b.seniority === 'Junior').length}`,
      suggestions: ['Gap analysis', 'Training plan', 'BA giỏi SQL'],
      mood: 'thinking',
      navLink: { label: 'Mở Skill Matrix', path: '/skill-matrix' },
    };
  }

  // ── Allocation ──
  if (lower.includes('phan bo') || lower.includes('allocat') || lower.includes('assign') || lower.includes('goi y')) {
    return {
      content: `🧠 **Smart Allocation — Gợi ý:**\n\nPhân tích 5 trục: Skill Match, Domain Fit, Workload Balance, Seniority, Availability\n\n${overloaded.length > 0 ? `⚡ **Cần giảm tải:**\n${overloaded.slice(0, 2).map(b => `• ${b.name}: chuyển task sang BA nhàn rỗi`).join('\n')}` : ''}\n${idle.length > 0 ? `\n📥 **Có thể nhận thêm:**\n${idle.slice(0, 3).map(b => `• ${b.name} (${b.utilizationRate}%) — thêm ~${Math.floor(b.netCapacity / 8)} task`).join('\n')}` : ''}\n\n💡 Dùng **Smart Allocation** để xem chi tiết scoring.`,
      suggestions: ['Xem Gantt', 'So sánh 2 BA', 'Dự án cần người'],
      mood: 'thinking',
      navLink: { label: 'Mở Smart Allocation', path: '/allocation' },
    };
  }

  // ── ROI / Efficiency ──
  if (lower.includes('roi') || lower.includes('hieu suat') || lower.includes('efficiency') || lower.includes('hieu qua') || lower.includes('performance')) {
    return {
      content: `📈 **Hiệu suất Team:**\n\n• Avg ROI: **${avgROI}%** ${avgROI > 20 ? '🚀' : '📊'}\n• Bugs giảm: **${totalBugs}**\n• Avg Utilization: **${avgUtil}%**\n• BA hiệu quả nhất: **${baProfiles.filter(b => b.utilizationRate <= 85 && b.utilizationRate >= 60).sort((a, b) => b.utilizationRate - a.utilizationRate)[0]?.name || 'N/A'}** (optimal zone 60-85%)\n\n💡 Vào **Efficiency Dashboard** để xem growth tracking & radar chart.`,
      suggestions: ['So sánh ROI', 'Skill growth', 'Billable rate'],
      mood: 'celebrate',
      navLink: { label: 'Mở Efficiency Dashboard', path: '/efficiency' },
    };
  }

  // ── Compare BAs ──
  if (lower.includes('so sanh') || lower.includes('compare') || lower.includes('vs')) {
    const top2 = baProfiles.filter(b => !b.onLeave).sort((a, b) => b.utilizationRate - a.utilizationRate).slice(0, 2);
    if (top2.length >= 2) {
      return {
        content: `⚖️ **So sánh 2 BA hàng đầu:**\n\n| | **${top2[0].name.split(' ').pop()}** | **${top2[1].name.split(' ').pop()}** |\n|---|---|---|\n| Role | ${top2[0].role} | ${top2[1].role} |\n| Utilization | ${top2[0].utilizationRate}% | ${top2[1].utilizationRate}% |\n| Capacity trống | ${top2[0].netCapacity}h | ${top2[1].netCapacity}h |\n| Dự án | ${top2[0].currentProjects.length} | ${top2[1].currentProjects.length} |\n| Top skill | ${top2[0].skills[0]?.name} | ${top2[1].skills[0]?.name} |\n\n💡 Nêu tên 2 BA cụ thể để so sánh chi tiết hơn!`,
        suggestions: [`Info ${top2[0].name.split(' ').pop()}`, `Info ${top2[1].name.split(' ').pop()}`, 'Xem Skill Matrix'],
        cards: top2.map(b => ({ type: 'ba-profile' as CardType, data: b })),
        mood: 'thinking',
      };
    }
    return { content: 'Cần ít nhất 2 BA để so sánh.', suggestions: ['Danh sách team', 'Tổng quan'], mood: 'neutral' };
  }

  // ── Danh sách team ──
  if (lower.includes('danh sach') || lower.includes('team') || lower.includes('list') || lower.includes('tat ca ba')) {
    const grouped = { Lead: baProfiles.filter(b => b.seniority === 'Lead'), Senior: baProfiles.filter(b => b.seniority === 'Senior'), Mid: baProfiles.filter(b => b.seniority === 'Mid'), Junior: baProfiles.filter(b => b.seniority === 'Junior') };
    return {
      content: `👥 **Danh sách ${baProfiles.length} BA:**\n\n${Object.entries(grouped).map(([level, bas]) => `**${level}** (${bas.length}):\n${bas.map(b => `  • ${b.name} — ${b.utilizationRate}% ${b.onLeave ? '🏖️' : b.utilizationRate > 85 ? '🔴' : b.utilizationRate < 40 ? '💤' : '✅'}`).join('\n')}`).join('\n\n')}\n\n💡 Gõ tên BA để xem chi tiết (ví dụ: "info An")`,
      suggestions: ['Ai quá tải?', 'Skill matrix', 'So sánh 2 BA'],
      mood: 'happy',
      navLink: { label: 'Mở Skill Matrix', path: '/skill-matrix' },
    };
  }

  // ── Help ──
  if (lower.includes('giup') || lower.includes('help') || lower.includes('gi') || lower.includes('biet') || lower.includes('lam duoc') || lower.includes('huong dan')) {
    return {
      content: `🦉 **BAnalyst có thể giúp bạn:**\n\n• 📊 **"Tổng quan"** — Daily briefing đầy đủ\n• 👤 **"Info [tên BA]"** — Hồ sơ chi tiết + rich card\n• 📈 **"Workload"** — Phân tích utilization team\n• 🚨 **"Quá tải"** — Danh sách BA overloaded\n• 💤 **"Nhàn rỗi"** — BA cần thêm việc\n• 📋 **"Dự án"** — Tiến độ & trạng thái\n• ⚠️ **"Cảnh báo"** — Alerts & xung đột\n• 🧠 **"Phân bổ"** — Smart allocation gợi ý\n• ⚖️ **"So sánh"** — So sánh 2 BA\n• 🎯 **"Skill"** — Ma trận kỹ năng\n• 📈 **"ROI"** — Hiệu suất & giá trị\n• 👥 **"Danh sách team"** — Toàn bộ BA\n\nMình hiểu cả tiếng Việt & English! 🇻🇳`,
      suggestions: ['Tổng quan', 'Dự án đang chạy', 'Ai quá tải?'],
      mood: 'happy',
    };
  }

  // ── Greeting ──
  if (lower.includes('xin chao') || lower.includes('hello') || lower.includes('hi ') || lower.includes('chao') || lower.includes('hey') || lower === 'hi') {
    const greetings = [
      `Chào bạn! 🦉 Mình là BAnalyst — đang theo dõi **${activeBAs} BA** và **${activeProjects.length} dự án** cho VHV. Hỏi mình bất cứ gì nhé!`,
      `Hey! 👋 BAnalyst sẵn sàng! Hôm nay team có **${avgUtil}% utilization** ${avgUtil >= 75 ? '✅' : '— cần cải thiện'}. Mình giúp gì được?`,
      `Xin chào PM! 🦉 Quick stats: **${overloaded.length}** BA quá tải, **${idle.length}** nhàn rỗi, **${highAlerts.length}** cảnh báo critical. Bắt đầu thôi!`,
    ];
    return {
      content: greetings[Math.floor(Math.random() * greetings.length)],
      suggestions: ['Tổng quan hôm nay', 'Ai quá tải?', 'Dự án đang chạy'],
      mood: 'happy',
    };
  }

  // ── Thanks ──
  if (lower.includes('cam on') || lower.includes('thanks') || lower.includes('tks') || lower.includes('ok') || lower.includes('duoc roi')) {
    return {
      content: '😊 Không có gì! Mình luôn ở đây khi bạn cần. Cứ hỏi tiếp nhé! 🦉✨',
      suggestions: ['Tổng quan', 'Dự án đang chạy', 'Phân bổ thông minh'],
      mood: 'celebrate',
    };
  }

  // ── Default ──
  return {
    content: `🤔 Mình chưa hiểu rõ lắm. Thử hỏi:\n\n• **"Tổng quan"** — briefing hôm nay\n• **"Info An"** — hồ sơ BA theo tên\n• **"Ai quá tải?"** — overloaded list\n• **"Dự án đang chạy"** — project status\n• **"Giúp gì?"** — xem tất cả lệnh\n\nHoặc gõ tên bất kỳ BA nào để tra cứu nhanh!`,
    suggestions: ['Bạn giúp được gì?', 'Tổng quan', 'Danh sách team'],
    mood: 'thinking',
  };
}

// ─── Markdown Renderer ───────────────────────────────────────
function renderMarkdown(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.trim() === '') return <br key={i} />;
    // Table row
    if (line.startsWith('|')) {
      const cells = line.split('|').filter(c => c.trim()).map(c => c.trim());
      if (cells.every(c => c.match(/^-+$/))) return null; // separator row
      return (
        <div key={i} className="flex gap-3 text-[11px] py-0.5">
          {cells.map((cell, j) => {
            const parts = cell.split(/(\*\*[^*]+\*\*)/g).map((p, k) =>
              p.startsWith('**') && p.endsWith('**') ? <strong key={k} style={{ fontWeight: 700 }}>{p.slice(2, -2)}</strong> : p
            );
            return <span key={j} className={j === 0 ? 'w-[90px] text-gray-400' : 'flex-1'}>{parts}</span>;
          })}
        </div>
      );
    }
    const parts = line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={j} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
      return part;
    });
    return <div key={i} className="leading-[1.6]">{parts}</div>;
  });
}

// ─── Rich Cards ──────────────────────────────────────────────
function BAProfileCard({ data }: { data: any }) {
  const utilColor = data.utilizationRate > 85 ? '#ef4444' : data.utilizationRate < 40 ? '#d97706' : '#059669';
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
      className="mt-2 p-3 rounded-xl bg-gradient-to-br from-white to-gray-50 border border-gray-100 shadow-sm">
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] text-white shrink-0" style={{ background: data.avatar, fontWeight: 800 }}>
          {data.name.split(' ').map((n: string) => n[0]).slice(-2).join('')}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] text-gray-800 truncate" style={{ fontWeight: 700 }}>{data.name}</p>
          <p className="text-[10px] text-gray-400">{data.role} • {data.seniority}</p>
        </div>
        <div className="text-right">
          <p className="text-[14px]" style={{ fontWeight: 800, color: utilColor }}>{data.utilizationRate}%</p>
          <p className="text-[8px] text-gray-400">utilization</p>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden mb-2">
        <motion.div initial={{ width: 0 }} animate={{ width: `${data.utilizationRate}%` }} transition={{ duration: 0.8, delay: 0.3 }}
          className="h-full rounded-full" style={{ background: utilColor }} />
      </div>
      <div className="flex flex-wrap gap-1">
        {data.skills.slice(0, 4).map((s: any, i: number) => (
          <span key={i} className="px-1.5 py-0.5 rounded text-[8px] bg-blue-50 border border-blue-100" style={{ color: PRIMARY, fontWeight: 500 }}>
            {s.name} {s.level}/5
          </span>
        ))}
      </div>
    </motion.div>
  );
}

function ProjectCard({ data }: { data: any }) {
  const phaseColors: Record<string, string> = { Analysis: PRIMARY, Development: '#059669', UAT: '#d97706', Handover: '#7c3aed' };
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
      className="mt-2 p-3 rounded-xl bg-gradient-to-br from-white to-gray-50 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Briefcase className="w-3.5 h-3.5" style={{ color: phaseColors[data.currentPhase] || PRIMARY }} />
          <p className="text-[12px] text-gray-800" style={{ fontWeight: 700 }}>{data.name}</p>
        </div>
        <span className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: `${phaseColors[data.currentPhase] || PRIMARY}15`, color: phaseColors[data.currentPhase] || PRIMARY, fontWeight: 600 }}>
          {data.currentPhase}
        </span>
      </div>
      <div className="flex gap-1 mb-2">
        {data.phases.map((ph: any, i: number) => (
          <div key={i} className="flex-1 h-1.5 rounded-full" style={{ background: phaseColors[ph.name] || PRIMARY, opacity: ph.status === 'Completed' ? 0.25 : ph.status === 'Active' ? 1 : 0.5 }} />
        ))}
      </div>
      <div className="flex items-center gap-3 text-[10px] text-gray-400">
        <span>{data.client}</span>
        <span>•</span>
        <span>{data.assignedBAs.length} BA</span>
        <span>•</span>
        <span style={{ color: '#059669', fontWeight: 600 }}>ROI {data.roi}%</span>
      </div>
    </motion.div>
  );
}

function KPIStrip({ data }: { data: any }) {
  const items = [
    { label: 'BA', value: data.activeBAs, color: PRIMARY },
    { label: 'Util', value: `${data.avgUtil}%`, color: data.avgUtil >= 75 ? '#059669' : '#d97706' },
    { label: 'Quá tải', value: data.overloaded, color: '#ef4444' },
    { label: 'Dự án', value: data.projects, color: '#7c3aed' },
    { label: 'Alerts', value: data.alerts, color: data.alerts > 0 ? '#ef4444' : '#059669' },
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
      className="mt-2 flex gap-2 overflow-x-auto">
      {items.map((item, i) => (
        <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + i * 0.05 }}
          className="shrink-0 px-2.5 py-2 rounded-lg bg-white border border-gray-100 shadow-sm text-center min-w-[56px]">
          <p className="text-[14px]" style={{ fontWeight: 800, color: item.color }}>{item.value}</p>
          <p className="text-[8px] text-gray-400" style={{ fontWeight: 500 }}>{item.label}</p>
        </motion.div>
      ))}
    </motion.div>
  );
}

function AlertCard({ data }: { data: any }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
      className="mt-2 p-2.5 rounded-xl bg-red-50/60 border border-red-100">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle className="w-3 h-3 text-red-500" />
        <span className="text-[11px] text-gray-700" style={{ fontWeight: 600 }}>{data.baName}</span>
        <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 ml-auto" style={{ fontWeight: 600 }}>
          {data.type === 'overload' ? 'Quá tải' : data.type === 'conflict' ? 'Xung đột' : 'Nhàn rỗi'}
        </span>
      </div>
      <p className="text-[10px] text-gray-500">{data.message}</p>
    </motion.div>
  );
}

function RichCardRenderer({ card }: { card: RichCard }) {
  switch (card.type) {
    case 'ba-profile': return <BAProfileCard data={card.data} />;
    case 'project-status': return <ProjectCard data={card.data} />;
    case 'kpi-strip': return <KPIStrip data={card.data} />;
    case 'alert-card': return <AlertCard data={card.data} />;
    default: return null;
  }
}

// ─── Typing Indicator ────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-3 py-2.5">
      <span className="text-[10px] text-gray-400 mr-1" style={{ fontWeight: 500 }}>BAnalyst đang suy nghĩ</span>
      {[0, 1, 2].map(i => (
        <motion.div key={i}
          animate={{ y: [0, -5, 0], opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
          className="w-[5px] h-[5px] rounded-full" style={{ background: PRIMARY }} />
      ))}
    </div>
  );
}

// ─── Owl Avatar ──────────────────────────────────────────────
function OwlAvatar({ size = 32, mood = 'neutral' as OwlMood }: { size?: number; mood?: OwlMood }) {
  const moodColors: Record<OwlMood, string> = { neutral: PRIMARY_LIGHT, happy: '#dcfce7', thinking: '#fef3c7', alert: '#fee2e2', celebrate: '#ede9fe' };
  return (
    <div className="rounded-full shrink-0 flex items-center justify-center shadow-sm border border-gray-100"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${moodColors[mood]}, white)` }}>
      <svg viewBox="0 0 200 200" width={size * 0.7} height={size * 0.7}>
        <defs>
          <radialGradient id="chatOwlBody" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#4dabf7" /><stop offset="100%" stopColor={PRIMARY} />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="90" fill={moodColors[mood]} />
        <ellipse cx="100" cy="110" rx="50" ry="55" fill="url(#chatOwlBody)" />
        <ellipse cx="100" cy="125" rx="30" ry="32" fill="white" opacity="0.9" />
        <ellipse cx="80" cy="80" rx="14" ry="15" fill="white" stroke={PRIMARY_DARK} strokeWidth="2" />
        <ellipse cx="120" cy="80" rx="14" ry="15" fill="white" stroke={PRIMARY_DARK} strokeWidth="2" />
        {mood === 'happy' || mood === 'celebrate' ? (
          <><path d="M74 78 Q80 73 86 78" fill="none" stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M114 78 Q120 73 126 78" fill="none" stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" /></>
        ) : mood === 'thinking' ? (
          <><circle cx="82" cy="76" r="6" fill="#1a1a2e" /><circle cx="122" cy="76" r="6" fill="#1a1a2e" />
            <circle cx="84" cy="73" r="2.5" fill="white" /><circle cx="124" cy="73" r="2.5" fill="white" /></>
        ) : mood === 'alert' ? (
          <><circle cx="82" cy="80" r="7" fill="#1a1a2e" /><circle cx="122" cy="80" r="7" fill="#1a1a2e" />
            <circle cx="85" cy="77" r="3" fill="white" /><circle cx="125" cy="77" r="3" fill="white" /></>
        ) : (
          <><circle cx="82" cy="80" r="6" fill="#1a1a2e" /><circle cx="122" cy="80" r="6" fill="#1a1a2e" />
            <circle cx="84" cy="77" r="2.5" fill="white" /><circle cx="124" cy="77" r="2.5" fill="white" /></>
        )}
        <path d="M95 92 L100 100 L105 92 Z" fill="#ffa726" stroke="#ff9800" strokeWidth="1" />
        {mood === 'happy' || mood === 'celebrate'
          ? <path d="M88 105 Q100 116 112 105" fill="none" stroke={PRIMARY_DARK} strokeWidth="1.5" strokeLinecap="round" />
          : mood === 'alert'
          ? <path d="M92 106 Q100 100 108 106" fill="none" stroke={PRIMARY_DARK} strokeWidth="1.2" strokeLinecap="round" />
          : <path d="M92 104 Q100 110 108 104" fill="none" stroke={PRIMARY_DARK} strokeWidth="1" strokeLinecap="round" opacity="0.5" />}
        <path d="M58 62 Q52 40 65 50 Q60 55 62 65Z" fill={PRIMARY} />
        <path d="M142 62 Q148 40 135 50 Q140 55 138 65Z" fill={PRIMARY} />
        {mood === 'celebrate' && <text x="100" y="45" textAnchor="middle" fontSize="18">🎉</text>}
      </svg>
    </div>
  );
}

// ─── Streamed Text Component ─────────────────────────────────
function StreamedText({ text, onDone }: { text: string; onDone: () => void }) {
  const [displayed, setDisplayed] = useState('');
  const idx = useRef(0);

  useEffect(() => {
    idx.current = 0;
    setDisplayed('');
    const words = text.split(/(\s+)/);
    let wordIdx = 0;
    const interval = setInterval(() => {
      if (wordIdx < words.length) {
        const chunk = words.slice(0, wordIdx + 1).join('');
        setDisplayed(chunk);
        wordIdx++;
      } else {
        clearInterval(interval);
        onDone();
      }
    }, 22);
    return () => clearInterval(interval);
  }, [text]);

  return <>{renderMarkdown(displayed)}</>;
}

// ─── Main Chat Component ─────────────────────────────────────
export function MascotChat() {
  const { baProfiles, projects, conflictAlerts } = useAppData();
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [currentMood, setCurrentMood] = useState<OwlMood>('neutral');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messageIdRef = useRef(0);

  // Listen for custom event
  useEffect(() => {
    const handler = () => setIsOpen(true);
    window.addEventListener('open-mascot-chat', handler);
    return () => window.removeEventListener('open-mascot-chat', handler);
  }, []);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isTyping, streamingId]);
  useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 300); }, [isOpen]);

  // Welcome message
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const avgUtil = Math.round(baProfiles.reduce((a, b) => a + b.utilizationRate, 0) / baProfiles.length);
      const overloaded = baProfiles.filter(b => b.utilizationRate > 85).length;
      const highAlerts = conflictAlerts.filter(a => a.severity === 'high').length;
      setMessages([{
        id: `msg-${messageIdRef.current++}`,
        role: 'assistant',
        content: `Chào bạn! Mình là **BAnalyst** 🦉 — trợ lý AI của BA Smart Hub.\n\n📊 **Quick Stats hôm nay:**\n• Utilization team: **${avgUtil}%** ${avgUtil >= 75 ? '✅' : '⚠️'}\n• BA quá tải: **${overloaded}** | Cảnh báo: **${highAlerts}** critical\n\nMình giúp bạn phân tích workload, tra cứu BA, gợi ý phân bổ. Hỏi bất kỳ điều gì nhé!`,
        timestamp: new Date(),
        suggestions: ['Tổng quan hôm nay', 'Ai đang quá tải?', 'Dự án đang chạy', 'Bạn giúp được gì?'],
        mood: 'happy',
      }]);
      setCurrentMood('happy');
    }
  }, [isOpen, messages.length]);

  const sendMessage = useCallback((text: string) => {
    if (!text.trim() || isTyping || streamingId) return;
    const userMsg: ChatMessage = { id: `msg-${messageIdRef.current++}`, role: 'user', content: text.trim(), timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);
    setCurrentMood('thinking');

    setTimeout(() => {
      const response = generateResponse(text, messages, baProfiles, projects, conflictAlerts);
      const assistantMsg: ChatMessage = {
        id: `msg-${messageIdRef.current++}`, role: 'assistant', content: response.content,
        timestamp: new Date(), suggestions: response.suggestions, cards: response.cards,
        mood: response.mood, navLink: response.navLink,
      };
      setMessages(prev => [...prev, assistantMsg]);
      setIsTyping(false);
      setStreamingId(assistantMsg.id);
      setCurrentMood(response.mood);
    }, 500 + Math.random() * 600);
  }, [isTyping, streamingId, messages]);

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); sendMessage(input); };

  const clearChat = () => { setMessages([]); setCurrentMood('neutral'); };

  const toggleReaction = (msgId: string, reaction: 'up' | 'down') => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, reaction: m.reaction === reaction ? null : reaction } : m));
  };

  const copyMessage = (msgId: string, content: string) => {
    navigator.clipboard.writeText(content.replace(/\*\*/g, ''));
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const lastAssistantMsg = [...messages].reverse().find(m => m.role === 'assistant');

  const moodLabel: Record<OwlMood, string> = { neutral: 'Sẵn sàng', happy: 'Vui vẻ', thinking: 'Đang phân tích...', alert: 'Phát hiện vấn đề', celebrate: 'Tuyệt vời!' };

  const panelContent = (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/20 backdrop-blur-[2px]" style={{ zIndex: 99990 }} onClick={() => setIsOpen(false)} />

          <motion.div initial={{ x: '100%', opacity: 0.5 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className={`fixed right-0 top-0 bottom-0 w-[440px] max-w-[95vw] flex flex-col shadow-2xl ${isDark ? 'bg-gray-900' : 'bg-white'}`} style={{ zIndex: 31 }}>

            {/* ═══ Header ═══ */}
            <div className="shrink-0 px-5 py-4 border-b border-gray-100" style={{ background: `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})` }}>
              <div className="flex items-center gap-3">
                <motion.div animate={currentMood === 'thinking' ? { rotate: [0, -5, 5, 0] } : { rotate: 0 }}
                  transition={{ duration: 1.5, repeat: currentMood === 'thinking' ? Infinity : 0 }}>
                  <div className="relative">
                    <OwlAvatar size={44} mood={currentMood} />
                    <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 2, repeat: Infinity }}
                      className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white"
                      style={{ background: currentMood === 'alert' ? '#ef4444' : currentMood === 'thinking' ? '#f59e0b' : '#10b981' }} />
                  </div>
                </motion.div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-white text-[15px] truncate" style={{ fontWeight: 700 }}>BAnalyst</h2>
                    <span className="px-1.5 py-0.5 rounded text-[8px] bg-white/20 text-white/90" style={{ fontWeight: 600 }}>AI v2</span>
                  </div>
                  <motion.p key={currentMood} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                    className="text-[11px] text-white/60" style={{ fontWeight: 400 }}>
                    {moodLabel[currentMood]} • {messages.filter(m => m.role === 'user').length} lượt hỏi
                  </motion.p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={clearChat} className="p-2 rounded-lg hover:bg-white/15 transition-colors text-white/50 hover:text-white" title="Xóa chat">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-white/15 transition-colors text-white/50 hover:text-white" title="Đóng">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* ═══ Messages ═══ */}
            <div className={`flex-1 overflow-y-auto p-4 space-y-4`} style={{ background: isDark ? '#0f172a' : '#f8fafc' }}>
              {messages.map((msg) => (
                <motion.div key={msg.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
                  className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  {msg.role === 'assistant'
                    ? <OwlAvatar size={28} mood={msg.mood || 'neutral'} />
                    : <div className="w-[28px] h-[28px] rounded-full shrink-0 flex items-center justify-center text-[9px] text-white shadow-sm" style={{ background: PRIMARY, fontWeight: 800 }}>PM</div>}

                  <div className={`max-w-[88%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                    <div className={`px-3.5 py-2.5 rounded-2xl text-[12px] ${
                      msg.role === 'user' ? 'text-white rounded-tr-md' : `${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-100 text-gray-700'} border rounded-tl-md shadow-sm`
                    }`} style={msg.role === 'user' ? { background: `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})` } : undefined}>
                      {msg.role === 'assistant' && msg.id === streamingId
                        ? <StreamedText text={msg.content} onDone={() => setStreamingId(null)} />
                        : renderMarkdown(msg.content)}
                    </div>

                    {/* Rich Cards */}
                    {msg.role === 'assistant' && msg.cards && msg.id !== streamingId && (
                      <div className="w-full space-y-1.5">
                        {msg.cards.slice(0, 2).map((card, ci) => <RichCardRenderer key={ci} card={card} />)}
                      </div>
                    )}

                    {/* Nav Link */}
                    {msg.role === 'assistant' && msg.navLink && msg.id !== streamingId && (
                      <motion.a initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
                        href={msg.navLink.path}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] border transition-colors"
                        style={{ color: PRIMARY, borderColor: `${PRIMARY}30`, background: `${PRIMARY}08`, fontWeight: 600 }}>
                        <ExternalLink className="w-3 h-3" />
                        {msg.navLink.label}
                        <ChevronRight className="w-3 h-3" />
                      </motion.a>
                    )}

                    {/* Action bar: time + reactions + copy */}
                    <div className={`flex items-center gap-2 mt-1 px-1 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <span className="text-[9px] text-gray-300">{msg.timestamp.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                      {msg.role === 'assistant' && msg.id !== streamingId && (
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100" style={{ opacity: 1 }}>
                          <button onClick={() => toggleReaction(msg.id, 'up')} className={`p-1 rounded hover:bg-gray-100 transition-colors ${msg.reaction === 'up' ? 'text-emerald-500' : 'text-gray-300 hover:text-gray-400'}`}>
                            <ThumbsUp className="w-3 h-3" />
                          </button>
                          <button onClick={() => toggleReaction(msg.id, 'down')} className={`p-1 rounded hover:bg-gray-100 transition-colors ${msg.reaction === 'down' ? 'text-red-400' : 'text-gray-300 hover:text-gray-400'}`}>
                            <ThumbsDown className="w-3 h-3" />
                          </button>
                          <button onClick={() => copyMessage(msg.id, msg.content)} className="p-1 rounded hover:bg-gray-100 transition-colors text-gray-300 hover:text-gray-400">
                            {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Suggestions */}
                    {msg.role === 'assistant' && msg.id === lastAssistantMsg?.id && msg.id !== streamingId && msg.suggestions && (
                      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                        className="flex flex-wrap gap-1.5 mt-2">
                        {msg.suggestions.map((s, i) => (
                          <motion.button key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.4 + i * 0.06 }}
                            onClick={() => sendMessage(s)}
                            className="px-2.5 py-1.5 rounded-full text-[10px] border border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50 hover:shadow-sm transition-all cursor-pointer"
                            style={{ fontWeight: 500, color: PRIMARY }}>
                            {s}
                          </motion.button>
                        ))}
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              ))}

              {isTyping && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2.5">
                  <motion.div animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 1, repeat: Infinity }}>
                    <OwlAvatar size={28} mood="thinking" />
                  </motion.div>
                  <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-md shadow-sm">
                    <TypingIndicator />
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* ═══ Quick Actions ═══ */}
            <div className={`shrink-0 border-t px-4 py-2 ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-white'}`}>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                {[
                  { icon: BarChart3, label: 'Tổng quan', query: 'Tổng quan hôm nay' },
                  { icon: Users, label: 'Quá tải', query: 'Ai đang quá tải?' },
                  { icon: Zap, label: 'Phân bổ', query: 'Gợi ý phân bổ' },
                  { icon: Briefcase, label: 'Dự án', query: 'Dự án đang chạy' },
                  { icon: TrendingUp, label: 'ROI', query: 'Hiệu suất team' },
                  { icon: AlertTriangle, label: 'Alerts', query: 'Cảnh báo hiện tại' },
                  { icon: Lightbulb, label: 'Help', query: 'Bạn giúp được gì?' },
                ].map((a, i) => (
                  <button key={i} onClick={() => sendMessage(a.query)} disabled={isTyping || !!streamingId}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] transition-all whitespace-nowrap shrink-0 disabled:opacity-40 ${isDark ? 'text-gray-400 bg-gray-800 border-gray-700 hover:bg-gray-700 hover:border-gray-600' : 'text-gray-500 bg-gray-50 hover:bg-gray-100 border border-gray-100 hover:border-gray-200'}`}
                    style={{ fontWeight: 500 }}>
                    <a.icon className="w-3 h-3" />{a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ═══ Input ═══ */}
            <form onSubmit={handleSubmit} className={`shrink-0 border-t p-3 ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-white'}`}>
              <div className="flex items-center gap-2">
                <div className={`flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border focus-within:border-blue-300 focus-within:shadow-sm transition-all ${isDark ? 'bg-gray-800 border-gray-700 focus-within:bg-gray-800' : 'bg-gray-50 border-gray-200 focus-within:bg-white'}`}>
                  <input ref={inputRef} type="text" value={input} onChange={(e) => setInput(e.target.value)}
                    placeholder="Hỏi BAnalyst... (vd: info An, tổng quan, quá tải)"
                    className={`flex-1 bg-transparent outline-none text-[12.5px] ${isDark ? 'text-gray-200 placeholder:text-gray-600' : 'text-gray-700 placeholder:text-gray-400'}`}
                    disabled={isTyping || !!streamingId} />
                  <Search className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                </div>
                <motion.button type="submit" disabled={!input.trim() || isTyping || !!streamingId}
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md disabled:opacity-40 disabled:shadow-none transition-all"
                  style={{ background: input.trim() && !isTyping && !streamingId ? `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})` : '#d1d5db' }}>
                  <Send className="w-4 h-4" />
                </motion.button>
              </div>
              <div className="flex items-center justify-between mt-2 px-1">
                <p className="text-[9px] text-gray-300">BAnalyst v2.0 • Powered by BA Smart Hub</p>
                <div className="flex items-center gap-1 text-[9px] text-gray-300">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: currentMood === 'alert' ? '#ef4444' : '#10b981' }} />
                  {moodLabel[currentMood]}
                </div>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* FAB */}
      <motion.button onClick={() => setIsOpen(true)} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
        className="fixed bottom-6 right-6 z-[30] group" style={{ display: isOpen ? 'none' : 'block' }}>
        <div className="relative">
          <motion.div animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }} transition={{ duration: 2, repeat: Infinity }}
            className="absolute inset-0 rounded-2xl" style={{ background: PRIMARY }} />
          <div className="relative w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl border border-white/20"
            style={{ background: `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})` }}>
            <div className="relative">
              <OwlAvatar size={34} mood={currentMood} />
              <motion.div animate={{ rotate: [0, 20, -20, 0], scale: [1, 1.3, 1] }} transition={{ duration: 3, repeat: Infinity }}
                className="absolute -top-1.5 -right-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              </motion.div>
            </div>
          </div>
          <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            <div className="px-3 py-2 rounded-xl bg-gray-900 text-white text-[11px] whitespace-nowrap shadow-lg" style={{ fontWeight: 500 }}>
              Chat với BAnalyst 🦉
              <div className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 bg-gray-900 rotate-45" />
            </div>
          </div>
        </div>
      </motion.button>
      {createPortal(panelContent, document.body)}
    </>
  );
}