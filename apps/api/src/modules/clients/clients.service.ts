import { prisma } from "../../config/prisma.js";
import { hashPassword } from "../../utils/password.js";

type CreateClientInput = {
  name: string;
  description?: string;
  contact?: {
    fullName: string;
    email: string;
    password: string;
  };
};

type UpdateClientInput = {
  name?: string;
  description?: string | null;
};

type CreateClientUserInput = {
  fullName: string;
  email: string;
  password: string;
  isActive?: boolean;
};

export async function listClients() {
  return prisma.client.findMany({
    include: {
      _count: {
        select: {
          projects: true,
          users: true
        }
      },
      users: {
        where: {
          role: "CLIENT"
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
          createdAt: true
        },
        orderBy: {
          createdAt: "desc"
        },
        take: 10
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function createClient(input: CreateClientInput) {
  const contactPasswordHash = input.contact ? await hashPassword(input.contact.password) : null;

  const client = await prisma.client.create({
    data: {
      name: input.name,
      description: input.description,
      users: input.contact
        ? {
            create: {
              fullName: input.contact.fullName,
              email: input.contact.email,
              passwordHash: contactPasswordHash!,
              role: "CLIENT",
              isActive: true
            }
          }
        : undefined
    },
    include: {
      _count: {
        select: {
          projects: true,
          users: true
        }
      },
      users: {
        where: {
          role: "CLIENT"
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
          createdAt: true
        },
        orderBy: {
          createdAt: "desc"
        },
        take: 10
      }
    }
  });

  return client;
}

export async function updateClient(clientId: string, input: UpdateClientInput) {
  const exists = await prisma.client.findUnique({ where: { id: clientId } });
  if (!exists) {
    return null;
  }

  return prisma.client.update({
    where: { id: clientId },
    data: {
      name: input.name,
      description: input.description
    },
    include: {
      _count: {
        select: {
          projects: true,
          users: true
        }
      },
      users: {
        where: {
          role: "CLIENT"
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
          createdAt: true
        },
        orderBy: {
          createdAt: "desc"
        },
        take: 10
      }
    }
  });
}

export async function listClientUsers(clientId: string) {
  const exists = await prisma.client.findUnique({ where: { id: clientId } });
  if (!exists) {
    return null;
  }

  return prisma.user.findMany({
    where: {
      clientId,
      role: "CLIENT"
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
      createdAt: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function createClientUser(clientId: string, input: CreateClientUserInput) {
  const exists = await prisma.client.findUnique({ where: { id: clientId } });
  if (!exists) {
    return null;
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.user.create({
    data: {
      clientId,
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      role: "CLIENT",
      isActive: input.isActive ?? true
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
      createdAt: true
    }
  });
}

export async function setClientUserStatus(clientId: string, userId: string, isActive: boolean) {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      clientId,
      role: "CLIENT"
    }
  });

  if (!user) {
    return null;
  }

  return prisma.user.update({
    where: {
      id: userId
    },
    data: {
      isActive
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
      createdAt: true
    }
  });
}
