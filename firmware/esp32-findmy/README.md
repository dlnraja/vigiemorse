# Balise ESP32 expérimentale

Ce croquis émet l'annonce BLE publiée par OpenHaystack. Il ne parle pas à Apple. Les iPhone alentour peuvent relayer l'annonce sur le réseau Find My ; récupérer la position exige un pont macless-haystack et un compte Apple secondaire. Dans l'application, le module est actif par défaut : le téléphone n'émet que si un root est détecté, et cette balise matérielle reste optionnelle. Présentation : https://korben.info/en/openhaystack-track-belongings-apple-find-my-network.html

1. Dans VigieMorse, activez le module expérimental et téléchargez `vigie_beacon.h`.
2. Copiez les tableaux dans `vigie_beacon.ino`.
3. Flashez :

```bash
esptool.py --chip esp32 --port /dev/ttyUSB0 --baud 460800 write_flash 0x10000 firmware/esp32-findmy/vigie_beacon.ino
```

Le binaire Arduino se produit avec l'IDE ou `arduino-cli compile`. La commande exacte affichée dans l'application vise le binaire compilé.

nRF51 et nRF52 : utilisez le firmware seemoo-lab/openhaystack et la clé publique exportée par l'application. Android non rooté ne peut pas émettre cette annonce lui-même.
