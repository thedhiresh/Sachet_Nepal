/*
 * Smart Flood Warning System - "LCD always alive" version
 * Board : ESP32 DevKit V1
 * Library: "LiquidCrystal I2C" by Frank de Brabander
 *
 * What is new compared with the first sketch:
 *  - Heartbeat character (* blinking) in the top-right corner: proves the program is running.
 *  - Bottom line rotates every 3 s: distance -> active bulb -> uptime.
 *  - LCD is checked every 3 s; if the I2C link drops or the LCD is unplugged,
 *    the system keeps running (relays + Serial) and the LCD is re-initialised automatically
 *    when it comes back.
 *  - Everything is millis()-based: the LCD never freezes while sensing.
 *
 * Smaller distance = higher water. Relay: LOW = ON, HIGH = OFF.
 * 220V wiring must be done by a qualified electrician.
 */

#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ======================= USER CONFIGURATION =======================
constexpr uint8_t PIN_TRIG = 5;
constexpr uint8_t PIN_ECHO = 18;  // through 1k/2k divider
constexpr uint8_t PIN_SDA = 21;
constexpr uint8_t PIN_SCL = 22;
constexpr uint8_t PIN_RELAY_GREEN = 25;
constexpr uint8_t PIN_RELAY_YELLOW = 26;
constexpr uint8_t PIN_RELAY_RED = 27;

constexpr float ALERT_ON_CM = 30.0;
constexpr float ALERT_OFF_CM = 32.0;
constexpr float DANGER_ON_CM = 15.0;
constexpr float DANGER_OFF_CM = 17.0;

constexpr float CAL_OFFSET_CM = 0.0;
constexpr float CAL_SCALE = 1.0;
constexpr float SOUND_CM_PER_US = 0.0343;
constexpr float VALID_MIN_CM = 2.0;
constexpr float VALID_MAX_CM = 200.0;

constexpr unsigned long SAMPLE_INTERVAL_MS = 200;
constexpr unsigned long LCD_INTERVAL_MS = 250;
constexpr unsigned long HEARTBEAT_MS = 500;
constexpr unsigned long PAGE_INTERVAL_MS = 3000;
constexpr unsigned long LCD_CHECK_MS = 3000;
constexpr unsigned long SERIAL_INTERVAL_MS = 1000;
constexpr unsigned long RECOVERY_MSG_MS = 2000;
constexpr unsigned long STARTUP_MIN_MS = 2000;
constexpr unsigned long ECHO_TIMEOUT_US = 30000UL;

constexpr uint8_t SAMPLE_COUNT = 5;
constexpr uint8_t MIN_SAMPLES = 3;
constexpr uint8_t FAIL_LIMIT = 5;
constexpr uint8_t RECOVER_LIMIT = 3;
constexpr uint8_t CONFIRM_COUNT = 3;
constexpr float MAX_JUMP_CM = 40.0;
constexpr uint8_t SPIKE_LIMIT = 4;

constexpr uint8_t LCD_ADDR_PRIMARY = 0x27;
constexpr uint8_t LCD_ADDR_FALLBACK = 0x3F;

constexpr uint8_t RELAY_ON = LOW;
constexpr uint8_t RELAY_OFF = HIGH;
// ==================================================================

enum FloodZone { ZONE_UNKNOWN,
                 ZONE_SAFE,
                 ZONE_ALERT,
                 ZONE_DANGER };

LiquidCrystal_I2C *lcd = nullptr;
uint8_t lcdAddr = LCD_ADDR_PRIMARY;
bool lcdOk = false;

float samples[SAMPLE_COUNT];
uint8_t sampleCount = 0, sampleIndex = 0;

FloodZone currentZone = ZONE_UNKNOWN;
FloodZone pendingZone = ZONE_UNKNOWN;
uint8_t pendingCount = 0;

bool sensorFault = false;
uint8_t failCount = 0, goodCount = 0, spikeCount = 0;
bool haveLast = false;
float lastAccepted = 0, filteredDistance = 0;

unsigned long lastSampleMs = 0, lastLcdMs = 0, lastSerialMs = 0, lastLcdCheckMs = 0;
unsigned long lastHeartbeatMs = 0, recoveryUntilMs = 0, bootMs = 0;
bool heartbeatOn = false;

bool relayState[3] = { false, false, false };
const uint8_t relayPins[3] = { PIN_RELAY_GREEN, PIN_RELAY_YELLOW, PIN_RELAY_RED };

char lastLine[2][17] = { "", "" };

// ---------------------------------------------------------------
void initializeRelays() {
  for (uint8_t i = 0; i < 3; i++) {
    digitalWrite(relayPins[i], RELAY_OFF);  // off BEFORE becoming an output
    pinMode(relayPins[i], OUTPUT);
    digitalWrite(relayPins[i], RELAY_OFF);
    relayState[i] = false;
  }
}

void allRelaysOff() {
  for (uint8_t i = 0; i < 3; i++) {
    if (relayState[i]) {
      digitalWrite(relayPins[i], RELAY_OFF);
      relayState[i] = false;
    }
  }
}

