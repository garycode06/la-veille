# La Veille

Préparez votre journée la veille : tâches, durées, horaires calculés, chrono, calendrier et bilan.
Application web installable (PWA) en noir et blanc, avec mode clair et mode sombre.
Sans serveur, sans compte, sans dépendance à installer.

## Mettre en ligne avec GitHub Pages

1. Créez un dépôt public `la-veille` sur GitHub.
2. Envoyez **le contenu** de ce dossier à la racine du dépôt (`index.html` doit être à la racine).
   Depuis un ordinateur, vous pouvez aussi glisser les fichiers et les dossiers sur la page du dépôt
   (*Add file → Upload files*), sans utiliser les commandes ci-dessous.

   ```bash
   git init -b main
   git add .
   git commit -m "Première version de La Veille"
   git remote add origin https://github.com/VOTRE-PSEUDO/la-veille.git
   git push -u origin main
   ```

3. Dans le dépôt : **Settings → Pages → Build and deployment**.
4. Source : **Deploy from a branch**. Branche : **main**, dossier : **/ (root)**. Enregistrez.
5. Après une ou deux minutes, l'application est à l'adresse `https://VOTRE-PSEUDO.github.io/la-veille/`.

## Installer sur le téléphone

- **Android (Chrome)** : menu ⋮ → *Installer l'application* (ou *Ajouter à l'écran d'accueil*).
- **iPhone (Safari)** : bouton Partager → *Sur l'écran d'accueil*.

## Vos données

Elles restent dans le navigateur de l'appareil (`localStorage`) et ne sont pas envoyées sur GitHub.
Elles ne se synchronisent pas entre appareils. Utilisez *Réglages → Mes données* pour sauvegarder et restaurer.

## Développer

```bash
python3 -m http.server 8000
```

Puis ouvrez `http://localhost:8000`.
Après avoir ajouté un fichier, inscrivez-le dans la liste `FILES` de `sw.js`.

## Licence de la police

La police Manrope est distribuée sous licence SIL Open Font License (voir `LICENSE-police.txt`).
