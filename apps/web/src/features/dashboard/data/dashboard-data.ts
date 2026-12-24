export type UserRole = string

export type UserStatus = "Active" | "Suspended" | "Inactive"

export interface DashboardUser {
  id: string
  name: string
  email: string
  role: UserRole
  status: UserStatus
  department: string
  lastActive: string
}

export interface AuditEvent {
  id: string
  actor: string
  action: string
  target: string
  timestamp: string
  severity: "info" | "warning" | "success"
}

export interface TrafficPoint {
  day: string
  logins: number
  actions: number
}

export const INITIAL_USERS: DashboardUser[] = [
  {
    id: "usr-01",
    name: "Nadia Pratama",
    email: "nadia.pratama@company.id",
    role: "Super Admin",
    status: "Active",
    department: "Platform",
    lastActive: "2 mins ago",
  },
  {
    id: "usr-02",
    name: "Rizky Mahendra",
    email: "rizky.mahendra@company.id",
    role: "Admin",
    status: "Active",
    department: "Security",
    lastActive: "18 mins ago",
  },
  {
    id: "usr-03",
    name: "Siti Rahmawati",
    email: "siti.rahma@company.id",
    role: "Admin",
    status: "Active",
    department: "Operations",
    lastActive: "1 hour ago",
  },
  {
    id: "usr-04",
    name: "Bima Santoso",
    email: "bima.santoso@company.id",
    role: "User",
    status: "Inactive",
    department: "Product",
    lastActive: "Pending invite",
  },
  {
    id: "usr-05",
    name: "Dewi Lestari",
    email: "dewi.lestari@company.id",
    role: "User",
    status: "Active",
    department: "Finance",
    lastActive: "3 hours ago",
  },
  {
    id: "usr-06",
    name: "Arif Wijaya",
    email: "arif.wijaya@company.id",
    role: "User",
    status: "Suspended",
    department: "Support",
    lastActive: "5 days ago",
  },
  {
    id: "usr-07",
    name: "Clara Tanoto",
    email: "clara.tanoto@company.id",
    role: "User",
    status: "Active",
    department: "Marketing",
    lastActive: "Yesterday",
  },
]

export const INITIAL_AUDIT_EVENTS: AuditEvent[] = [
  {
    id: "aud-1",
    actor: "Nadia Pratama",
    action: "Updated role policy",
    target: "Security Settings",
    timestamp: "10 mins ago",
    severity: "info",
  },
  {
    id: "aud-2",
    actor: "Rizky Mahendra",
    action: "Suspended account",
    target: "Arif Wijaya",
    timestamp: "2 hours ago",
    severity: "warning",
  },
  {
    id: "aud-3",
    actor: "Nadia Pratama",
    action: "Invited new editor",
    target: "bima.santoso@company.id",
    timestamp: "Yesterday",
    severity: "success",
  },
  {
    id: "aud-4",
    actor: "Siti Rahmawati",
    action: "Exported monthly report",
    target: "Operations Q4",
    timestamp: "2 days ago",
    severity: "info",
  },
]

export const WEEKLY_TRAFFIC: TrafficPoint[] = [
  { day: "Mon", logins: 142, actions: 310 },
  { day: "Tue", logins: 189, actions: 420 },
  { day: "Wed", logins: 175, actions: 390 },
  { day: "Thu", logins: 230, actions: 510 },
  { day: "Fri", logins: 264, actions: 590 },
  { day: "Sat", logins: 118, actions: 240 },
  { day: "Sun", logins: 96, actions: 195 },
]
