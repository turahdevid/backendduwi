# GPS Tracker

Real‑time GPS tracking system with a modern, glassmorphism dashboard. Fullscreen OpenStreetMap background, smooth panel animations, and real-time updates via Socket.IO. Includes HTTP simulator for device heartbeats/locations and optional MQTT integration.

[Repo URL](https://github.com/duwiarsana/GPS-TRACKER-MQTT)

## Features

- **Device Management**: Register and manage GPS devices with unique IDs
- **Real-time Tracking**: View device locations in real-time using WebSockets
- **Historical Data**: Access and visualize historical location data
- **User Authentication**: Secure user authentication and authorization
- **RESTful API**: Comprehensive API for integration with other systems
- **Responsive Dashboard**: Modern and responsive web interface
- **Map View Toggle**: Switch between latest-only marker vs full path, with date/time range filtering when showing the path
- **Location History (Visits)**: Automatically aggregates nearby points into visits (20m radius, ≥1 minute dwell)
- **Device Quick Stats**: Inline speed, satellites count, and color-coded battery level on device list
- **Status Markers**: Circle markers with black border; green when online, red when offline, with glass tooltip on hover showing name, speed, satellites, battery, and coordinates
- **Persisted Map View**: Remembers last center/zoom across refresh
- **Device Inactivity**: Auto-mark inactive after no heartbeat
- **HTTP Simulator**: `frontend/public/device-simulator.html` for quick tests (supports speed, accuracy, battery, satellites)

## Tech Stack

- **Backend**: Node.js, Express, MongoDB (Mongoose)
- **Frontend**: React, Redux Toolkit, Material UI (v5)
- **Map**: React Leaflet + OpenStreetMap tiles
- **Auth**: JWT (JSON Web Tokens)
- **Realtime**: WebSocket (internal) / optional MQTT integration
- **Dev/Deploy**: Docker (MongoDB), npm workspaces

## Quick Start

From the monorepo root `gps-tracker`:

```bash
npm install
# start both backend (5050) and frontend (3000) with port auto-kill
npm run dev:all
```

Backend and frontend also support individual start scripts from their folders. Default credentials (if seeded): `admin@admin.com / admin123`.

## Prerequisites

- Node.js (v18+ recommended)
- Docker (for MongoDB)
- npm or yarn

## Setup Instructions

### Backend Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/yourusername/gps-tracker.git
   cd gps-tracker
   ```

2. Start MongoDB using Docker:

   ```bash
   docker run -d --name mongo -p 27017:27017 mongo:6
   ```

3. Backend dependencies and env:

   ```bash
   cd backend
   npm install
   ```

   Create `.env`:

   ```env
   NODE_ENV=development
   PORT=5050
   MONGODB_URI=mongodb://localhost:27017/gpstracker
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=30d
   JWT_COOKIE_EXPIRE=30
   ```

4. Seed default admin user (idempotent):

   ```bash
   npm run seed:admin
   # Creates admin@admin.com / admin123 if not present
   ```

5. Start backend:

   ```bash
   npm run dev
   ```

### Frontend Setup

1. Install and configure:

   ```bash
   cd ../frontend
   npm install
   ```

   Create `.env`:

   ```env
   REACT_APP_API_URL=http://localhost:5050/api/v1
   ```

2. Start frontend:

   ```bash
   npm start
   ```

## API

Base URL (dev): `http://localhost:5050/api/v1`

## Device Integration (Optional MQTT)

Devices may publish updates to an MQTT topic:

```text
gpstracker/device/{deviceId}/location
```

Example payload:

```json
{
  "latitude": -6.200000,
  "longitude": 106.816666,
  "speed": 25.5,
  "accuracy": 10.0,
  "satellites": 8,
  "timestamp": "2023-11-14T12:00:00Z"
}
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## Support

For support, please open an issue in the GitHub repository or contact the maintainers.

---

**Note**: This is a development version. For production deployment, make sure to:

- Use managed MongoDB and secure your JWT secrets
- Configure HTTPS/SSL
- Harden CORS and cookies
- Enable rate limiting and logging
- Use a production-ready MQTT broker if MQTT is required

## WebSocket Events

The frontend subscribes to these Socket.IO events emitted by the backend:

- `locationUpdate`: { deviceId, latitude, longitude, speed?, accuracy?, battery?, satellites?, timestamp? }
- `deviceHeartbeat`: { deviceId, lastSeen }
- `deviceInactive`: { deviceId }

These updates keep the device list and map in sync in real time.

## Backend Environment Variables

Create `backend/.env` with at least:

```env
NODE_ENV=development
PORT=5050
MONGODB_URI=mongodb://localhost:27017/gpstracker
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRE=30d
JWT_COOKIE_EXPIRE=30

# Optional MQTT (enable if devices publish via broker)
MQTT_URL=mqtt://localhost:1883
MQTT_USERNAME=
MQTT_PASSWORD=

# Device inactivity threshold (ms)
DEVICE_INACTIVE_TIMEOUT_MS=300000
```

## Device Simulator

Use `frontend/public/device-simulator.html` to send test data without hardware.

Steps:

1. Ensure backend is running on 5050 and you are logged in.
2. Open the file in your browser (or from the frontend dev server under `/device-simulator.html`).
3. Fill fields: deviceId (must match the registered device), latitude, longitude, optional speed, accuracy, battery, satellites.
4. Click Send Location. You should see the marker update and the device list show speed/satellites/battery.

## Hardware (Optional)

Firmware examples are provided under `hardware/`:

- `arduino-uno-l80-mqtt/`: Arduino UNO + Quectel L80 + SIM800L (uses SoftwareSerial; limited throughput). Publishes MQTT location payloads.
- `esp32c3-l80-sim800l/`: ESP32‑C3 + Quectel L80 + SIM800L (hardware UARTs; more reliable). Supports receiving a `PING` command and publishing immediately.

Adjust broker credentials and topics in the sketches as needed.

## Device Deletion

- Deleting a device requires ownership or admin role.
- On delete, the backend removes the device and its location history.
- If the UI only knows `deviceId` (external), it resolves the MongoDB `_id` before calling the delete API.

## Troubleshooting

- Login fails / 401 / Network error:
  - Ensure backend is running on `PORT=5050` and frontend `.env` has `REACT_APP_API_URL=http://localhost:5050/api/v1`.
  - Confirm MongoDB is reachable (`MONGODB_URI`).
- Realtime updates not appearing:
  - Check browser console for WebSocket errors.
  - Verify backend logs show `Connected to MQTT Broker` and subscriptions if using MQTT.
- Delete device fails:
  - Ensure you’re the owner or admin.
  - Backend uses `deleteOne()` and also cleans up `Location` records.
- Map tiles blocked or slow:
  - Verify network connectivity to OpenStreetMap tile servers.

## Repo Scripts

From monorepo root `gps-tracker`:

```bash
npm run dev-backend   # nodemon backend on 5050
npm run dev-frontend  # CRA dev server on 3000
npm run dev:all       # run both concurrently
```
