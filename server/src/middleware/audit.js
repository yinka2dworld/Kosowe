import { AuditLog } from '../models/index.js';

/**
 * Lightweight audit trail for all authenticated write requests.
 * Fire-and-forget: audit failures must never break the API request.
 */
export function auditLogger(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.on('finish', () => {
      if (!req.user) return;
      const path = req.originalUrl.split('?')[0];
      const segments = path.split('/').filter(Boolean);
      AuditLog.create({
        school: req.user.school || undefined,
        actor: req.user._id,
        actorRole: req.user.role,
        method: req.method,
        path,
        statusCode: res.statusCode,
        ip: req.ip,
        userAgent: req.get('user-agent')?.slice(0, 300),
        entity: segments[2],
        entityId: req.params?.id,
      }).catch((error) => console.warn('[audit] failed to write log:', error.message));
    });
  }
  next();
}
