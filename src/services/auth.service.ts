import bcrypt from 'bcryptjs';
import { User, UserRole } from '@prisma/client';
import { userRepository } from '../repositories/user.repository';
import { walletRepository } from '../repositories/wallet.repository';
import { generateToken } from '../middleware/auth';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { logger } from '../config/logger';
import { RegisterInput, LoginInput } from '../validators/auth.validator';

/**
 * Auth Service — handles user registration and authentication.
 *
 * Security measures:
 * - Passwords hashed with bcrypt (cost factor 12)
 * - JWT tokens with configurable expiry
 * - Wallet auto-created on registration
 */
export class AuthService {
  private readonly SALT_ROUNDS = 12;

  /**
   * Register a new user.
   *
   * Flow:
   * 1. Check email uniqueness
   * 2. Hash password
   * 3. Create user record
   * 4. Auto-create wallet
   * 5. Generate JWT token
   */
  async register(input: RegisterInput): Promise<{ user: Partial<User>; token: string }> {
    // Check if email already exists
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(input.password, this.SALT_ROUNDS);

    // Create user
    const user = await userRepository.create({
      email: input.email,
      password: hashedPassword,
      name: input.name,
      role: UserRole.USER,
    });

    // Auto-create wallet
    await walletRepository.findOrCreateByUserId(user.id);

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    logger.info('User registered', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  /**
   * Authenticate a user and return a JWT token.
   */
  async login(input: LoginInput): Promise<{ user: Partial<User>; token: string }> {
    // Find user by email
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is deactivated');
    }

    // Verify password
    const isValid = await bcrypt.compare(input.password, user.password);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    logger.info('User logged in', { userId: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    };
  }
}

export const authService = new AuthService();
