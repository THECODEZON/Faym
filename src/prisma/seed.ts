import { PrismaClient, UserRole, SaleStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Seed script — populates the database with sample data.
 *
 * Creates:
 * - 2 users (1 admin, 1 regular)
 * - 3 brands
 * - 5 sales in various statuses
 * - Wallets for both users
 *
 * Run with: npm run prisma:seed
 */
async function main(): Promise<void> {
  console.log('🌱 Seeding database...');

  // Clean existing data
  await prisma.reconciliationLog.deleteMany();
  await prisma.walletTransaction.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.advancePayout.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.user.deleteMany();

  // ── Users ────────────────────────────────────
  const hashedPassword = await bcrypt.hash('Password123!', 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@payouts.com',
      password: hashedPassword,
      name: 'Admin User',
      role: UserRole.ADMIN,
    },
  });

  const user = await prisma.user.create({
    data: {
      email: 'user@payouts.com',
      password: hashedPassword,
      name: 'John Doe',
      role: UserRole.USER,
    },
  });

  console.log(`  ✓ Created users: ${admin.email}, ${user.email}`);

  // ── Brands ───────────────────────────────────
  const brands = await Promise.all([
    prisma.brand.create({
      data: { name: 'TechCorp', description: 'Technology products and services' },
    }),
    prisma.brand.create({
      data: { name: 'FashionHub', description: 'Premium fashion and accessories' },
    }),
    prisma.brand.create({
      data: { name: 'HomeGoods', description: 'Home and lifestyle products' },
    }),
  ]);

  console.log(`  ✓ Created ${brands.length} brands`);

  // ── Sales ────────────────────────────────────
  const sales = await Promise.all([
    prisma.sale.create({
      data: {
        userId: user.id,
        brandId: brands[0].id,
        amount: 1000.0,
        commission: 150.0,
        status: SaleStatus.PENDING,
        description: 'TechCorp Q1 Campaign',
        externalRef: 'EXT-001',
      },
    }),
    prisma.sale.create({
      data: {
        userId: user.id,
        brandId: brands[1].id,
        amount: 2500.0,
        commission: 375.0,
        status: SaleStatus.PENDING,
        description: 'FashionHub Summer Collection',
        externalRef: 'EXT-002',
      },
    }),
    prisma.sale.create({
      data: {
        userId: user.id,
        brandId: brands[2].id,
        amount: 500.0,
        commission: 75.0,
        status: SaleStatus.PENDING,
        description: 'HomeGoods Kitchen Range',
        externalRef: 'EXT-003',
      },
    }),
    prisma.sale.create({
      data: {
        userId: user.id,
        brandId: brands[0].id,
        amount: 3000.0,
        commission: 450.0,
        status: SaleStatus.PENDING,
        description: 'TechCorp Enterprise Deal',
        externalRef: 'EXT-004',
      },
    }),
    prisma.sale.create({
      data: {
        userId: user.id,
        brandId: brands[1].id,
        amount: 800.0,
        commission: 120.0,
        status: SaleStatus.PENDING,
        description: 'FashionHub Winter Preview',
        externalRef: 'EXT-005',
      },
    }),
  ]);

  console.log(`  ✓ Created ${sales.length} sales`);

  // ── Wallets ──────────────────────────────────
  await prisma.wallet.create({
    data: { userId: admin.id, balance: 0 },
  });

  await prisma.wallet.create({
    data: { userId: user.id, balance: 0 },
  });

  console.log('  ✓ Created wallets for all users');

  console.log('\n✅ Seeding complete!\n');
  console.log('Login credentials:');
  console.log('  Admin: admin@payouts.com / Password123!');
  console.log('  User:  user@payouts.com  / Password123!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
