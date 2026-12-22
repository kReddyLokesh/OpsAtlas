import mongoose from 'mongoose';

const dependencySchema = new mongoose.Schema(
  {
    // Directed edge: sourceServiceId depends on targetServiceId ("source depends on target")
    sourceServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true
    },
    targetServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true
    },
    relationshipType: {
      type: String,
      enum: ['runtime', 'data', 'auth', 'async', 'infrastructure'],
      default: 'runtime',
      required: true
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

dependencySchema.index({ sourceServiceId: 1, targetServiceId: 1 }, { unique: true });
dependencySchema.index({ targetServiceId: 1 });

dependencySchema.pre('validate', function (next) {
  if (
    this.sourceServiceId &&
    this.targetServiceId &&
    this.sourceServiceId.toString() === this.targetServiceId.toString()
  ) {
    return next(new Error('A service cannot depend on itself.'));
  }
  next();
});

export const Dependency = mongoose.model('Dependency', dependencySchema);
