import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Seeding gives you a database you can actually click around in, and — more
// importantly — it is the only way an ADMIN account gets created. The signup
// form always makes residents.
async function main() {
  const password = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@society.test" },
    update: {},
    create: {
      email: "admin@society.test",
      name: "Committee Desk",
      passwordHash: password,
      role: "ADMIN",
    },
  });

  const resident = await prisma.user.upsert({
    where: { email: "resident@society.test" },
    update: {},
    create: {
      email: "resident@society.test",
      name: "Meera Raghavan",
      flatNumber: "B-402",
      passwordHash: password,
      role: "RESIDENT",
    },
  });

  await prisma.setting.upsert({
    where: { key: "overdueThresholdDays" },
    update: {},
    create: { key: "overdueThresholdDays", value: "5" },
  });

  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

  const samples = [
    { title: "Lift stuck between 3rd and 4th floor", category: "LIFT" as const, days: 9, status: "IN_PROGRESS" as const, priority: "HIGH" as const },
    { title: "Corridor light out on B wing", category: "ELECTRICAL" as const, days: 7, status: "OPEN" as const, priority: "LOW" as const },
    { title: "Water seepage in basement parking", category: "PLUMBING" as const, days: 2, status: "OPEN" as const, priority: "MEDIUM" as const },
    { title: "Garbage not collected from 4th floor", category: "HOUSEKEEPING" as const, days: 14, status: "RESOLVED" as const, priority: "MEDIUM" as const },
  ];

  for (const s of samples) {
    const existing = await prisma.complaint.findFirst({ where: { title: s.title } });
    if (existing) continue;
    const c = await prisma.complaint.create({
      data: {
        title: s.title,
        description: `${s.title}. Reported by the resident with details for the technician.`,
        category: s.category,
        status: s.status,
        priority: s.priority,
        residentId: resident.id,
        createdAt: daysAgo(s.days),
        resolvedAt: s.status === "RESOLVED" ? daysAgo(s.days - 3) : null,
      },
    });
    await prisma.complaintEvent.create({
      data: { complaintId: c.id, actorId: resident.id, type: "CREATED", toStatus: "OPEN", note: "Complaint raised.", createdAt: daysAgo(s.days) },
    });
    if (s.status !== "OPEN")
      await prisma.complaintEvent.create({
        data: {
          complaintId: c.id,
          actorId: admin.id,
          type: "STATUS_CHANGED",
          fromStatus: "OPEN",
          toStatus: s.status,
          note: s.status === "RESOLVED" ? "Cleared and verified." : "Technician assigned.",
          createdAt: daysAgo(Math.max(s.days - 2, 0)),
        },
      });
  }

  await prisma.notice.upsert({
    where: { id: "seed-notice-1" },
    update: {},
    create: {
      id: "seed-notice-1",
      title: "Water tank cleaning this Saturday",
      body: "Supply will be off from 10am to 2pm. Please store water in advance.",
      isImportant: true,
      authorId: admin.id,
    },
  });

  console.log("Seeded. Sign in as admin@society.test or resident@society.test (password123).");
}

main().finally(() => prisma.$disconnect());
