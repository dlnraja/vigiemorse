# Présentation de VigieMorse

Textes prêts à copier. L'interface de l'application est en français.

## Une phrase

VigieMorse permet de demander de l'aide d'un rythme tapé près du téléphone, puis de partager position, audio et preuves horodatées à ses proches et aux aidants les plus proches.

## Description moyenne

VigieMorse est une application de sécurité personnelle, libre et utilisable sans compte. On arme un rythme secret avant un trajet. Le téléphone écoute des pics sonores ou des chocs, localement, sans rien enregistrer. Quand le rythme est reconnu, les proches reçoivent un simple lien web : carte en direct, audio ambiant et fiche pour les secours. Si personne ne répond, l'alerte s'élargit aux aidants vérifiés les plus proches et indique des lieux sûrs. Un coffre SHA-256 conserve la trace, un PIN de contrainte trompe un agresseur, et l'application continue de fonctionner hors réseau.

## Fiche store

### Proposition

Demander de l'aide sans déverrouiller l'écran, sans parler, et sans exiger une application du côté des proches.

### Points clés

- Rythme personnel, indépendant de la vitesse, avec micro, accéléromètre et zone tactile.
- Lien de surveillance en direct : carte, tracé, audio, appels 17 / 112 / 15 / 18 et SMS 114.
- Escalade vers cinq proches, puis vers les cinquante aidants vérifiés les plus proches, sans plafond de distance.
- Lieux sûrs et refuges, du plus proche au plus loin.
- Coffre de preuves audio et GPS chaîné en SHA-256, exportable. L'audio est chiffré en AES-GCM ; la clé voyage dans le lien, pas sur le serveur.
- PIN de contrainte, camouflage, minuteur de trajet, alarme hors réseau, faux appel, message discret.
- Profils pour un trajet de nuit, un travail isolé, un adolescent ou un témoin, et étalonnage bureau / poche / sac.
- Accompagnement de trajet sans déclencher l'alerte.
- Relais hors réseau en Bluetooth LE sur Android, découverte Wi-Fi Direct, et simulation étiquetée dans le navigateur. Trois appuis volume dans l'APK déclenchent aussi l'alerte.
- Fonctionne seule sur le téléphone, et avec un serveur temps réel lorsqu'il est disponible. Aucun service Google dans l'application.
- Les canaux utiles sont actifs dès l'ouverture. Un écran « Tout activer » demande les permissions ; un refus ne coupe que l'accès concerné. Dix secondes s'affichent avant un appel ou un SMS automatique.
- Balise Find My / Find Hub active par défaut, avec avertissement sur les conditions d'Apple et de Google et un compte secondaire recommandé. Le téléphone émet si un root est détecté ; sinon une balise ESP32 ou nRF reste optionnelle. Les positions passent par un pont auto-hébergé. Référence : https://korben.info/en/openhaystack-track-belongings-apple-find-my-network.html

### Confidentialité

Avant le déclenchement, le son n'est ni enregistré ni envoyé : seuls des pics sont mesurés sur l'appareil. Les proches n'ont pas de compte à créer ; le lien tient lieu d'accès. Le PIN de contrainte n'affiche pas l'alerte sur le téléphone de la personne, alors que le suivi continue pour celles et ceux qui ont le lien. Aucun service Google n'est intégré. Les fiches d'aidants et de lieux livrées avec l'application sont fictives et servent à la démonstration.

### Public

Personnes qui veulent un geste discret avant ou pendant un trajet, proches qui doivent pouvoir ouvrir un lien sans installer quoi que ce soit, et collectifs qui veulent montrer un périmètre d'entraide sans dépendre d'une plateforme propriétaire.
