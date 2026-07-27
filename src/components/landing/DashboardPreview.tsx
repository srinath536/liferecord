import {
  LayoutDashboard,
  Clock,
  FileText,
  Pill,
  AlertTriangle,
  Syringe,
  Stethoscope,
  Settings,
  LogOut,
  Bell,
  Home,
  Plus,
  User,
  Activity,
} from "lucide-react";

const sidebarItems = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: Clock, label: "Health Timeline" },
  { icon: FileText, label: "Reports" },
  { icon: Pill, label: "Medications" },
  { icon: AlertTriangle, label: "Allergies" },
  { icon: Syringe, label: "Vaccinations" },
  { icon: Stethoscope, label: "Doctors" },
  { icon: Settings, label: "Settings" },
];

const summaryCards = [
  { label: "Reports", count: 24, icon: FileText },
  { label: "Medications", count: 7, icon: Pill },
  { label: "Allergies", count: 3, icon: AlertTriangle },
  { label: "Vaccinations", count: 12, icon: Syringe },
];

const timelineEvents = [
  {
    title: "Blood Test",
    date: "Mar 12, 2026",
    status: "Normal",
    statusColor: "text-emerald-600 bg-emerald-50",
  },
  {
    title: "MRI Scan",
    date: "Feb 28, 2026",
    status: "View Report",
    statusColor: "text-primary bg-primary-muted",
    link: true,
  },
  {
    title: "Consultation",
    date: "Feb 15, 2026",
    status: "Completed",
    statusColor: "text-slate-500 bg-slate-100",
  },
];

const mobileRecords = [
  { title: "Blood Test", date: "Mar 12" },
  { title: "Chest X-Ray", date: "Feb 28" },
  { title: "Prescription", date: "Feb 15" },
];

export default function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[580px]">
      {/* Web Dashboard */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-primary/10">
        <div className="flex">
          {/* Sidebar */}
          <div className="hidden w-44 shrink-0 bg-primary sm:block">
            <div className="px-4 py-5">
              <span className="text-sm font-bold text-white">LifeRecord</span>
            </div>
            <nav className="space-y-0.5 px-2 pb-4">
              {sidebarItems.map((item) => (
                <div
                  key={item.label}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
                    item.active
                      ? "bg-white/20 font-medium text-white"
                      : "text-white/70"
                  }`}
                >
                  <item.icon size={14} />
                  <span className="truncate">{item.label}</span>
                </div>
              ))}
            </nav>
            <div className="mt-auto border-t border-white/10 px-2 py-3">
              <div className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-white/70">
                <LogOut size={14} />
                Logout
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="min-w-0 flex-1 p-4 sm:p-5">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Hello, Priya Sharma 👋
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Bell size={16} className="text-slate-400" />
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500" />
                </div>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-muted text-xs font-semibold text-primary">
                  PS
                </div>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {summaryCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <card.icon size={12} className="text-primary" />
                    <span className="text-[10px] text-primary hover:underline">
                      View all
                    </span>
                  </div>
                  <p className="text-lg font-bold text-slate-800">{card.count}</p>
                  <p className="text-[10px] text-slate-500">{card.label}</p>
                </div>
              ))}
            </div>

            {/* Health Timeline */}
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Health Timeline
              </p>
              <div className="space-y-2">
                {timelineEvents.map((event) => (
                  <div
                    key={event.title}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-primary" />
                      <div>
                        <p className="text-xs font-medium text-slate-800">
                          {event.title}
                        </p>
                        <p className="text-[10px] text-slate-400">{event.date}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${event.statusColor} ${event.link ? "cursor-pointer hover:underline" : ""}`}
                    >
                      {event.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile App Mockup */}
      <div className="absolute -bottom-6 -right-4 w-[160px] overflow-hidden rounded-[24px] border-4 border-slate-800 bg-white shadow-2xl sm:-right-8 sm:w-[180px]">
        {/* Phone notch */}
        <div className="flex items-center justify-center bg-slate-800 py-1.5">
          <div className="h-1 w-12 rounded-full bg-slate-600" />
        </div>

        <div className="px-3 py-3">
          <p className="text-center text-[10px] font-semibold text-slate-700">
            Health Score
          </p>

          {/* Score Ring */}
          <div className="relative mx-auto my-2 flex h-16 w-16 items-center justify-center">
            <svg className="absolute h-full w-full -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="#eaf8f8"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="#006d77"
                strokeWidth="3"
                strokeDasharray="85 100"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-lg font-bold text-primary">85</span>
          </div>

          <p className="mb-2 text-[10px] font-semibold text-slate-700">
            Recent Records
          </p>
          <div className="space-y-1.5">
            {mobileRecords.map((record) => (
              <div
                key={record.title}
                className="flex items-center justify-between rounded-lg bg-primary-subtle px-2 py-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <Activity size={10} className="text-primary" />
                  <span className="text-[9px] font-medium text-slate-700">
                    {record.title}
                  </span>
                </div>
                <span className="text-[8px] text-slate-400">{record.date}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="flex items-center justify-around border-t border-slate-100 px-2 py-2">
          <Home size={12} className="text-primary" />
          <Clock size={12} className="text-slate-400" />
          <div className="-mt-4 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-md">
            <Plus size={14} />
          </div>
          <FileText size={12} className="text-slate-400" />
          <User size={12} className="text-slate-400" />
        </div>
      </div>
    </div>
  );
}
