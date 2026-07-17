import { Brand, Prisma } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * Brand Repository — data access for brand entities.
 */
export class BrandRepository {
  async create(data: Prisma.BrandCreateInput): Promise<Brand> {
    return prisma.brand.create({ data });
  }

  async findById(id: string): Promise<Brand | null> {
    return prisma.brand.findUnique({ where: { id } });
  }

  async findAll(): Promise<Brand[]> {
    return prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }
}

export const brandRepository = new BrandRepository();
