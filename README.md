# عوايدي

Coach d'habitudes et d'attitudes en darija algérienne, avec IA.

- `public/` : l'interface, partagée par les deux versions. Vocabulaire régional : `dialects.js`. Programmes et exercices : `content.js`. Consignes données à l'IA : `prompts.js`.
- `server/` : la version indépendante (comptes, quotas, IA, paiement, rappels).
- `artifact/` : ce qui est propre au prototype sur claude.ai.

## Essayer sur son ordinateur

Il faut Node.js 22.13 ou plus récent.

    npm install
    cp .env.example .env
    npm start

Ouvrir http://localhost:3000. Au démarrage, le terminal indique ce qui est actif. Sans clé, tout marche sauf le coach, le paiement, les rappels et les e-mails.

## Mettre en ligne

1. Un serveur (VPS) avec Docker et un nom de domaine en **https**. Les rappels et les connexions sécurisées en ont besoin.
2. Remplir `.env` :
   - `PUBLIC_URL` : l'adresse https. `CONTACT_EMAIL` : votre adresse. `TRUST_PROXY=1`.
   - `ANTHROPIC_API_KEY` : à créer sur platform.claude.com.
   - `VAPID_*` : lancer `npm run admin keys` une seule fois et coller les deux lignes. Ne plus les changer ensuite, sinon les rappels déjà activés s'arrêtent.
   - `CHARGILY_KEY` : d'abord la clé de test avec `CHARGILY_MODE=test`. Faire un paiement complet, puis passer à `live`.
   - `SMTP_URL` et `MAIL_FROM` : pour « mot de passe oublié ».
3. Lancer :

       docker build -t awaydi .
       docker run -d --restart unless-stopped --env-file .env -p 127.0.0.1:3000:3000 -v awaydi-data:/data --name awaydi awaydi

   Avec `--env-file`, enlever les commentaires en fin de ligne dans `.env`, car Docker les prend pour la valeur.
4. Mettre Caddy devant, il s'occupe du https. Fichier `Caddyfile` :

       votre-domaine.dz {
         reverse_proxy 127.0.0.1:3000
       }

5. Sauvegarder chaque jour le volume `awaydi-data`. Toutes les données sont dans `awaydi.db`. Une seule copie de l'app doit tourner à la fois.

## Gérer

    npm run admin stats                      comptes, abonnés, dinars, coût réel de l'IA, fonctions utilisées
    npm run admin words                      corrections de darija envoyées, par parler
    npm run admin grant email@x.dz 30        offrir ou activer 30 jours (testeur, paiement par CCP ou BaridiMob)

Avec Docker : `docker exec awaydi node server/admin.js stats`.

## Prix et coût de l'IA

Gratuit : habitudes, programmes prêts, aide immédiate, rappels, et `TRIAL_ANSWERS` réponses du coach. Abonné : `PREMIUM_ANSWERS` réponses par période de 30 jours. Tout se règle dans `.env`. `AI_DAILY_BUDGET_USD` coupe le coach pour la journée quand la dépense est atteinte.

Avant d'annoncer un prix, regarder `dollarsEach` dans `npm run admin stats` : c'est le coût réel d'une réponse.

Le modèle par défaut est `claude-opus-5-6` (conservation des données 30 jours chez Anthropic). `CLAUDE_MODEL=claude-sonnet-5-6` coûte moitié moins par token. Comparer la qualité de la darija avant de changer.

## Tests

    npm test
