const Device = require('../models/Device');
const Location = require('../models/Location');
const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../middleware/async');
const mqttService = require('../services/mqttService');
const { getIO } = require('../utils/socket');
const { bumpActivity } = require('../utils/inactivity');

const INACTIVE_TIMEOUT_MS = parseInt(process.env.DEVICE_INACTIVE_TIMEOUT_MS || '300000', 10); // default 5m

// Helper to apply stale status without mutating DB
function applyStaleStatus(deviceDoc) {
  const d = deviceDoc.toObject ? deviceDoc.toObject() : deviceDoc;
  if (d.lastSeen) {
    const stale = Date.now() - new Date(d.lastSeen).getTime() > INACTIVE_TIMEOUT_MS;
    if (stale && d.isActive) d.isActive = false;
  }
  return d;
}

// @desc    Get all devices
// @route   GET /api/v1/devices
// @access  Private
exports.getDevices = asyncHandler(async (req, res, next) => {
  const results = res.advancedResults;
  if (Array.isArray(results.data)) {
    results.data = results.data.map(applyStaleStatus);
  }
  res.status(200).json(results);
});

// @desc    Get single device
// @route   GET /api/v1/devices/:id
// @access  Private
exports.getDevice = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id).populate({
    path: 'user',
    select: 'name email'
  });

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to access this device`,
        403
      )
    );
  }

  res.status(200).json({
    success: true,
    data: applyStaleStatus(device)
  });
});

// @desc    Create new device
// @route   POST /api/v1/devices
// @access  Private
exports.createDevice = asyncHandler(async (req, res, next) => {
  // Add user to req.body
  req.body.user = req.user.id;

  const device = await Device.create(req.body);

  res.status(201).json({
    success: true,
    data: device
  });
});

// @desc    Update device
// @route   PUT /api/v1/devices/:id
// @access  Private
exports.updateDevice = asyncHandler(async (req, res, next) => {
  let device = await Device.findById(req.params.id);

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to update this device`,
        403
      )
    );
  }

  device = await Device.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    success: true,
    data: device
  });
});

// @desc    Get device geofence
// @route   GET /api/v1/devices/:id/geofence
// @access  Private
exports.getDeviceGeofence = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id).select('user geofence');
  if (!device) {
    return next(new ErrorResponse(`Device not found with id of ${req.params.id}`, 404));
  }
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse(`User ${req.user.id} is not authorized to access this device`, 403));
  }
  res.status(200).json({ success: true, data: device.geofence || null });
});

// @desc    Update device geofence (GeoJSON Polygon). Pass null to clear.
// @route   PUT /api/v1/devices/:id/geofence
// @access  Private
exports.updateDeviceGeofence = asyncHandler(async (req, res, next) => {
  const base = await Device.findById(req.params.id).select('user');
  if (!base) {
    return next(new ErrorResponse(`Device not found with id of ${req.params.id}`, 404));
  }
  if (base.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse(`User ${req.user.id} is not authorized to update this device`, 403));
  }

  // Never allow deviceId changes through this route
  if (req.body && req.body.deviceId) delete req.body.deviceId;

  // Support both raw null and { geofence: null } to clear
  const body = req.body == null ? null : req.body;
  let update;
  if (body === null || (typeof body === 'object' && body && body.geofence === null)) {
    update = { $unset: { geofence: '' } };
  } else {
    // Accept either raw Polygon or { geofence: Polygon }
    const polygon = (body && body.type === 'Polygon') ? body : body?.geofence;
    if (!polygon || polygon.type !== 'Polygon' || !Array.isArray(polygon.coordinates)) {
      return next(new ErrorResponse('Invalid geofence payload. Expected GeoJSON Polygon.', 400));
    }
    update = { $set: { geofence: polygon } };
  }

  const updated = await Device.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  res.status(200).json({ success: true, data: updated?.geofence || null });
});

// @desc    Delete device
// @route   DELETE /api/v1/devices/:id
// @access  Private
exports.deleteDevice = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id);

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to delete this device`,
        403
      )
    );
  }

  await Location.deleteMany({ device: device._id });
  await device.deleteOne();

  res.status(200).json({
    success: true,
    data: {}
  });
});

// @desc    Get device locations
// @route   GET /api/v1/devices/:id/locations
// @access  Private
exports.getDeviceLocations = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id);

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to access this device`,
        403
      )
    );
  }

  // Get locations for this device
  const locations = await Location.find({ device: req.params.id })
    .sort({ timestamp: -1 })
    .limit(1000); // Limit to 1000 most recent locations

  res.status(200).json({
    success: true,
    count: locations.length,
    data: locations
  });
});

