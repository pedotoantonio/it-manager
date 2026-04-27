import { PrismaClient, UserRole, TaskPriority } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || 'admin@itmanager.local' },
    update: {},
    create: {
      email: process.env.ADMIN_EMAIL || 'admin@itmanager.local',
      password: adminPassword,
      name: 'Administrator',
      role: UserRole.ADMIN,
    },
  });

  console.log(`Admin user created: ${admin.email}`);

  // Create default team
  const defaultTeam = await prisma.team.upsert({
    where: { id: 'default-team' },
    update: {},
    create: {
      id: 'default-team',
      name: 'IT Operations',
      description: 'Default IT operations team',
      managerId: admin.id,
    },
  });

  console.log(`Default team created: ${defaultTeam.name}`);

  // Add admin to team
  await prisma.teamMember.upsert({
    where: {
      userId_teamId: {
        userId: admin.id,
        teamId: defaultTeam.id,
      },
    },
    update: {},
    create: {
      userId: admin.id,
      teamId: defaultTeam.id,
      role: 'manager',
    },
  });

  // Create default SLAs
  const slas = [
    {
      id: 'sla-critical',
      name: 'Critical SLA',
      priority: TaskPriority.P1_CRITICAL,
      responseMinutes: 15,
      resolutionHours: 4,
      escalationRules: [
        { afterMinutes: 10, action: 'notify_team_lead' },
        { afterMinutes: 30, action: 'notify_manager' },
        { afterMinutes: 60, action: 'notify_director' },
      ],
      businessHoursOnly: false,
    },
    {
      id: 'sla-high',
      name: 'High Priority SLA',
      priority: TaskPriority.P2_HIGH,
      responseMinutes: 60,
      resolutionHours: 8,
      escalationRules: [
        { afterMinutes: 45, action: 'notify_team_lead' },
        { afterMinutes: 120, action: 'notify_manager' },
      ],
      businessHoursOnly: true,
    },
    {
      id: 'sla-medium',
      name: 'Medium Priority SLA',
      priority: TaskPriority.P3_MEDIUM,
      responseMinutes: 240,
      resolutionHours: 24,
      escalationRules: [{ afterMinutes: 180, action: 'notify_team_lead' }],
      businessHoursOnly: true,
    },
    {
      id: 'sla-low',
      name: 'Low Priority SLA',
      priority: TaskPriority.P4_LOW,
      responseMinutes: 480,
      resolutionHours: 72,
      escalationRules: [],
      businessHoursOnly: true,
    },
  ];

  for (const sla of slas) {
    await prisma.sLA.upsert({
      where: { id: sla.id },
      update: {},
      create: sla,
    });
  }

  console.log('Default SLAs created');

  // Create sample task
  const sampleTask = await prisma.task.upsert({
    where: { id: 'sample-task' },
    update: {},
    create: {
      id: 'sample-task',
      title: 'Benvenuto in IT Manager',
      description:
        'Questo \u00e8 un task di esempio. Puoi modificarlo o eliminarlo.\n\n**Funzionalit\u00e0 disponibili:**\n- Gestione task con progress tracking\n- Priority inbox automatica\n- Notifiche Telegram\n- Gestione team e workload',
      status: 'BACKLOG',
      priority: TaskPriority.P4_LOW,
      progressPercent: 0,
      ownerId: admin.id,
      teamId: defaultTeam.id,
      definitionOfDone: 'Familiarizzarsi con le funzionalit\u00e0 del sistema',
    },
  });

  console.log(`Sample task created: ${sampleTask.title}`);

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
