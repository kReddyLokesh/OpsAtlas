import mongoose from 'mongoose';

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    content: {
      type: String,
      required: true,
      trim: true
    },
    serviceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service'
      }
    ],
    status: {
      type: String,
      enum: ['draft', 'verified', 'needs-review', 'archived'],
      default: 'draft'
    },
    reviewReason: {
      type: String,
      default: '',
      trim: true
    },
    lastReviewedAt: {
      type: Date,
      default: null
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

runbookSchema.index({ status: 1 });
runbookSchema.index({ serviceIds: 1 });

export const Runbook = mongoose.model('Runbook', runbookSchema);
