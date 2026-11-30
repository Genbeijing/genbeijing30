# GEN-BEIJING 30

Assistant féministe et responsable pour informer, former, protéger et mobiliser autour des droits des femmes et des filles (Bénin d'abord).

Cette version correspond au MVP « nouveau design ». Le fonctionnement de l'application n'a pas été modifié : `public/index.html` est une copie exacte du fichier d'origine.

## Contenu du projet

```
gen-beijing-30/
├── public/
│   ├── index.html        ← l'application complète (pages, styles, fiches FR/EN, logique)
│   └── _headers          ← en-têtes de sécurité Cloudflare
├── functions/
│   └── api/chat.js       ← petit serveur (Cloudflare Pages Function) qui appelle Gemini
├── src/
│   └── content.js        ← copie des fiches et consignes de l'IA (identique à index.html)
├── .dev.vars.example     ← modèle pour les tests en local
├── .gitignore
└── README.md
```

L'application n'a ni dépendance ni étape de compilation : tout est dans `index.html` (HTML, CSS, JavaScript, ressources). Elle n'utilise aucune image externe : le logo, les icônes et les visuels sont dessinés par le code.

### Pourquoi `functions/api/chat.js` ?

Sur Claude, l'assistant fonctionnait grâce à l'IA intégrée de Claude. Hors de Claude, la page envoie ses demandes à `/api/chat`. Ce fichier reçoit la demande (question, kit de séance, visuel), reprend exactement les mêmes consignes et les mêmes fiches que l'application, puis interroge Gemini avec votre clé secrète. La clé n'apparaît jamais dans le code public.

Sans ce fichier, la page s'afficherait, mais l'assistant, le kit de séance et le visuel répondraient « L'assistant n'est pas disponible ici ».

## Étape 1 : obtenir une clé Gemini (gratuite)

1. Allez sur https://aistudio.google.com/apikey
2. Connectez-vous avec un compte Google et créez une clé API.
3. Copiez la clé. Ne la collez jamais dans GitHub, ni dans un message public.

## Étape 2 : mettre le projet sur GitHub

1. Créez un compte sur https://github.com, puis un nouveau dépôt (par exemple `gen-beijing-30`).
2. Décompressez le fichier ZIP, puis envoyez **tout son contenu** dans le dépôt (bouton « Add file » > « Upload files »). Gardez bien les dossiers `public`, `functions` et `src` tels quels.
3. Validez avec « Commit changes ».

## Étape 3 : publier sur Cloudflare Pages

1. Sur https://dash.cloudflare.com : « Workers & Pages » > « Create » > onglet « Pages » > « Connect to Git ».
2. Choisissez votre dépôt `gen-beijing-30`.
3. Réglages de construction :
   - Framework preset : **None**
   - Build command : **laisser vide**
   - Build output directory : **`public`**
4. Ouvrez « Environment variables » (Production) et ajoutez :
   - `GEMINI_API_KEY` = votre clé Gemini (choisissez le type « Secret »)
   - facultatif : `GEMINI_MODEL` = le nom du modèle Gemini à utiliser (par défaut : `gemini-2.5-flash`)
5. Cliquez sur « Save and Deploy ». Vous obtenez une adresse du type `https://gen-beijing-30.pages.dev`.

Si vous ajoutez ou changez une variable après le premier déploiement, relancez un déploiement (« Deployments » > « Retry deployment »), car les variables ne s'appliquent qu'aux nouveaux déploiements.

## Vérifier que tout fonctionne

Ouvrez le lien, puis testez : une question dans « Assistant », un kit dans « Séance », un visuel dans « Visuel ». Le bouton « Partager le lien » utilise automatiquement l'adresse du nouveau site.

Si une réponse échoue : vérifiez que `GEMINI_API_KEY` est bien présente et que le déploiement a été relancé. Si le modèle par défaut n'est plus proposé par Google, mettez le nom d'un modèle actuel (visible dans Google AI Studio) dans `GEMINI_MODEL`.

## Tester en local (facultatif, ordinateur)

```
cp .dev.vars.example .dev.vars    # puis écrire votre clé dans .dev.vars
npx wrangler pages dev public
```

## Points à régler avant de diffuser largement

- **Limiter les abus** : l'assistant est public et utilise votre quota Gemini. Dans Cloudflare, ajoutez une règle de limitation de débit (Security > WAF > Rate limiting rules) sur le chemin `/api/chat`.
- **Confidentialité** : les questions des utilisatrices sont envoyées à Gemini. Sur l'offre gratuite de Google, les échanges peuvent être utilisés pour améliorer ses produits. Comme les questions peuvent toucher à des sujets sensibles, prévoyez une mention d'information claire pour les utilisatrices, ou passez à une offre payante plus tard.
- **Contenu à valider** : la fiche « Cadre juridique au Bénin » est encore un brouillon à faire relire par une juriste, et la page « Aide » contient des contacts locaux « à renseigner et vérifier ». Ces deux éléments sont à compléter avant le pilote. Les contacts d'aide se trouvent dans `public/index.html` (liste `AIDE`). La fiche juridique se trouve dans `public/index.html` et dans `src/content.js` : modifiez-la aux deux endroits, en gardant les deux identiques.
