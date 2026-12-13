![VigieMorse — un rythme, vos proches, même sans un mot](docs/banner.svg)

# VigieMorse

**Un rythme. Vos proches. Même sans un mot.**

Application web progressive et application Android libre pour demander de l'aide sans déverrouiller l'écran ni parler : rythme personnel, lien de surveillance pour les proches, entraide de proximité, lieux sûrs et coffre de preuves SHA-256.

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white)](https://dlnraja.github.io/vigiemorse/)
[![Tests](https://img.shields.io/badge/tests-vitest-6E9F18)](https://github.com/dlnraja/vigiemorse/actions)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-f59e0b)](LICENSE)
[![Démo](https://img.shields.io/badge/démo-GitHub%20Pages-0c1210)](https://dlnraja.github.io/vigiemorse/)
[![Télécharger l'APK](https://img.shields.io/badge/télécharger-APK-3DDC84)](https://github.com/dlnraja/vigiemorse/releases/latest)

La démo statique est sur [GitHub Pages](https://dlnraja.github.io/vigiemorse/). L'APK est publié à chaque étiquette `v*` ([guide de distribution](docs/DISTRIBUTION.md)). Textes de présentation réutilisables : [docs/PRESENTATION.md](docs/PRESENTATION.md).

## Galerie

<table>
  <tr>
    <td><img src="docs/screenshots/01-accueil.png" alt="Écran d'accueil" width="200"></td>
    <td><img src="docs/screenshots/02-rythme.png" alt="Apprentissage du rythme" width="200"></td>
    <td><img src="docs/screenshots/03-armement.png" alt="Armement du déclenchement" width="200"></td>
  </tr>
  <tr>
    <td align="center">Accueil</td>
    <td align="center">Rythme 2-3-4</td>
    <td align="center">Armement</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-surveillance.png" alt="Surveillance d'urgence avec carte et fiche secours" width="200"></td>
    <td><img src="docs/screenshots/06-communaute.png" alt="Carte communautaire et lieux sûrs" width="200"></td>
    <td><img src="docs/screenshots/07-preuves.png" alt="Coffre de preuves SHA-256" width="200"></td>
  </tr>
  <tr>
    <td align="center">Surveillance</td>
    <td align="center">Périmètre</td>
    <td align="center">Preuves</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/08-outils.png" alt="Outils d'urgence" width="200"></td>
    <td><img src="docs/screenshots/09-trajet.png" alt="Minuteur de trajet sécurisé" width="200"></td>
    <td><img src="docs/screenshots/10-camouflage.png" alt="Mode camouflage calculatrice" width="200"></td>
  </tr>
  <tr>
    <td align="center">Outils</td>
    <td align="center">Trajet</td>
    <td align="center">Camouflage</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/11-profils.png" alt="Profils d'usage" width="200"></td>
    <td><img src="docs/screenshots/13-accompagnement.png" alt="Accompagnement de trajet" width="200"></td>
    <td><img src="docs/screenshots/14-relais.png" alt="Relais hors réseau" width="200"></td>
  </tr>
  <tr>
    <td align="center">Profils</td>
    <td align="center">Accompagnement</td>
    <td align="center">Relais</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/15-incident.png" alt="Carte d'incident" width="200"></td>
    <td><img src="docs/screenshots/12-etalonnage.png" alt="Étalonnage du micro" width="200"></td>
    <td></td>
  </tr>
  <tr>
    <td align="center">Incident</td>
    <td align="center">Étalonnage</td>
    <td></td>
  </tr>
</table>

## Comment ça marche

```mermaid
flowchart TD
  A["Rythme personnel<br/>micro, mouvement ou zone tactile"] --> B["Fenêtre d'annulation<br/>PIN normal ou PIN de contrainte"]
  B -->|PIN normal| Z["Rien n'est envoyé"]
  B -->|délai ou contrainte| C["Alerte et lien /watch/code"]
  C --> D["SMS aux proches<br/>dans l'ordre d'escalade"]
  D --> E{"Quelqu'un prend<br/>en charge ?"}
  E -->|oui| F["Escalade arrêtée<br/>historique 48 h"]
  E -->|non| G["50 aidants vérifiés<br/>les plus proches"]
  C --> H["Coffre SHA-256<br/>GPS et audio"]
  G --> H
```

Le micro et l'accéléromètre ne servent qu'à repérer des pics. Aucun audio n'est enregistré ni transmis avant le déclenchement. Le rythme est comparé par ratios d'intervalles : la vitesse globale ne compte pas. Un rythme trop régulier exige deux réussites de suite, pour limiter les faux positifs.

## Fonctions

| Besoin | Ce que fait VigieMorse |
| --- | --- |
| Déclencher sans parler | Rythme de 4 à 12 frappes, zone tactile, micro et accéléromètre, test clavier |
| Prévenir sans application côté proche | Jusqu'à 5 personnes, lien `/watch/:code`, journal SMS et lien `sms:` |
| Suivre en direct | Carte OpenStreetMap, tracé, audio ambiant, fiche 17 / 112 / 15 / 18 / 114 |
| Élargir l'alerte | Escalade en cascade, puis 50 aidants vérifiés, distance Haversine sans plafond |
| Se mettre à l'abri | Lieux sûrs triés du plus proche au plus loin, itinéraire, proposition de refuge |
| Garder une trace | Chaîne SHA-256, export ZIP du manifeste et des extraits |
| Résister à la contrainte | PIN de contrainte, camouflage, rétention 48 h, minuteur de trajet |
| Rester hors réseau | File d'attente, alarme locale, mode autonome, relais Bluetooth LE sur Android, simulation dans le navigateur |
| Escalader plus loin | SMS, puis notification, puis appel préparé, puis la communauté |
| S'adapter | Profils nuit, isolé, adolescent, témoin ; étalonnage bureau, poche, sac |
| Être accompagné | Partage de trajet avec un aidant proche, sans sirène ni escalade |
| Briefing secours | Carte d'incident copiable et SMS 114 |
| Protéger l'audio | AES-GCM, clé dans le fragment du lien |

Les aidants, commerces et refuges livrés avec l'application sont des **données de démonstration**, pas un annuaire réel.

## Lancer en local

Il faut Node.js 22. Aucune clé d'API.

```bash
npm install
npm run dev
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173). L'API écoute sur le port 8787 et Vite la proxifie.

```bash
npm test
npm run lint
npm run build
npm start
```

`npm start` sert l'application construite et l'API sur le même port.

## Scénario de démonstration

Le profil de démonstration est Camille. Le PIN normal est `1234`, le PIN de contrainte est `0000`, le rythme préchargé est le 2-3-4 (deux coups, pause, trois coups, pause, quatre coups). Trois proches sont déjà saisis : Marie, Julien, Nadia. La carte est centrée sur Paris, avec des aidants à Montpellier pour montrer qu'il n'y a pas de plafond de distance.

1. Ouvrir **Armer**, activer le déclenchement, puis **Rejouer mon rythme**.
2. Laisser partir l'alerte, ou l'annuler avec `1234`. Le code `0000` affiche une annulation et lance quand même le suivi.
3. Ouvrir `/watch/VGM-XXXX` dans un second onglet : carte, audio, fiche secours, bouton **J'ai pris en charge**.
4. Depuis l'alerte, **Escalader vers le périmètre**, puis ouvrir **Carte** : rouge pour l'alerte, vert pour les aidants, rose pour les refuges.
5. Ouvrir **Preuves** et télécharger le ZIP. Le manifeste indique si la chaîne SHA-256 est intègre.
6. Essayer le trajet d'une minute, l'alarme, le message plein écran, le faux appel et la calculatrice de camouflage. Un appui long sur le titre **Calcul** ramène à VigieMorse.
7. Dans **Vérification**, simuler un selfie et une pièce d'identité, puis passer le dossier de « en attente » à « vérifié », « signalé » ou « banni ».

Sans serveur (GitHub Pages ou APK hors ligne), les mêmes écrans fonctionnent sur l'appareil. Le lien de surveillance est alors partagé entre les onglets de ce navigateur, et le SMS emporte déjà les coordonnées.

## Architecture

Le dépôt est une seule application TypeScript.

- `src/shared` — rythme, Haversine, escalade, PIN, chaîne SHA-256, ZIP. Testé par Vitest, sans navigateur.
- `src` — interface React, Vite, Tailwind, Leaflet. Le service worker et le manifeste en font une PWA.
- `server` — Express, WebSocket et fichier JSON. Aucune base externe.
- `android` — coque Capacitor `fr.vigiemorse.app`, sans Firebase ni Google Play.

Si `/api/health` ne répond pas, l'interface bascule en mode autonome (IndexedDB, `localStorage`, `BroadcastChannel`) et reprend l'envoi quand le réseau revient.

Limites assumées, sans service Google : l'appel téléphonique est préparé (`tel:`) et journalisé, il n'est pas passé en silence ; la notification d'un aidant sonne quand l'application est ouverte ; le relais Bluetooth LE et le Wi-Fi Direct sont natifs dans l'APK, et simulés dans le navigateur ; les objets connectés passent par une annonce BLE générique ou par trois appuis sur les boutons de volume, pas par le SDK d'une marque ; l'audio est chiffré en AES-GCM, les coordonnées restent lisibles par le serveur pour le périmètre et le SMS 114.

## Distribution

APK, Obtainium, IzzyOnDroid, F-Droid et GitHub Pages sont décrits dans [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md). La licence est MIT, compatible F-Droid.
