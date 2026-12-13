# Pont balise

VigieMorse ne contacte pas les serveurs Apple ou Google. Ce conteneur stocke des positions déjà déchiffrées.

```bash
docker compose -f deploy/beacon-bridge/docker-compose.yml up
```

Puis, dans l'application, indiquez `http://127.0.0.1:8788`.

Pour obtenir des rapports Find My, lancez vous-même [macless-haystack](https://github.com/dchristl/macless-haystack) avec un compte Apple secondaire. Pour Find Hub, lancez vous-même [GoogleFindMyTools](https://github.com/leonboe1/GoogleFindMyTools). Envoyez ensuite chaque position :

```bash
curl -X POST http://127.0.0.1:8788/positions \
  -H 'content-type: application/json' \
  -d '{"publicKey":"...","source":"find-my","lat":48.85,"lng":2.35,"timestamp":"2026-12-13T18:00:00.000Z"}'
```

Ces deux projets parlent aux réseaux Apple et Google. C'est contraire à leurs conditions. Le compte utilisé peut être bloqué. Ne les embarquez pas dans l'APK F-Droid.
