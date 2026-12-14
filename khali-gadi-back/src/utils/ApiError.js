export class ApiError extends Error {
  constructor(statusCode, message, details, code) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.code = code; // machine-readable code for the frontend, e.g. PROFILE_INCOMPLETE
  }

  static badRequest(msg = 'Bad request', details) { return new ApiError(400, msg, details); }
  static unauthorized(msg = 'Please log in') { return new ApiError(401, msg, undefined, 'UNAUTHORIZED'); }
  static forbidden(msg = 'Not allowed') { return new ApiError(403, msg, undefined, 'FORBIDDEN'); }
  static notFound(msg = 'Not found') { return new ApiError(404, msg); }
  static conflict(msg = 'Conflict', code) { return new ApiError(409, msg, undefined, code); }
  static tooMany(msg = 'Too many requests') { return new ApiError(429, msg, undefined, 'RATE_LIMITED'); }
}
