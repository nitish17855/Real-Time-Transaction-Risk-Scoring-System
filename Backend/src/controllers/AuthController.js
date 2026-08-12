import { registerSchema, loginSchema, updateProfileSchema } from '../validators/authValidator.js';
import { authService } from '../services/AuthService.js';

export class AuthController {
  async register(req, res, next) {
    try {
      const validatedData = registerSchema.parse(req.body);
      const result = await authService.register(validatedData);

      return res.status(201).json({
        status: 'success',
        message: 'User registered successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await authService.login(validatedData);

      return res.status(200).json({
        status: 'success',
        message: 'Authentication successful',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req, res, next) {
    try {
      const userId = req.user.id;
      const profile = await authService.getProfile(userId);

      return res.status(200).json({
        status: 'success',
        data: { user: profile },
      });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = updateProfileSchema.parse(req.body);
      const updatedProfile = await authService.updateProfile(userId, validatedData);

      return res.status(200).json({
        status: 'success',
        message: 'Profile updated successfully',
        data: { user: updatedProfile },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
