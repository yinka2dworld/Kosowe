import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: String,
    method: String,
    path: String,
    statusCode: Number,
    ip: String,
    userAgent: String,
    entity: String,
    entityId: String,
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
