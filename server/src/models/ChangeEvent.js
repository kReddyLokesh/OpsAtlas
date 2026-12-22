import mongoose from 'mongoose';

const changeEventSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500
    },
    changeType: {
      type: String,
      enum: ['deployment', 'config', 'schema', 'infrastructure', 'rollback', 'other'],
      default: 'deployment',
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    occurredAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

changeEventSchema.index({ serviceId: 1, occurredAt: -1 });

export const ChangeEvent = mongoose.model('ChangeEvent', changeEventSchema);
