# Miroir RX : prototype « personnes »

Ce candidat superpose des modèles anatomiques à la vidéo d'une personne. Il ne rend pas les objets transparents, n'applique aucun filtre vidéo global et ne sert pas de radiographie. Le mode par défaut calque le crâne et une main. Après démarrage, « Corps (essai) » ajoute une approximation de la cage thoracique, de la colonne, du bassin et des os principaux des bras et des jambes. Le casque visuel peut disparaître lorsque le visage est de profil ou trop petit. Les pieds et le suivi de plusieurs personnes ne sont pas couverts.

## Essai local

Lancer `python -m http.server 8000 --bind 127.0.0.1` dans ce dossier, puis ouvrir `http://127.0.0.1:8000/` sur ce même appareil en navigateur. Une page ouverte sur un autre appareil doit être servie en HTTPS et ouverte directement dans le navigateur, qui peut alors demander l'accès à la caméra. WebGL et Internet requis pour charger les modèles MediaPipe. Le premier chargement peut prendre plusieurs secondes. L'application ne demande pas de micro et ne stocke ni n’envoie les images. L'archive n'inclut aucun média de test. La version en ligne est un prototype d’essai.

## Vérifié et à vérifier

Vérifié dans Chromium à largeur téléphone avec une source simulée : crâne et main ensemble, overlays séparés et effacement à la sortie du cadre ; option Corps avec des maillages sur une pose debout (en fente) et détourage par le masque de la personne ; fermeture de la piste caméra, requêtes GET pour le code et les modèles. Pas encore vérifiés : caméra avant/arrière sur appareil physique, Safari iOS, fluidité et chauffe sur Honor, marche/rotation continue, profils, raccourcis de perspective et occultations complexes. Une vérification du corps sur une image ne prouve pas le suivi quand la personne marche ou se tourne. Le rendu est une illustration alignée sur des points estimés, pas de l'imagerie médicale.

## Crédits

- Adaptation de [X-Ray Mirror](https://github.com/Hashem-Al-Ghaili/xray-mirror), © Hashem Al-Ghaili, [MIT](LICENSE-reference.txt). Changements : présentation française, acquisition/arrêt de la caméra, pauses et codes de diagnostic, traitement limité à un visage et une main, mode expérimental du corps.
- Maillages tête et mains intégrés en amont : BodyParts3D, © The Database Center for Life Science, [CC BY-SA 2.1 Japon](https://creativecommons.org/licenses/by-sa/2.1/jp/), comme crédité par la référence. Modèles simplifiés et réalignés en amont. Les maillages de la tête et des mains incorporés ici sont conservés sous ces conditions.
- Maillages du corps : BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. [Licence](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) ; [fichiers sources et index PART-OF](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html). Sélection des éléments FMA, triangulation, réduction de maillage et axes adaptés pour cette version. Les IDs FMA sont dans `body-assets.mjs`. Les fichiers amont ont été récupérés dans le [dossier d'archive officiel](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/).
- [Three.js v0.160.0](https://github.com/mrdoob/three.js), [MIT](LICENSE-three.txt).
- MediaPipe Tasks Vision v0.10.32 + [Face](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js), [Hand](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js) et [Pose](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/web_js) : téléchargés à l’ouverture du suivi, pas redistribués dans cette archive.
