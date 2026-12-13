# Distribuer VigieMorse

VigieMorse est sous licence MIT. L'application web fonctionne seule, et l'APK Android ne dépend d'aucun service Google, Firebase ou Play. Le guide ci-dessous décrit les canaux, pas une mise en ligne déjà effectuée.

## GitHub Pages

Le workflow [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) publie la PWA à chaque poussée sur `main`.

Adresse prévue : <https://dlnraja.github.io/vigiemorse/>

Le build utilise `VITE_BASE=/vigiemorse/`. Une copie `404.html` permet d'ouvrir `/watch/:code` directement. Sans API sur `github.io`, l'application passe en mode autonome : le suivi en direct est partagé entre les onglets du même navigateur, et le SMS contient les coordonnées.

Il faut activer GitHub Pages sur la source **GitHub Actions** dans les réglages du dépôt.

## GitHub Releases et APK

Le workflow [`.github/workflows/release-apk.yml`](../.github/workflows/release-apk.yml) part sur une étiquette `v*` ou à la main (`workflow_dispatch`). Le palier `patch`, `minor`, `major` ou `explicit` met à jour Gradle, `package.json`, la recette F-Droid et le journal fastlane, crée l'étiquette et construit l'APK dans le même workflow : une étiquette poussée avec `GITHUB_TOKEN` ne relance pas les autres workflows. Il s'appuie sur le SDK Android déjà installé sur `ubuntu-latest` (`scripts/prepare-android-sdk.sh`).

- Sans secrets, il produit un APK de débogage nommé `VigieMorse.apk`, un avertissement, et `SHA256SUMS.txt`. Pas d'AAB.
- Signature : `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Les anciens noms `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` restent acceptés. Le keystore est passé par `VIGIE_KEYSTORE_FILE` dans `android/app/build.gradle`.
- Si la poussée vers `main` est bloquée, déposer un jeton `RELEASE_TOKEN` avec le droit `contents: write`.
- Huawei AppGallery : `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_APP_ID`. Absents, l'étape est ignorée.
- Amazon et Samsung ne partent que si les variables de dépôt `ENABLE_AMAZON` ou `ENABLE_SAMSUNG` valent `true`, et échouent si les secrets manquent. Ils ne simulent pas une publication.
- Dependabot ouvre des mises à jour npm, Gradle et Actions. Il ne déclenche pas ce workflow.

Créer un keystore :

```bash
keytool -genkeypair -v -keystore vigiemorse.jks -alias vigiemorse -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 vigiemorse.jks
```

L'APK `v1.0.0` déjà publié est signé avec la clé de débogage. Une clé release imposera une désinstallation.

Lien prévu une fois la première étiquette poussée : <https://github.com/dlnraja/vigiemorse/releases/latest>

Identifiant Android : `fr.vigiemorse.app`. La géolocalisation et le micro passent par le WebView, pas par les bibliothèques Play.

## Obtainium

Obtainium peut suivre les releases GitHub du dépôt `dlnraja/vigiemorse`. Après la première étiquette `v*`, ajouter cette adresse dans Obtainium. L'application prévient alors des nouveaux APK et de leur empreinte SHA-256.

## IzzyOnDroid

IzzyOnDroid peut référencer un APK publié sur GitHub Releases. La demande se fait auprès de leur dépôt une fois qu'une release signée existe, avec le lien de la release, l'empreinte SHA-256 et la fiche [fastlane](../fastlane/metadata/android).

## F-Droid

La recette prête à proposer est [fdroid/fr.vigiemorse.app.yml](../fdroid/fr.vigiemorse.app.yml). Elle vise l'étiquette `v1.0.0`, le code de version `1` et un build Gradle après `npm ci`, `npm run build` et `npx cap sync android`. Les métadonnées fastlane sont dans `fastlane/metadata/android/fr-FR` et `en-US`, avec les captures mobiles.

F-Droid compile et signe lui-même. La recette ne télécharge pas de binaire propriétaire. Le dépôt Maven Google reste celui des bibliothèques AndroidX, sans plugin `google-services`.

Le module expérimental de balise Find My / Find Hub est dans le même APK, actif par défaut, et se coupe dans les réglages. L'usage est contraire aux conditions d'Apple et de Google : un compte secondaire est recommandé. Il n'appelle aucun hôte Apple ou Google : la personne saisit l'adresse de son pont auto-hébergé. L'émission depuis le téléphone ne part que si un root est détecté ; sinon une balise ESP32 ou nRF reste optionnelle. L'anti-fonction NonFreeNet n'est pas déclarée, et il n'y a pas de flavor séparé. Les firmwares et les clients macless-haystack / GoogleFindMyTools restent hors de l'APK. Référence : https://korben.info/en/openhaystack-track-belongings-apple-find-my-network.html

Avant la demande, pousser l'étiquette `v1.0.0` correspondant au `versionCode` 1. Si le serveur de build impose un autre Node.js, la ligne `prebuild` installe Node 22 pour cette compilation.

## Vérifier avant une release

```bash
npm ci
npm run lint
npm test
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

L'APK de débogage se trouve dans `android/app/build/outputs/apk/debug/`.
