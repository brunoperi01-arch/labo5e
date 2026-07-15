# Labo — Réviser (CM2 & 5ᵉ)

Application de révision et d'entraînement pour le CM2 et la 5ème, multi-matières.
React + Vite, installable sur mobile (PWA), progression sauvegardée sur l'appareil.

## Contenu

- **2 niveaux** : CM2 et 5ᵉ, choisis au démarrage (sélecteur), avec progression séparée
- 6 matières par niveau : Physique-Chimie, Mathématiques, SVT, Histoire-Géo, Français, Anglais
- 36 chapitres au total (18 par niveau), ~350 exercices (programmes officiels)
- Fiche de révision + quiz par chapitre (QCM et exercices à compléter)
- Points, bonus de série, médailles (Or / Argent / Bronze)
- **Défi du jour** : une matière tirée chaque jour, objectif de 100 points à atteindre (change à minuit)
- Progression (points totaux + badges) **conservée localement** sur le téléphone, aucun serveur

---

## 1. Tester en local (optionnel)

```bash
npm install
npm run dev
```

Ouvre l'adresse affichée (http://localhost:5173).

---

## 2. Déployer sur Vercel

### Option A — depuis GitHub (recommandé)

1. Crée un dépôt GitHub et pousse ce dossier dedans.
2. Sur https://vercel.com → **Add New… → Project** → importe le dépôt.
3. Vercel détecte Vite automatiquement. Laisse les réglages par défaut :
   - Framework Preset : **Vite**
   - Build Command : `npm run build`
   - Output Directory : `dist`
4. Clique **Deploy**. En ~1 minute tu obtiens une URL `https://labo-5e-xxx.vercel.app`.

### Option B — sans GitHub, en ligne de commande

```bash
npm install -g vercel
vercel        # première fois : suit les questions, accepte les défauts
vercel --prod # déploiement en production
```

---

## 3. Installer sur le téléphone de ton ado

Une fois l'URL Vercel ouverte dans le navigateur du téléphone :

- **iPhone (Safari)** : bouton Partager → **Sur l'écran d'accueil**.
- **Android (Chrome)** : menu ⋮ → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).

L'app apparaît alors comme une vraie appli (icône, plein écran, fonctionne hors-ligne).

---

## Notes

- **Données** : points et badges sont stockés dans le navigateur (`localStorage`), uniquement sur l'appareil. Vider les données du navigateur ou changer de téléphone les efface. Le bouton « réinitialiser » sur l'accueil remet tout à zéro.
- **Hors-ligne** : grâce au service worker (PWA), l'app se relance sans connexion une fois ouverte au moins une fois.
- **Modifier les questions** : tout est dans `src/questions.json`. Voir `GUIDE-questions.md` pour la structure (QCM et exercices à remplir). Aucun code React à toucher.
