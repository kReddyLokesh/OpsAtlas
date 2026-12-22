import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
      required: true
    },
    criticality: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'medium',
      required: true
    },
    status: {
      type: String,
      enum: ['active', 'deprecated', 'archived'],
      default: 'active'
    },
    tags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

serviceSchema.index({ name: 1, environment: 1 }, { unique: true });
serviceSchema.index({ status: 1, environment: 1, criticality: 1 });

export const Service = mongoose.model('Service', serviceSchema);
