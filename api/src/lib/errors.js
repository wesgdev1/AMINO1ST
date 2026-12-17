export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message Mensaje apto para mostrar al usuario (inglés).
   * @param {unknown} [details]
   */
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const badRequest = (message, details) => new HttpError(400, message, details);
