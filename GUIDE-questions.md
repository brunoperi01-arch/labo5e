# Modifier les exercices

Le contenu est réparti en deux fichiers : `src/questions-cm2.json` (CM2) et `src/questions-5e.json` (5ᵉ). Édite celui du niveau voulu.
Tu peux l'éditer sans toucher au code React. Après modif : `git push` (Vercel rebuild) ou `npm run build`.

## Structure : Matière → Chapitres → Questions

```json
[
  {
    "id": "maths",                 // identifiant unique de la matière (sert à la sauvegarde)
    "nom": "Mathématiques",        // nom affiché
    "icone": "➗",                  // emoji affiché sur la carte
    "couleur": "#0984E3",          // couleur du thème
    "chapitres": [
      {
        "id": "relatifs",          // identifiant unique DANS la matière
        "titre": "Les nombres relatifs",
        "sous": "Additionner, soustraire",
        "couleur": "#0984E3",
        "fiche": ["Point 1…", "Point 2…"],
        "questions": [ ... ]
      }
    ]
  }
]
```

> La sauvegarde des badges utilise la clé `idMatière:idChapitre`.
> Garde ces `id` uniques et sans espaces. Changer un `id` fait perdre le badge associé.

## Deux types de questions

### 1. QCM (choix multiple)

```json
{
  "q": "La molécule d'eau a pour formule H₂O. Combien d'atomes la composent ?",
  "choix": ["2", "3", "1", "4"],
  "bonne": 1,
  "explication": "H₂O = 2 H + 1 O = 3 atomes."
}
```

- `bonne` = **indice** de la bonne réponse dans `choix` (0 = première, 1 = deuxième, etc.).

### 2. Saisie (réponse à taper)

```json
{
  "type": "saisie",
  "q": "Écris le symbole chimique de l'oxygène.",
  "reponses": ["O"],
  "placeholder": "1 lettre",
  "explication": "L'oxygène se note O."
}
```

- `type` doit valoir **`"saisie"`** (sinon c'est traité comme un QCM).
- `reponses` = **liste** de toutes les variantes acceptées. La 1ère sert de « réponse attendue » affichée si l'élève se trompe.
- La comparaison **ignore** : majuscules, accents, espaces, séparateurs de milliers (`300 000` = `300000`).
- `placeholder` = texte grisé dans le champ (optionnel).

> Astuce : ajoute toutes les variantes plausibles dans `reponses`.
> Ex. pour l'ampère : `["A", "ampere", "amperes", "ampère", "ampères"]`.

## Ajouter un chapitre ou une matière

- **Nouveau chapitre** : copie un bloc chapitre dans le tableau `chapitres` de la matière voulue, change `id`, `titre` et les questions.
- **Nouvelle matière** : copie un bloc matière entier, change `id`, `nom`, `icone`, `couleur`, et mets-y au moins un chapitre.

L'accueil et les compteurs s'adaptent automatiquement.

## Vérifier que le JSON est valide

Une virgule en trop ou manquante casse tout. Pour tester :

```bash
node -e "require('./src/questions-cm2.json'); require('./src/questions-5e.json'); console.log('JSON OK')"
```

Si erreur → le message indique la ligne. Pas de virgule après le dernier élément d'une liste.
