import { verifyToken } from '../utils/jwt.js';
import { userRepository } from '../repositories/UserRepository.js';

export const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'fail',
        code: 'UNAUTHORIZED',
        message: 'Access denied. Bearer token missing.',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const user = await userRepository.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        status: 'fail',
        code: 'USER_NOT_FOUND',
        message: 'Invalid session. User no longer exists.',
      });
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'fail',
        code: 'TOKEN_EXPIRED',
        message: 'Session expired. Please log in again.',
      });
    }

    return res.status(401).json({
      status: 'fail',
      code: 'INVALID_TOKEN',
      message: 'Invalid or corrupted authentication token.',
    });
  }
};
