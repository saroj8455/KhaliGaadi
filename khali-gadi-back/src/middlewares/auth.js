import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../modules/auth/auth.service.js';

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = verifyAccessToken(header.slice(7));
  } catch {
    throw new ApiError(401, 'Session expired', undefined, 'TOKEN_EXPIRED');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized();
  if (user.status === 'blocked') throw ApiError.forbidden('This account is blocked');
  return user;
}

export const requireAuth = async (req, _res, next) => {
  try {
    req.user = await resolveUser(req);
    if (!req.user) throw ApiError.unauthorized();
    next();
  } catch (err) {
    next(err);
  }
};

/** Attaches req.user when a valid token is present; never fails for anonymous users. */
export const optionalAuth = async (req, _res, next) => {
  try {
    req.user = await resolveUser(req);
  } catch {
    req.user = null;
  }
  next();
};

export const requireAdmin = (req, _res, next) =>
  req.user?.roles?.includes('admin') ? next() : next(ApiError.forbidden('Admins only'));

/** Name + phone are needed before posting trips or contacting drivers. */
export const requireCompleteProfile = (req, _res, next) =>
  req.user?.name && req.user?.phone
    ? next()
    : next(ApiError.conflict('Please add your name and phone number in your profile first', 'PROFILE_INCOMPLETE'));
