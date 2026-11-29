#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

const char *WIFI_SSID = "replace-wifi-name";
const char *WIFI_PASSWORD = "replace-wifi-password";
const char *READING_URL = "https://your-api-host.example/api/readings";
const char *DEVICE_ID = "rapti-main-01";
const char *DEVICE_API_KEY = "replace-with-device-api-key";

// Add the issuing server CA certificate here. Do not use setInsecure() in deployment.
static const char ROOT_CA_CERT[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
replace-with-the-verified-root-ca-certificate
-----END CERTIFICATE-----
)EOF";

void sendDistanceReading(float distanceCm, float flowMetersPerSecond) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure tls;
  tls.setCACert(ROOT_CA_CERT);
  HTTPClient http;

  if (!http.begin(tls, READING_URL)) return;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Api-Key", DEVICE_API_KEY);

  String body = "{\"deviceId\":\"";
  body += DEVICE_ID;
  body += "\",\"distanceCm\":";
  body += String(distanceCm, 1);
  body += ",\"flow\":";
  body += String(flowMetersPerSecond, 2);
  body += "}";

  const int statusCode = http.POST(body);
  Serial.printf("Reading upload HTTP status: %d\n", statusCode);
  http.end();
}

// Call sendDistanceReading() from the existing sensor loop.
// Keep on-device LCD, local classification and relay behavior independent of Wi-Fi.
