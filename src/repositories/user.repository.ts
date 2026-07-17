import { Prisma, User, UserRole } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * User Repository — data access layer for user operations.
 *
 * All database queries are encapsulated here, keeping the service
 * layer free from Prisma-specific concerns.
 */
export class UserRepository {
  /**
   * Create a new user.
   */
  async create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  }

  /**
   * Find a user by email.
   */
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  /**
   * Find a user by ID.
   */
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  /**
   * Find all users with optional role filter.
   */
  async findAll(params: {
    role?: UserRole;
    skip?: number;
    take?: number;
  }): Promise<{ users: User[]; total: number }> {
    const where: Prisma.UserWhereInput = {};
    if (params.role) where.role = params.role;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          password: false,
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { users: users as unknown as User[], total };
  }
}

export const userRepository = new UserRepository();
