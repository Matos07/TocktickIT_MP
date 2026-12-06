import bcrypt from "bcryptjs";
import { getPrisma } from "../src/prisma.js";

// ---------------------------------------------------------------------------
// Lab 3 — Issue 2: idempotent seed for Users (with hashed passwords), plus
// example Tickets, Public Comments, and Internal Notes.
// Safe to run multiple times; upsert on unique fields avoids duplicate rows.
//
// SEEDED CREDENTIALS ARE FOR LOCAL DEVELOPMENT ONLY. Every seeded user has
// mustChangePassword: true except where noted, and these are not real
// secrets — never reuse them outside this course project.
// ---------------------------------------------------------------------------

const SEED_PASSWORD = "Password123!"; // meets BR-11; every user must change it at first login

async function main() {
  const prisma = getPrisma();

  // ── Lab 1: IT request categories (unchanged) ────────────────────────────
  const categoryNames = ["Account and Access", "Hardware", "Software", "Network"];
  for (const name of categoryNames) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`✔  Seeded ${categoryNames.length} categories`);

  // ── Related Systems (unchanged) ──────────────────────────────────────────
  const systems = [
    { name: "Corporate Laptop", isActive: true },
    { name: "VPN", isActive: true },
    { name: "Email / Microsoft 365", isActive: true },
    { name: "HR System (Workday)", isActive: true },
    { name: "ERP (SAP)", isActive: true },
    { name: "Wi-Fi / Network Access", isActive: true },
    { name: "Legacy Ticketing System", isActive: false },
  ];
  for (const s of systems) {
    await prisma.relatedSystem.upsert({ where: { name: s.name }, update: { isActive: s.isActive }, create: s });
  }
  console.log(`✔  Seeded ${systems.length} related systems`);

  // ── Users ─────────────────────────────────────────────────────────────
  // BR-27: migrated Lab 2 Requesters become role REQUESTER.
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

  const users = [
    // 4 active Requesters (migrated from Lab 2) + 1 inactive
    { name: "Jennifer Anderson", email: "jennifer.anderson@example.com", role: "REQUESTER" as const, isActive: true },
    { name: "Marcus Chen", email: "marcus.chen@example.com", role: "REQUESTER" as const, isActive: true },
    { name: "Priya Nair", email: "priya.nair@example.com", role: "REQUESTER" as const, isActive: true },
    { name: "Lucas Ferreira", email: "lucas.ferreira@example.com", role: "REQUESTER" as const, isActive: true },
    { name: "Sofia Dupont", email: "sofia.dupont@example.com", role: "REQUESTER" as const, isActive: false },
    // 3 active IT Staff + 1 inactive
    { name: "Michael Brown", email: "michael.brown@example.com", role: "IT_STAFF" as const, isActive: true },
    { name: "Sarah Johnson", email: "sarah.johnson@example.com", role: "IT_STAFF" as const, isActive: true },
    { name: "David Lee", email: "david.lee@example.com", role: "IT_STAFF" as const, isActive: true },
    { name: "Kevin Patel", email: "kevin.patel@example.com", role: "IT_STAFF" as const, isActive: false },
    // 1 active Administrator
    { name: "Alex Thompson", email: "alex.thompson@example.com", role: "ADMINISTRATOR" as const, isActive: true },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, isActive: u.isActive, passwordHash, mustChangePassword: true },
      create: { ...u, passwordHash, mustChangePassword: true },
    });
  }
  console.log(`✔  Seeded ${users.length} users (passwords: "${SEED_PASSWORD}", must change at first login)`);

  // ── Example Tickets, distributed across status/owner/priority ──────────
  const category = await prisma.category.findFirstOrThrow({ where: { name: "Hardware" } });
  const networkCategory = await prisma.category.findFirstOrThrow({ where: { name: "Network" } });
  const softwareCategory = await prisma.category.findFirstOrThrow({ where: { name: "Software" } });
  const accessCategory = await prisma.category.findFirstOrThrow({ where: { name: "Account and Access" } });
  const relatedSystem = await prisma.relatedSystem.findFirstOrThrow({ where: { name: "Corporate Laptop" } });
  const vpnSystem = await prisma.relatedSystem.findFirstOrThrow({ where: { name: "VPN" } });
  const emailSystem = await prisma.relatedSystem.findFirstOrThrow({ where: { name: "Email / Microsoft 365" } });
  const jennifer = await prisma.user.findUniqueOrThrow({ where: { email: "jennifer.anderson@example.com" } });
  const marcus = await prisma.user.findUniqueOrThrow({ where: { email: "marcus.chen@example.com" } });
  const michael = await prisma.user.findUniqueOrThrow({ where: { email: "michael.brown@example.com" } });
  const sarah = await prisma.user.findUniqueOrThrow({ where: { email: "sarah.johnson@example.com" } });
  const david = await prisma.user.findUniqueOrThrow({ where: { email: "david.lee@example.com" } });

  const seedTickets = [
    {
      ticketNumber: "TKT-SEED-000001",
      requesterId: jennifer.id,
      ticketOwnerId: michael.id,
      categoryId: category.id,
      relatedSystemId: relatedSystem.id,
      summary: "Laptop battery drains quickly",
      description: "Battery drains much faster than usual, started after last week's update.",
      requestedPriority: "MEDIUM" as const,
      itPriority: "MEDIUM" as const,
      currentStatus: "IN_PROGRESS" as const,
    },
    {
      ticketNumber: "TKT-SEED-000002",
      requesterId: marcus.id,
      ticketOwnerId: null,
      categoryId: networkCategory.id,
      relatedSystemId: vpnSystem.id,
      summary: "Cannot connect to VPN",
      description: "VPN client fails to connect since this morning.",
      requestedPriority: "HIGH" as const,
      itPriority: null,
      currentStatus: "NEW" as const,
    },
    {
      ticketNumber: "TKT-SEED-000003",
      requesterId: jennifer.id,
      ticketOwnerId: sarah.id,
      categoryId: accessCategory.id,
      relatedSystemId: relatedSystem.id,
      summary: "New employee setup request",
      description: "Need a laptop and accounts provisioned for a new hire starting Monday.",
      requestedPriority: "LOW" as const,
      itPriority: "LOW" as const,
      currentStatus: "RESOLVED" as const,
    },
    {
      ticketNumber: "TKT-SEED-000004",
      requesterId: jennifer.id,
      ticketOwnerId: michael.id,
      categoryId: softwareCategory.id,
      relatedSystemId: emailSystem.id,
      summary: "Outlook calendar sync delay",
      description: "Calendar invites take over 30 minutes to appear on mobile.",
      requestedPriority: "MEDIUM" as const,
      itPriority: "HIGH" as const,
      currentStatus: "WAITING_FOR_REQUESTER" as const,
    },
    {
      ticketNumber: "TKT-SEED-000005",
      requesterId: marcus.id,
      ticketOwnerId: david.id,
      categoryId: category.id,
      relatedSystemId: relatedSystem.id,
      summary: "External monitor flickering",
      description: "Displayport connection drops intermittently when docked.",
      requestedPriority: "MEDIUM" as const,
      itPriority: "MEDIUM" as const,
      currentStatus: "OPEN" as const,
    },
    {
      ticketNumber: "TKT-SEED-000006",
      requesterId: jennifer.id,
      ticketOwnerId: sarah.id,
      categoryId: accessCategory.id,
      relatedSystemId: emailSystem.id,
      summary: "Shared mailbox access",
      description: "Access granted and verified for finance-support shared mailbox.",
      requestedPriority: "LOW" as const,
      itPriority: "LOW" as const,
      currentStatus: "CLOSED" as const,
    },
    {
      ticketNumber: "TKT-SEED-000007",
      requesterId: marcus.id,
      ticketOwnerId: michael.id,
      categoryId: networkCategory.id,
      relatedSystemId: vpnSystem.id,
      summary: "VPN disconnects after sleep",
      description: "Issue returned after OS patch; reopened for further investigation.",
      requestedPriority: "HIGH" as const,
      itPriority: "HIGH" as const,
      currentStatus: "REOPENED" as const,
    },
    {
      ticketNumber: "TKT-SEED-000008",
      requesterId: marcus.id,
      ticketOwnerId: null,
      categoryId: softwareCategory.id,
      relatedSystemId: relatedSystem.id,
      summary: "Duplicate software install request",
      description: "Submitted twice by mistake; cancelled.",
      requestedPriority: "LOW" as const,
      itPriority: "LOW" as const,
      currentStatus: "CANCELLED" as const,
    },
  ];

  for (const t of seedTickets) {
    await prisma.ticket.upsert({
      where: { ticketNumber: t.ticketNumber },
      update: {},
      create: t,
    });
  }
  console.log(`✔  Seeded ${seedTickets.length} example tickets (all 8 statuses)`);

  // ── Example Public Comment + Internal Note (non-sensitive) ─────────────
  const ticketOne = await prisma.ticket.findUniqueOrThrow({ where: { ticketNumber: "TKT-SEED-000001" } });
  const ticketThree = await prisma.ticket.findUniqueOrThrow({ where: { ticketNumber: "TKT-SEED-000003" } });

  const existingComment = await prisma.publicComment.findFirst({ where: { ticketId: ticketOne.id } });
  if (!existingComment) {
    await prisma.publicComment.create({
      data: { ticketId: ticketOne.id, authorId: michael.id, content: "We are investigating the issue on your device. We'll update you shortly." },
    });
  }

  const existingNote = await prisma.internalNote.findFirst({ where: { ticketId: ticketOne.id } });
  if (!existingNote) {
    await prisma.internalNote.create({
      data: { ticketId: ticketOne.id, authorId: michael.id, content: "Checked battery health report — likely needs hardware replacement, ordering a part." },
    });
  }
  console.log("✔  Seeded example Public Comment and Internal Note");

  // ── Lab 4: Example Actions Taken (0, 1, and multiple per Ticket) ───────
  // TKT-SEED-000002 intentionally has 0 Actions Taken.
  // TKT-SEED-000003 has 1 Action Taken.
  // TKT-SEED-000001 has 2 Actions Taken (including BR-02: Sarah acts on Michael's Ticket).
  const existingActionOne = await prisma.actionTaken.findFirst({ where: { ticketId: ticketOne.id } });
  if (!existingActionOne) {
    await prisma.actionTaken.createMany({
      data: [
        {
          ticketId: ticketOne.id,
          performedById: michael.id,
          actionDateTime: new Date("2026-12-01T09:30:00.000Z"),
          description: "Ran powercfg battery diagnostics and updated BIOS firmware.",
          result: "Battery wear at 42%; BIOS updated to v2.14.",
          followUpRequired: true,
          followUpNote: "Verify discharge rate after 24 hours of normal use.",
          attachmentNotes: "battery-report.pdf",
        },
        {
          ticketId: ticketOne.id,
          performedById: sarah.id,
          actionDateTime: new Date("2026-12-02T14:15:00.000Z"),
          description: "Prepared replacement battery unit in IT stockroom.",
          result: "Spare battery reserved and tested.",
          followUpRequired: false,
          followUpNote: null,
          attachmentNotes: null,
        },
      ],
    });
  }

  const existingActionThree = await prisma.actionTaken.findFirst({ where: { ticketId: ticketThree.id } });
  if (!existingActionThree) {
    await prisma.actionTaken.create({
      data: {
        ticketId: ticketThree.id,
        performedById: sarah.id,
        actionDateTime: new Date("2026-12-03T11:00:00.000Z"),
        description: "Provisioned laptop image and created Microsoft 365 account.",
        result: "Device ready for pickup at IT desk.",
        followUpRequired: false,
        followUpNote: null,
        attachmentNotes: "onboarding-checklist.pdf",
      },
    });
  }
  console.log("✔  Seeded example Actions Taken (0, 1, and multiple per Ticket)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await getPrisma().$disconnect();
  });