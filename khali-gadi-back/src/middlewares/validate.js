import { ApiError } from '../utils/ApiError.js';

// Usage: validate({ query: zodSchema, body: zodSchema, params: zodSchema })
// Parsed (coerced, stripped) values are placed on req.validated.
export const validate = (schemas) => (req, _res, next) => {
  req.validated = {};
  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key] ?? {});
    if (!result.success) {
      return next(ApiError.badRequest('Validation failed', result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }))));
    }
    req.validated[key] = result.data;
  }
  next();
};
