import mongoose from 'mongoose';
import { slugify } from '../utils/pagination.js';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'El nombre de la categoría es obligatorio'],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    icon: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'calendar',
    },
    color: {
      type: String,
      trim: true,
      match: [/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color hexadecimal inválido'],
      default: '#4f46e5',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

categorySchema.index({ isActive: 1, name: 1 });

categorySchema.pre('validate', function generateSlug() {
  if (this.isModified('name') && this.name) {
    this.slug = slugify(this.name);
  }
});

categorySchema.set('toJSON', { versionKey: false });

export const Category = mongoose.model('Category', categorySchema);
