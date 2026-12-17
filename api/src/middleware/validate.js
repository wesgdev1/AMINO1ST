import { z } from 'zod';
import { HttpError } from '../lib/errors.js';

/**
 * Valida y reemplaza req.body / req.query con el resultado parseado.
 * @param {{ body?: z.ZodType, query?: z.ZodType, params?: z.ZodType }} schemas
 */
export const validate = (schemas) => (req, _res, next) => {
  for (const key of ['body', 'query', 'params']) {
    const schema = schemas[key];
    if (!schema) continue;
    const result = schema.safeParse(req[key] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const path = issue.path.join('.') || key;
        fields[path] ??= issue.message;
      }
      throw new HttpError(400, 'Please check the information you entered', { fields });
    }
    // En Express 5 req.query es un getter: se redefine para exponer el valor parseado.
    Object.defineProperty(req, key, { value: result.data, writable: true, configurable: true, enumerable: true });
  }
  next();
};