void updateFloodOutputs(FloodZone zone) {
  bool want[3] = { zone == ZONE_SAFE, zone == ZONE_ALERT, zone == ZONE_DANGER };
  for (uint8_t i = 0; i < 3; i++) {
    if (!want[i] && relayState[i]) {
      digitalWrite(relayPins[i], RELAY_OFF);
      relayState[i] = false;
    }
  }
  for (uint8_t i = 0; i < 3; i++) {
    if (want[i] && !relayState[i]) {
      digitalWrite(relayPins[i], RELAY_ON);
      relayState[i] = true;
    }
  }
}

// ---------------------------------------------------------------
float measureDistance() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  unsigned long duration = pulseIn(PIN_ECHO, HIGH, ECHO_TIMEOUT_US);
  if (duration == 0) return -1.0;

  float cm = (duration * SOUND_CM_PER_US) / 2.0;
  cm = cm * CAL_SCALE + CAL_OFFSET_CM;
  if (cm < VALID_MIN_CM || cm > VALID_MAX_CM) return -1.0;
  return cm;
}

void clearSamples() {
  sampleCount = 0;
  sampleIndex = 0;
  haveLast = false;
  spikeCount = 0;
}

void addSample(float cm) {
  samples[sampleIndex] = cm;
  sampleIndex = (sampleIndex + 1) % SAMPLE_COUNT;
  if (sampleCount < SAMPLE_COUNT) sampleCount++;
}

float getFilteredDistance() {
  float tmp[SAMPLE_COUNT];
  for (uint8_t i = 0; i < sampleCount; i++) tmp[i] = samples[i];
  for (uint8_t i = 1; i < sampleCount; i++) {
    float key = tmp[i];
    int j = i - 1;
    while (j >= 0 && tmp[j] > key) {
      tmp[j + 1] = tmp[j];
      j--;
    }
    tmp[j + 1] = key;
  }
  if (sampleCount % 2) return tmp[sampleCount / 2];
  return (tmp[sampleCount / 2 - 1] + tmp[sampleCount / 2]) / 2.0;
}

FloodZone detectFloodZone(float d, FloodZone zone) {
  switch (zone) {
    case ZONE_UNKNOWN:
    case ZONE_SAFE:
      if (d <= DANGER_ON_CM) return ZONE_DANGER;
      if (d <= ALERT_ON_CM) return ZONE_ALERT;
      return ZONE_SAFE;
    case ZONE_ALERT:
      if (d <= DANGER_ON_CM) return ZONE_DANGER;
      if (d >= ALERT_OFF_CM) return ZONE_SAFE;
      return ZONE_ALERT;
    case ZONE_DANGER:
      if (d >= ALERT_OFF_CM) return ZONE_SAFE;
      if (d >= DANGER_OFF_CM) return ZONE_ALERT;
      return ZONE_DANGER;
  }
  return ZONE_UNKNOWN;
}

// ---------------------------------------------------------------
void enterSensorFault() {
  sensorFault = true;
  currentZone = ZONE_UNKNOWN;
  pendingZone = ZONE_UNKNOWN;
  pendingCount = 0;
  clearSamples();
  allRelaysOff();
  Serial.println("SENSOR FAULT: all bulbs OFF");
}

void handleSensorReading() {
  float d = measureDistance();

  if (d < 0) {
    goodCount = 0;
    if (failCount < 255) failCount++;
    if (failCount >= FAIL_LIMIT && !sensorFault) enterSensorFault();
    return;
  }
  failCount = 0;

  if (haveLast && fabs(d - lastAccepted) > MAX_JUMP_CM && spikeCount < SPIKE_LIMIT) {
    spikeCount++;
    return;
  }
  spikeCount = 0;
  lastAccepted = d;
  haveLast = true;
  addSample(d);

  if (sensorFault) {
    if (++goodCount >= RECOVER_LIMIT) {
      sensorFault = false;
      goodCount = 0;
      recoveryUntilMs = millis() + RECOVERY_MSG_MS;
      Serial.println("Sensor recovered");
    } else {
      return;
    }
  }

  if (sampleCount < MIN_SAMPLES) return;
  filteredDistance = getFilteredDistance();

  FloodZone candidate = detectFloodZone(filteredDistance, currentZone);
  if (candidate == currentZone) {
    pendingCount = 0;
    pendingZone = currentZone;
  } else if (currentZone == ZONE_UNKNOWN) {
    currentZone = candidate;
    updateFloodOutputs(currentZone);
  } else {
    if (candidate == pendingZone) pendingCount++;
    else {
      pendingZone = candidate;
      pendingCount = 1;
    }
    if (pendingCount >= CONFIRM_COUNT) {
      currentZone = candidate;
      pendingCount = 0;
      updateFloodOutputs(currentZone);
    }
  }
}

// ---------------------------------------------------------------
// LCD helpers
bool i2cDevicePresent(uint8_t addr) {
  Wire.beginTransmission(addr);
  return Wire.endTransmission() == 0;
}

