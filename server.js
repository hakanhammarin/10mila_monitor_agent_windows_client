const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const app = express();

app.use(express.json());

const SETTINGS_FILE = path.join(__dirname, 'settings.json');
let settings = { computer_name: '', location: 'Unknown', port: 3000 };
let lastSettingsModTime = 0;

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = fs.readFileSync(SETTINGS_FILE, 'utf8');
      settings = JSON.parse(data);
      lastSettingsModTime = fs.statSync(SETTINGS_FILE).mtimeMs;
    } else {
      saveSettings();
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
}

function saveSettings() {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
  lastSettingsModTime = fs.statSync(SETTINGS_FILE).mtimeMs;
}

function getComputerName() {
  return settings.computer_name || os.hostname();
}

function getIPAddresses() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

function getPowerStatus() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      return resolve({ isCharging: false, soc: 0 });
    }

    exec('powershell -Command "(Get-WmiObject -Class Win32_Battery).BatteryStatus;(Get-WmiObject -Class Win32_Battery).EstimatedChargeRemaining"', (err, stdout) => {
      if (err) return resolve({ isCharging: false, soc: 0 });
      const lines = stdout.trim().split('\n');
      const isCharging = lines[0]?.trim() === '2';
      const soc = parseInt(lines[1]?.trim()) || 0;
      resolve({ isCharging, soc });
    });
  });
}

function renameComputer(newName) {
  return new Promise((resolve, reject) => {
    if (os.platform() !== 'win32') {
      return reject(new Error('Only supported on Windows'));
    }
    exec(`powershell -Command "Rename-Computer -NewName \\"${newName}\\" -Force"`, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function watchSettings() {
  setInterval(() => {
    try {
      if (!fs.existsSync(SETTINGS_FILE)) return;
      const stat = fs.statSync(SETTINGS_FILE);
      if (stat.mtimeMs > lastSettingsModTime) {
        const oldName = getComputerName();
        loadSettings();
        const newName = getComputerName();
        if (newName && newName !== oldName) {
          console.log(`Renaming computer from ${oldName} to ${newName}`);
          renameComputer(newName).catch(e => console.error('Rename failed:', e));
        }
      }
    } catch (e) {
      console.error('Settings watch error:', e);
    }
  }, 2000);
}

app.get('/api/status', async (req, res) => {
  const { isCharging, soc } = await getPowerStatus();
  res.json({
    computer_name: getComputerName(),
    location: settings.location,
    ip_addresses: getIPAddresses(),
    is_charging: isCharging,
    soc: soc,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/settings', (req, res) => {
  res.json(settings);
});

app.post('/api/settings', (req, res) => {
  const oldName = getComputerName();
  Object.assign(settings, req.body);
  saveSettings();

  const newName = getComputerName();
  if (newName && newName !== oldName) {
    console.log(`Renaming computer from ${oldName} to ${newName}`);
    renameComputer(newName).catch(e => console.error('Rename failed:', e));
  }

  res.json(settings);
});

loadSettings();
watchSettings();

const port = settings.port || 3000;
app.listen(port, () => {
  console.log(`PowerLoss Agent running on port ${port}`);
});
