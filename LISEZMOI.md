# OL Budget — code source

Application de gestion de budget (Perso / Pro) pour Android et Windows.
Données chiffrées sur l'appareil (AES-256, code PIN), aucun serveur.

## Contenu
- `src/` : l'application (HTML/CSS/JavaScript, Vite)
- `electron/` : la version Windows (Electron)
- `android/` : la version Android (Capacitor)
- `.github/workflows/build.yml` : fabrication automatique de l'APK et des .exe sur GitHub

## Fabriquer soi-même
1. Installer Node.js 22, puis dans ce dossier : `npm ci`
2. Tester dans le navigateur : `npm run dev`
3. Windows (sur un PC Windows) : `npm run win` → fichiers dans `release/`
4. Android : `npx vite build && npx cap sync android`, puis ouvrir `android/` dans Android Studio
   (ou envoyer le dossier sur GitHub : l'APK se fabrique tout seul).

La clé de signature Android n'est volontairement PAS incluse (fichier séparé à garder en lieu sûr).
