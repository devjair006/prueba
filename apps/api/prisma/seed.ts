import { PrismaClient, Priority, ProjectStatus, TaskStatus, TaskType, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 10);

  const client = await prisma.client.upsert({
    where: { id: "11111111-1111-1111-1111-111111111111" },
    update: {},
    create: {
      id: "11111111-1111-1111-1111-111111111111",
      name: "Acme Corp",
      description: "Cliente enterprise demo"
    }
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@agency.com" },
    update: {},
    create: {
      fullName: "Admin Interno",
      email: "admin@agency.com",
      passwordHash,
      role: UserRole.ADMIN
    }
  });

  const pm = await prisma.user.upsert({
    where: { email: "pm@agency.com" },
    update: {},
    create: {
      fullName: "Project Manager",
      email: "pm@agency.com",
      passwordHash,
      role: UserRole.PROJECT_MANAGER
    }
  });

  const dev = await prisma.user.upsert({
    where: { email: "dev@agency.com" },
    update: {},
    create: {
      fullName: "Developer Senior",
      email: "dev@agency.com",
      passwordHash,
      role: UserRole.DEVELOPER
    }
  });

  const clientUser = await prisma.user.upsert({
    where: { email: "cliente@acme.com" },
    update: {},
    create: {
      fullName: "Cliente Acme",
      email: "cliente@acme.com",
      passwordHash,
      role: UserRole.CLIENT,
      clientId: client.id
    }
  });

  const project = await prisma.project.upsert({
    where: { id: "22222222-2222-2222-2222-222222222222" },
    update: {},
    create: {
      id: "22222222-2222-2222-2222-222222222222",
      name: "Plataforma SaaS de Gestión",
      description: "Proyecto demo de gestión y seguimiento",
      status: ProjectStatus.ACTIVE,
      priority: Priority.HIGH,
      clientId: client.id,
      createdById: admin.id,
      startDate: new Date(),
      endEstimated: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
      members: {
        createMany: {
          data: [
            { userId: admin.id, role: UserRole.ADMIN },
            { userId: pm.id, role: UserRole.PROJECT_MANAGER },
            { userId: dev.id, role: UserRole.DEVELOPER }
          ]
        }
      }
    }
  });

  const task1 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: "Implementar autenticación JWT",
      description: "Login, middleware auth y RBAC",
      status: TaskStatus.IN_PROGRESS,
      priority: Priority.HIGH,
      estimatedHours: 8,
      assigneeId: dev.id,
      type: TaskType.NORMAL,
      requiresApproval: false,
      createdById: pm.id,
      startDate: new Date(),
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2)
    }
  });

  const task2 = await prisma.task.create({
    data: {
      projectId: project.id,
      title: "Publicar reporte avanzado para cliente",
      description: "Fuera de alcance inicial, requiere aprobación",
      status: TaskStatus.SCOPE_PENDING_APPROVAL,
      priority: Priority.MEDIUM,
      estimatedHours: 6,
      assigneeId: pm.id,
      type: TaskType.ADDITIONAL,
      requiresApproval: true,
      createdById: pm.id,
      outOfScopeReason: "Nueva solicitud de reportes personalizados"
    }
  });

  await prisma.evidence.createMany({
    data: [
      {
        taskId: task1.id,
        imageUrl: "https://images.unsplash.com/photo-1518773553398-650c184e0bb3",
        description: "Pantalla de login funcional",
        createdById: dev.id
      },
      {
        taskId: task1.id,
        imageUrl: "https://images.unsplash.com/photo-1519389950473-47ba0277781c",
        description: "Panel interno con sesiones activas",
        createdById: dev.id
      }
    ]
  });

  await prisma.timeEntry.create({
    data: {
      taskId: task1.id,
      userId: dev.id,
      startedAt: new Date(Date.now() - 1000 * 60 * 90),
      endedAt: new Date(),
      durationSeconds: 5400
    }
  });

  await prisma.task.update({
    where: { id: task1.id },
    data: { realTimeSeconds: 5400 }
  });

  await prisma.publicLink.create({
    data: {
      token: crypto.randomBytes(18).toString("hex"),
      targetType: "PROJECT",
      projectId: project.id,
      createdById: admin.id
    }
  });

  await prisma.publicLink.create({
    data: {
      token: crypto.randomBytes(18).toString("hex"),
      targetType: "TASK",
      taskId: task1.id,
      createdById: pm.id
    }
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: dev.id,
        type: "TASK_ASSIGNED",
        title: "Nueva tarea asignada",
        body: `Se te asignó: ${task1.title}`
      },
      {
        userId: clientUser.id,
        type: "SCOPE_CHANGE",
        title: "Nueva tarea adicional pendiente",
        body: `Requiere aprobación: ${task2.title}`
      }
    ]
  });

  const existingRule = await prisma.automationRule.findFirst({
    where: {
      name: "Notify client when task is done"
    }
  });

  if (!existingRule) {
    await prisma.automationRule.create({
      data: {
        name: "Notify client when task is done",
        description: "When a task changes to DONE, notify client users automatically.",
        isActive: true,
        triggerEntity: "TASK",
        triggerEvent: "STATUS_CHANGED",
        conditions: {
          toStatus: "DONE"
        },
        actions: [
          {
            type: "EMAIL_CLIENT",
            title: "Task completed: {{taskTitle}}",
            body: "La tarea {{taskTitle}} del proyecto {{projectName}} fue completada."
          }
        ],
        createdById: admin.id
      }
    });
  }

  console.log("Seed ejecutado correctamente");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
