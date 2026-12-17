import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config.js';
import { HttpError } from './errors.js';

const { cloudName, apiKey, apiSecret, folder } = config.cloudinary;
export const cloudinaryEnabled = Boolean(cloudName && apiKey && apiSecret);

cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });

/**
 * Sube un archivo (Buffer o ruta local) a Cloudinary.
 * @param {Buffer | string} source
 * @param {{ subfolder: string, publicId?: string, private?: boolean, overwrite?: boolean }} opts
 *   private=true → tipo "authenticated": la imagen solo se ve con URL firmada (comprobantes de pago).
 */
export const uploadImage = (source, opts) => {
  if (!cloudinaryEnabled) throw new HttpError(503, 'Cloudinary is not configured on the server');
  const options = {
    folder: `${folder}/${opts.subfolder}`,
    public_id: opts.publicId,
    overwrite: opts.overwrite ?? true,
    resource_type: 'image',
    type: opts.private ? 'authenticated' : 'upload',
  };
  if (typeof source === 'string') return cloudinary.uploader.upload(source, options);
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => (err ? reject(err) : resolve(result)));
    stream.end(source);
  });
};

export const deleteImage = (publicId, { private: isPrivate = false } = {}) =>
  cloudinaryEnabled
    ? cloudinary.uploader.destroy(publicId, { type: isPrivate ? 'authenticated' : 'upload', invalidate: true })
    : Promise.resolve();

/** URL firmada y temporal (1 h) para ver un comprobante privado. */
export const signedPrivateUrl = (publicId, format = 'jpg') =>
  cloudinary.utils.private_download_url(publicId, format, {
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
  });

/** URL optimizada (formato y calidad automáticos) de una imagen pública. */
export const optimizedUrl = (publicId, version, width = 800) =>
  cloudinary.url(publicId, {
    secure: true,
    version,
    urlAnalytics: false,
    transformation: [{ width, crop: 'limit', fetch_format: 'auto', quality: 'auto' }],
  });

/**
 * URL firmada (10 min) para descargar/ver un PDF.
 * La cuenta de Cloudinary bloquea la entrega pública de PDFs, pero la API de descarga firmada sí los sirve.
 */
export const signedPdfUrl = (publicId, { attachment = false } = {}) =>
  cloudinary.utils.private_download_url(publicId, 'pdf', {
    type: 'upload',
    attachment,
    expires_at: Math.floor(Date.now() / 1000) + 600,
  });

/** Página N de un PDF (subido como resource_type image) renderizada como imagen pública. */
export const pdfPageUrl = (publicId, version, page, width = 1200) =>
  cloudinary.url(publicId, {
    secure: true,
    version,
    urlAnalytics: false,
    transformation: [{ page, width, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
  });
