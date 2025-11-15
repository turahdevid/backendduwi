const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
  device: {
    type: mongoose.Schema.ObjectId,
    ref: 'Device',
    required: true,
    index: true
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true
    },
    coordinates: {
      type: [Number],
      required: true,
      index: '2dsphere'
    }
  },
  speed: {
    type: Number,
    min: 0
  },
  accuracy: {
    type: Number,
    min: 0
  },
  satellites: {
    type: Number,
    min: 0
  },
  battery: {
    level: Number,
    isCharging: Boolean
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Compound index for efficient querying by device and timestamp
locationSchema.index({ device: 1, timestamp: -1 });

// Geospatial index for location-based queries
locationSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Location', locationSchema);
