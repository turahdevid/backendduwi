const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a device name'],
    trim: true,
    maxlength: [50, 'Name cannot be more than 50 characters']
  },
  deviceId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  isActive: {
    type: Boolean,
    default: false
  },
  lastSeen: {
    type: Date
  },
  currentLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      index: '2dsphere',
      default: [0, 0]
    },
    timestamp: Date
  },
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Generate device ID before saving
deviceSchema.pre('save', async function(next) {
  if (!this.deviceId) {
    this.deviceId = `DEV-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  }
  next();
});

// Create a geospatial index for location-based queries
deviceSchema.index({ 'currentLocation': '2dsphere' });

module.exports = mongoose.model('Device', deviceSchema);
