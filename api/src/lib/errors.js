export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message Mensaje apto para mostrar al usuario (español).
   * @param {unknown} [details]
   */
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = 'Recurso') => new HttpError(404, `${what} no encontrado`);
export const badRequest = (message, details) => new HttpError(400, message, details);
