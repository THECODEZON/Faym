import prisma from '../prisma/client';
import { SaleStatus, PayoutStatus, WithdrawalStatus } from '@prisma/client';

/**
 * Report Service — generates aggregate reports for admins.
 */
export class ReportService {
  /**
   * Generate a comprehensive payout report.
   */
  async getPayoutReport() {
    const [
      totalSales,
      pendingSales,
      approvedSales,
      rejectedSales,
      totalAdvancePayouts,
      completedAdvancePayouts,
      failedAdvancePayouts,
      totalWithdrawals,
      completedWithdrawals,
      failedWithdrawals,
    ] = await Promise.all([
      prisma.sale.count(),
      prisma.sale.count({ where: { status: SaleStatus.PENDING } }),
      prisma.sale.count({ where: { status: SaleStatus.APPROVED } }),
      prisma.sale.count({ where: { status: SaleStatus.REJECTED } }),
      prisma.advancePayout.count(),
      prisma.advancePayout.count({ where: { status: PayoutStatus.COMPLETED } }),
      prisma.advancePayout.count({ where: { status: PayoutStatus.FAILED } }),
      prisma.withdrawal.count(),
      prisma.withdrawal.count({ where: { status: WithdrawalStatus.COMPLETED } }),
      prisma.withdrawal.count({ where: { status: WithdrawalStatus.FAILED } }),
    ]);

    // Aggregate amounts
    const totalCommission = await prisma.sale.aggregate({
      _sum: { commission: true },
    });

    const totalAdvanceAmount = await prisma.advancePayout.aggregate({
      _sum: { amount: true },
      where: { status: PayoutStatus.COMPLETED },
    });

    const totalWithdrawalAmount = await prisma.withdrawal.aggregate({
      _sum: { amount: true },
      where: { status: WithdrawalStatus.COMPLETED },
    });

    return {
      sales: {
        total: totalSales,
        pending: pendingSales,
        approved: approvedSales,
        rejected: rejectedSales,
        totalCommission: totalCommission._sum.commission || 0,
      },
      advancePayouts: {
        total: totalAdvancePayouts,
        completed: completedAdvancePayouts,
        failed: failedAdvancePayouts,
        totalAmount: totalAdvanceAmount._sum.amount || 0,
      },
      withdrawals: {
        total: totalWithdrawals,
        completed: completedWithdrawals,
        failed: failedWithdrawals,
        totalAmount: totalWithdrawalAmount._sum.amount || 0,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}

export const reportService = new ReportService();