void initLcdHardware() {
  lcd->init();
  lcd->backlight();
  lastLine[0][0] = '\0';  // force full redraw
  lastLine[1][0] = '\0';
}

// Checks the LCD every few seconds and re-initialises it if it came back.
void checkLcdHealth() {
  bool present = i2cDevicePresent(lcdAddr);
  if (present && !lcdOk) {
    initLcdHardware();
    Serial.println("LCD (re)connected");
  } else if (!present && lcdOk) {
    Serial.println("LCD lost - system keeps running");
  }
  lcdOk = present;
}

// Writes a row only when it changed (no clear(), no flicker).
// Row 0 reserves column 16 for the heartbeat when the text is short enough.
void lcdPrintLine(uint8_t row, const char *text, bool withHeartbeat) {
  char buf[17];
  snprintf(buf, sizeof(buf), "%-16s", text);
  if (withHeartbeat && strlen(text) <= 15) buf[15] = heartbeatOn ? '*' : ' ';
  if (strcmp(buf, lastLine[row]) != 0) {
    lcd->setCursor(0, row);
    lcd->print(buf);
    strcpy(lastLine[row], buf);
  }
}

const char *bulbName() {
  switch (currentZone) {
    case ZONE_SAFE: return "GREEN";
    case ZONE_ALERT: return "YELLOW";
    case ZONE_DANGER: return "RED";
    default: return "OFF";
  }
}

void updateLCD() {
  if (!lcdOk) return;
  char line2[17];

  if (sensorFault) {
    lcdPrintLine(0, "SENSOR ERROR", true);
    lcdPrintLine(1, "Check sensor!", false);
    return;
  }
  if (millis() < recoveryUntilMs) {
    lcdPrintLine(0, "SENSOR RECOVERED", false);
    lcdPrintLine(1, "Resuming...", false);
    return;
  }
  if (currentZone == ZONE_UNKNOWN || millis() - bootMs < STARTUP_MIN_MS) {
    lcdPrintLine(0, "FLOOD WARNING", true);
    lcdPrintLine(1, "Starting...", false);
    return;
  }

  switch (currentZone) {
    case ZONE_SAFE: lcdPrintLine(0, "STATUS: SAFE", true); break;
    case ZONE_ALERT: lcdPrintLine(0, "STATUS: ALERT", true); break;
    case ZONE_DANGER: lcdPrintLine(0, "!!! DANGER !!!", true); break;
    default: break;
  }

  // Bottom line rotates: distance (always first), bulb, uptime.
  // In DANGER the distance stays on screen so it is never hidden.
  uint8_t page = (currentZone == ZONE_DANGER) ? 0 : (millis() / PAGE_INTERVAL_MS) % 3;
  if (page == 0) {
    snprintf(line2, sizeof(line2), "Water: %.1f cm", filteredDistance);
  } else if (page == 1) {
    snprintf(line2, sizeof(line2), "Bulb: %s", bulbName());
  } else {
    unsigned long s = millis() / 1000;
    snprintf(line2, sizeof(line2), "Up %02lu:%02lu:%02lu", s / 3600, (s / 60) % 60, s % 60);
  }
  lcdPrintLine(1, line2, false);
}

// ---------------------------------------------------------------
void setup() {
  initializeRelays();  // FIRST: everything OFF
  Serial.begin(115200);

  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  digitalWrite(PIN_TRIG, LOW);

  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setTimeOut(50);  // never hang on a bad I2C bus (ms)

  lcdAddr = LCD_ADDR_PRIMARY;
  if (!i2cDevicePresent(lcdAddr) && i2cDevicePresent(LCD_ADDR_FALLBACK)) lcdAddr = LCD_ADDR_FALLBACK;
  lcd = new LiquidCrystal_I2C(lcdAddr, 16, 2);
  lcdOk = i2cDevicePresent(lcdAddr);
  if (lcdOk) initLcdHardware();

  clearSamples();
  bootMs = millis();
  updateLCD();
  Serial.println("Flood warning system started");
}

void loop() {
  unsigned long now = millis();

  if (now - lastSampleMs >= SAMPLE_INTERVAL_MS) {
    lastSampleMs = now;
    handleSensorReading();
  }
  if (now - lastHeartbeatMs >= HEARTBEAT_MS) {
    lastHeartbeatMs = now;
    heartbeatOn = !heartbeatOn;  // blinking * on the LCD
  }
  if (now - lastLcdCheckMs >= LCD_CHECK_MS) {
    lastLcdCheckMs = now;
    checkLcdHealth();
  }
  if (now - lastLcdMs >= LCD_INTERVAL_MS) {
    lastLcdMs = now;
    updateLCD();
  }
  if (now - lastSerialMs >= SERIAL_INTERVAL_MS) {
    lastSerialMs = now;
    Serial.printf("zone=%d dist=%.1f fault=%d lcd=%d\n",
                  (int)currentZone, filteredDistance, sensorFault, lcdOk);
  }
}