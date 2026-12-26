import { badRequest } from '../utils/errors.js';

const toDetails = (issues) =>
  issues.map((issue) => ({
    // For unknown keys Zod reports the parent path; name the offending keys instead.
    path: issue.code === 'unrecognized_keys' ? issue.keys.join(', ') : issue.path.join('.'),
    message: issue.code === 'unrecognized_keys' ? 'This field is not accepted.' : issue.message,
  }));

/**
 * Parses request parts with Zod and exposes only the parsed result on `req.valid`.
 * Controllers read `req.valid`, never the raw body or query, which rules out mass assignment
 * and MongoDB operator injection.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const valid = {};
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        const details = toDetails(result.error.issues);
        throw part === 'params'
          ? badRequest('INVALID_ID', 'That identifier is not valid.', details)
          : badRequest('VALIDATION_ERROR', 'Please check your input.', details);
      }
      valid[part] = result.data;
    }
    req.valid = valid;
    next();
  };
}
