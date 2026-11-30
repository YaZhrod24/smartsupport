# Guide SmartSupport

Application de support de tickets avec Node.js, Express, Vue 3 et MySQL. L’IA Gemini sert à classer les tickets et à proposer une réponse que le technicien doit relire avant envoi.

## Prérequis

- Node.js 20 ou plus récent et npm
- MySQL en fonctionnement (par exemple MySQL depuis Laragon)
- Une clé API Gemini pour activer les fonctions IA (facultative pour lancer l’application)

## Installation sous Windows

Dans PowerShell, à la racine du projet :

```powershell
Copy-Item .env.example .env -Force
npm install
```

Ouvre `.env`. Remplace `JWT_SECRET` par une chaîne aléatoire de 32 caractères minimum, définis ton propre `SEED_STAFF_PASSWORD` (10 caractères minimum), et configure les identifiants MySQL si nécessaire. Pour l’IA, ajoute ta clé à `GEMINI_API_KEY` dans `.env` uniquement. Ne partage jamais cette clé et ne la mets ni dans le README, ni dans le code ou le frontend.

Générer une clé de session aléatoire :

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Si une vraie clé API a été publiée ou partagée, révoque-la et crée-en une nouvelle.

## Initialiser et lancer

Démarre MySQL dans Laragon, puis exécute :

```powershell
npm run db:init
npm run dev
```

Ouvre http://127.0.0.1:5173. L’API répond sur http://127.0.0.1:3000/api/health.

## Identifiants de test

Le compte technicien est créé à partir des valeurs dans `.env` :

- E-mail : valeur de `SEED_STAFF_EMAIL` (par défaut `technicien@smartsupport.local`)
- Mot de passe : la valeur que tu as choisie pour `SEED_STAFF_PASSWORD`

`change-this-before-use` dans `.env.example` est un texte de remplacement, pas un mot de passe recommandé. Change-le dans `.env` avant de lancer `npm run db:init`. L’inscription depuis l’interface crée un compte client avec l’e-mail et le mot de passe que tu choisis sur le formulaire.

Si le compte technicien a déjà été créé dans MySQL, changer `SEED_STAFF_PASSWORD` ne change pas le mot de passe du compte existant : l’initialisation conserve les comptes déjà créés.

## Parcours à essayer

1. Connecte-toi comme technicien avec les identifiants décrits ci-dessus.
2. Crée un compte client via « Créer un compte client ».
3. En tant que client, ouvre un ticket, choisis un produit et décris le problème.
4. Vérifie le classement IA ou le message d’indisponibilité si aucune clé API n’est configurée.
5. Connecte-toi en technicien, filtre les tickets par statut/priorité et ouvre le ticket.
6. Demande une ébauche IA, relis-la et modifie-la si nécessaire avant de l’envoyer. Essaie aussi de répondre manuellement et de fermer le ticket.

## Vérifications

```powershell
npm test
npm run build
```

## Configuration et données

- `.env` est local et ignoré par Git. `.env.example` ne contient que des valeurs d’exemple.
- La base `SmartSupport` et ses tables sont créées depuis `doc/bdd.sql` par `npm run db:init`; il n’est pas nécessaire d’importer le fichier séparément. La migration conserve les anciennes tables et copie les comptes/produits existants vers le schéma `CLIENT`, `TECHNICIEN`, `PRODUIT`, `CAT_DEMANDE`, `TICKET` et `MESSAGE`. L’utilisateur MySQL doit avoir le droit de créer une base et des tables.
- Les données du ticket sont envoyées à Gemini pour la classification ou la rédaction. Les adresses e-mail et numéros de téléphone détectés sont masqués avant l’appel. N’utilise pas de vraies données personnelles lors d’une démonstration sans autorisation.
- Le classement IA peut échouer indépendamment de la création du ticket; le message l’indique et le technicien peut renseigner le classement manuellement.
- Les réponses IA sont des brouillons seulement. Le technicien doit les vérifier et les envoyer explicitement.
- Pour créer un build frontend : `npm run build`. Pour lancer l’API après configuration : `npm start`.

## Limites avant déploiement public

Cette version est conçue pour un projet/démonstrateur local. Avant un déploiement public, ajouter notamment une politique de confidentialité et de conservation, une gestion de comptes complète, une protection CSRF adaptée au domaine, des journaux d’audit, sauvegardes et migrations de base de données.
