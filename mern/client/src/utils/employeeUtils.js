export const SENIORITY_LEVELS = ["Intern", "Junior", "Mid", "Senior"];

export const LEVEL_ORDER = {
  intern: 1,
  junior: 2,
  mid: 3,
  senior: 4,
};

export function normalizeLevel(level) {
  if (!level) return "";
  const normalized = level.toString().trim().toLowerCase();
  if (normalized === "intern") return "Intern";
  if (normalized === "junior") return "Junior";
  if (normalized === "mid") return "Mid";
  if (normalized === "senior") return "Senior";
  return level.toString().trim();
}

export function getLevelSortRank(level) {
  if (!level) return 99;
  return LEVEL_ORDER[level.toString().trim().toLowerCase()] ?? 50;
}

export function getLevelBadgeClasses(level) {
  const key = (level || "").toString().trim().toLowerCase();
  switch (key) {
    case "intern":
      return "badge-intern";
    case "junior":
      return "badge-junior";
    case "mid":
      return "badge-mid";
    case "senior":
      return "badge-senior";
    default:
      return "badge-default";
  }
}

export function getInitials(name) {
  if (!name || typeof name !== "string") return "??";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_PALETTES = [
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-indigo-600 text-white",
  "bg-violet-600 text-white",
  "bg-amber-600 text-white",
  "bg-rose-600 text-white",
  "bg-teal-600 text-white",
  "bg-cyan-600 text-white",
];

export function getAvatarColorClass(name) {
  const str = (name || "").trim();
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records, filename = "employees.csv") {
  const headers = ["ID", "Name", "Position", "Level"];
  const rows = records.map((r) => [
    escapeCsvCell(r._id),
    escapeCsvCell(r.name),
    escapeCsvCell(r.position),
    escapeCsvCell(normalizeLevel(r.level)),
  ]);
  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const COMMON_POSITIONS = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "DevOps Engineer",
  "Data Scientist",
  "Product Manager",
  "UX Designer",
  "QA Engineer",
  "Engineering Manager",
  "Security Engineer",
  "Developer Advocate",
];
