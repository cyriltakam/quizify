# Quizify

Quizify est une application de révision statique en HTML, CSS et JavaScript natifs. Elle ne requiert ni framework, ni dépendance npm, ni backend. Les questionnaires importés sont lus localement dans le navigateur.

## Fonctionnalités

- Liste de questionnaires intégrés, définie dans `data/index.json`
- Import local de fichiers JSON
- QCM à choix simple et multiple
- Mélange des questions et des choix de réponse
- Navigation question par question
- Score, correction complète et explications facultatives
- Préférences de mélange conservées dans `localStorage`

Les questions ouvertes, l’historique, le mode examen et les statistiques ne sont pas encore implémentés.

## Format des questionnaires

Le format est compatible avec les fichiers JSON existants. `title` et `description` sont facultatifs. `questions` doit contenir de 1 à 200 questions. Chaque question comporte un texte, un tableau `options` de 2 à 10 chaînes non vides et une réponse (`answer`) sous forme d’index à partir de zéro ou de tableau d’indices valides.

```json
{
  "title": "Mon questionnaire",
  "questions": [
    {
      "question": "Quelle option est correcte ?",
      "type": "single",
      "options": ["La première", "La deuxième"],
      "answer": 0,
      "explanation": "La première option est correcte."
    },
    {
      "question": "Choisissez toutes les bonnes réponses.",
      "type": "multi",
      "options": ["A", "B", "C"],
      "answer": [0, 2]
    }
  ]
}
```

Le champ `type` peut être omis : une réponse correcte distincte implique `single`; plusieurs réponses correctes distinctes impliquent `multi`. Le champ `explanation` est facultatif. Les réponses multiples sont corrigées par correspondance exacte, sans crédit partiel.

Les propriétés acceptées sont celles montrées par ce format : toute propriété supplémentaire au niveau du questionnaire ou d’une question est rejetée. Un fichier importé doit avoir l’extension `.json` et ne pas dépasser 5 Mo.

Pour ajouter un questionnaire intégré, placez son fichier JSON dans `data/`, puis ajoutez une entrée dans `data/index.json` :

```json
{
  "id": "mon-questionnaire",
  "title": "Mon questionnaire",
  "description": "Une courte description.",
  "file": "./mon-questionnaire.json"
}
```

Le nom du fichier doit rester dans `data/` et respecter le format `./nom-du-fichier.json`.

## Lancer localement

Les modules ES et `fetch` des fichiers JSON nécessitent une origine HTTP; ouvrir directement `index.html` avec `file://` ne suffit pas. Pour une prévisualisation locale, utilisez un serveur de fichiers statiques déjà disponible, par exemple :

```bash
python -m http.server 8000
```

Puis ouvrez `http://localhost:8000/`. Cette prévisualisation locale ne fait pas partie de l’application et n’est pas nécessaire au déploiement.

## Déploiement GitHub Pages

Le workflow `.github/workflows/deploy.yml` publie directement les fichiers du dépôt, sans installation ni compilation. Il s’exécute après un push sur `main` ou `master`, ou manuellement. Dans les paramètres du dépôt, configurez **Settings → Pages → Source → GitHub Actions**.

Les ressources utilisent des chemins relatifs afin de fonctionner sous le chemin de projet GitHub Pages, par exemple `/quizify/`. Les questionnaires intégrés sont chargés par `fetch` depuis le même site; les fichiers importés sont traités localement et ne sont jamais téléversés.

## Vérification manuelle

1. Ouvrir la page d’accueil et vérifier la présence du questionnaire d’exemple.
2. Ouvrir le quiz; tester une réponse simple et plusieurs réponses.
3. Revenir à une question, modifier une sélection, puis terminer et vérifier score, correction et explications.
4. Activer les deux options de mélange et commencer un nouveau quiz.
5. Importer un JSON valide, puis un JSON invalide.
6. Vérifier la mise en page sur téléphone et ordinateur, et l’accès au clavier.

Le dépôt ne contient pas de test runner automatisé : l’application n’a pas de dépendance de développement.

## Licence

MIT. Voir [LICENSE](./LICENSE).