// @desc    Send command to device
// @route   POST /api/v1/devices/:id/command
// @access  Private
exports.sendCommandToDevice = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id);

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to control this device`,
        403
      )
    );
  }

  const { command, payload = {} } = req.body;

  if (!command) {
    return next(new ErrorResponse('Please provide a command', 400));
  }

  // Send command via MQTT
  const success = await mqttService.sendCommand(device.deviceId, command, payload);

  res.status(200).json({
    success,
    data: { command, payload }
  });
});

// @desc    Get device statistics
// @route   GET /api/v1/devices/:id/stats
// @access  Private
exports.getDeviceStats = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id);

  if (!device) {
    return next(
      new ErrorResponse(`Device not found with id of ${req.params.id}`, 404)
    );
  }

  // Make sure user is device owner or admin
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new ErrorResponse(
        `User ${req.user.id} is not authorized to access this device`,
        403
      )
    );
  }

  // Get location statistics
  const stats = await Location.aggregate([
    {
      $match: { device: device._id }
    },
    {
      $group: {
        _id: null,
        totalLocations: { $sum: 1 },
        avgSpeed: { $avg: '$speed' },
        maxSpeed: { $max: '$speed' },
        firstSeen: { $min: '$timestamp' },
        lastSeen: { $max: '$timestamp' }
      }
    }
  ]);

  // Get latest location
  const latestLocation = await Location.findOne({ device: device._id })
    .sort({ timestamp: -1 })
    .select('location timestamp')
    .lean();

  const result = {
    deviceId: device._id,
    name: device.name,
    isActive: device.isActive,
    lastSeen: device.lastSeen,
    currentLocation: device.currentLocation,
    stats: stats[0] || {},
    latestLocation: latestLocation || null
  };

  res.status(200).json({
    success: true,
    data: applyStaleStatus(result)
  });
});

// @desc    Heartbeat by Mongo ID (mark active and update lastSeen)
// @route   POST /api/v1/devices/:id/heartbeat
// @access  Private
exports.heartbeatById = asyncHandler(async (req, res, next) => {
  const device = await Device.findById(req.params.id);
  if (!device) {
    return next(new ErrorResponse(`Device not found with id of ${req.params.id}`, 404));
  }
  if (device.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(new ErrorResponse(`User ${req.user.id} is not authorized to update this device`, 403));
  }
  device.lastSeen = new Date();
  device.isActive = true;
  await device.save();
  try {
    const io = getIO();
    io.emit('deviceHeartbeat', { deviceId: device.deviceId, lastSeen: device.lastSeen.toISOString() });
  } catch {}
  try { bumpActivity(device.deviceId); } catch {}
  res.status(200).json({ success: true, data: applyStaleStatus(device) });
});

// @desc    Heartbeat by deviceId (for device topic usage)
// @route   POST /api/v1/devices/by-device-id/:deviceId/heartbeat
// @access  Private
exports.heartbeatByDeviceId = asyncHandler(async (req, res, next) => {
  const device = await Device.findOne({ deviceId: req.params.deviceId, user: req.user.id });
  if (!device) {
    return next(new ErrorResponse(`Device not found with deviceId of ${req.params.deviceId}`, 404));
  }
  device.lastSeen = new Date();
  device.isActive = true;
  await device.save();
  try {
    const io = getIO();
    io.emit('deviceHeartbeat', { deviceId: device.deviceId, lastSeen: device.lastSeen.toISOString() });
  } catch {}
  res.status(200).json({ success: true, data: applyStaleStatus(device) });
});

// @desc    Simulate MQTT location via HTTP by deviceId
// @route   POST /api/v1/devices/by-device-id/:deviceId/simulate/location
// @access  Private
exports.simulateLocationByDeviceId = asyncHandler(async (req, res, next) => {
  const { deviceId } = req.params;
  const device = await Device.findOne({ deviceId, user: req.user.id });
  if (!device) {
    return next(new ErrorResponse(`Device not found with deviceId of ${deviceId}`, 404));
  }
  const { latitude, longitude, speed, accuracy, battery, satellites, timestamp, metadata } = req.body || {};
  try { console.log('[simulateLocation] rx', { deviceId, latitude, longitude, speed, accuracy, satellites, battery }); } catch {}
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return next(new ErrorResponse('latitude and longitude are required numbers', 400));
  }
  const payload = { latitude, longitude, speed, accuracy, battery, satellites, timestamp, metadata };
  await mqttService.updateDeviceLocation(deviceId, payload);
  await mqttService.saveLocationHistory(deviceId, payload);
  res.status(200).json({ success: true });
});
