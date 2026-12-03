import mongoose from 'mongoose';

const REPORT_FORMATS = ['pdf', 'csv'];
const REPORT_SOURCES = ['manual', 'cron'];

const reportSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    // Dueño del evento: permite que cada organizador consulte sus reportes (incluidos los del cron job).
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Quien lo solicitó; null cuando lo genera el cron job.
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    source: { type: String, enum: REPORT_SOURCES, default: 'manual' },
    format: { type: String, enum: REPORT_FORMATS, required: true },
    // Ubicación del archivo en el bucket de Cloudflare R2 (privado; se descarga con URL firmada).
    key: { type: String, required: true, unique: true },
    size: { type: Number, required: true, min: 0 },
    generatedAt: { type: Date, required: true },
    // Foto de las métricas al momento de generar el reporte.
    metrics: {
      confirmedReservations: { type: Number, default: 0 },
      cancelledReservations: { type: Number, default: 0 },
      reservedSpots: { type: Number, default: 0 },
      capacity: { type: Number, default: 0 },
      occupancyPercent: { type: Number, default: 0 },
      estimatedRevenue: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
  }
);

reportSchema.index({ organizer: 1, createdAt: -1 });
reportSchema.index({ event: 1, createdAt: -1 });

export const REPORT_FORMAT_VALUES = REPORT_FORMATS;
export const Report = mongoose.model('Report', reportSchema);
