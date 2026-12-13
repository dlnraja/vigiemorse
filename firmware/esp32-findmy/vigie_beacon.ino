// Balise expérimentale. Le format d'annonce est celui publié par OpenHaystack.
// Remplacez vigie_mac et vigie_adv par l'en-tête téléchargé dans VigieMorse,
// ou recevez la clé par le port série (trame VIGIEKEY).
#include <BLEDevice.h>
#include <BLEAdvertising.h>

static uint8_t vigie_mac[6] = { 0xc0, 0x00, 0x00, 0x00, 0x00, 0x01 };
static uint8_t vigie_adv[31] = {
  0x1e, 0xff, 0x4c, 0x00, 0x12, 0x19, 0x00
};

void setup() {
  Serial.begin(115200);
  BLEDevice::init("");
  BLEAdvertising *advertising = BLEDevice::getAdvertising();
  BLEAdvertisementData data;
  data.addData(std::string((char *)vigie_adv, sizeof(vigie_adv)));
  advertising->setAdvertisementData(data);
  advertising->start();
}

void loop() {
  if (Serial.available() >= 8) {
    char header[8] = {0};
    Serial.readBytes(header, 8);
    if (memcmp(header, "VIGIEKEY", 7) == 0) {
      int length = header[7];
      if (length == 28 && Serial.readBytes((char *)vigie_adv + 7, 22) == 22) {
        Serial.println("cle recue");
      }
    }
  }
  delay(1000);
}
