# Quizify

Quizify est une application de révision statique en HTML, CSS et JavaScript natifs. Elle ne requiert ni framework, ni dépendance npm, ni backend. Les quiz intégrés sont lus localement dans le navigateur.

## Fonctionnalités

- Bibliothèque organisée par matière, chapitre et quiz dans `data/catalogue.json`
- Thème clair ou sombre avec préférence système par défaut, choix mémorisé et favicon SVG
- Sélection visuelle des niveaux de révision, avec nombre de questions et progression cumulative
- Chargement des questions uniquement à l’ouverture d’un quiz
- QCM à choix simple et multiple
- Mélange aléatoire des questions à chaque lancement, sans répéter l’ordre précédent du même quiz pendant la session
- Mélange aléatoire des réponses à chaque tentative, sans reprendre l’ordre précédent d’une question dans le même quiz
- Dernier pourcentage obtenu par niveau, affiché sur les cartes et enregistré localement dans le navigateur (sans synchronisation); un niveau supérieur calcule aussi les scores des niveaux inférieurs à partir de leurs propres questions
- Chaque niveau ouvre un choix entre réviser les erreurs mémorisées localement et commencer ou retenter le quiz; sans erreur enregistrée, la révision est désactivée
- Navigation question par question
- Score, correction complète et explications facultatives

Les questions ouvertes, l’historique, le mode examen et les statistiques ne sont pas encore implémentés.

## Organisation de la bibliothèque

`data/catalogue.json` est la source de vérité pour les matières, chapitres et références de quiz. Il regroupe les quiz par matière et par thème.

Chaque matière possède un identifiant stable, un nom affiché et un tableau `chapters`. Chaque chapitre possède un identifiant stable, un nom et un tableau `quizzes`. Chaque référence de quiz contient son identifiant, son nom de module et un chemin relatif sous `data/quizzes/<subjectId>/<chapterId>/`. Les tableaux peuvent être vides.

Le nom du module est présent dans le catalogue pour afficher la liste sans télécharger les questions. Il doit correspondre à `metadata.module` dans le fichier du quiz; cette correspondance, ainsi que l’identifiant du quiz, de la matière et du chapitre, est vérifiée lorsque le quiz est ouvert. Renommer un module nécessite donc de mettre à jour ces deux champs.

Les éléments invalides du catalogue sont signalés et ignorés individuellement; les autres matières, chapitres et quiz restent accessibles. Un fichier de quiz invalide ou dont les métadonnées ne correspondent pas au catalogue ne bloque que ce quiz.

## Format des questionnaires

Les quiz intégrés sont enregistrés dans `data/quizzes/` et doivent définir `metadata` avec `id`, `module`, `subjectId` et `chapterId`. Le tableau `questions` contient au moins une question, sans plafond imposé par l’application. Chaque question comporte un texte, un niveau (`level`), un tableau `options` de 2 à 10 chaînes non vides et une réponse (`answer`) sous forme d’index à partir de zéro ou de tableau d’indices valides.

```json
{
  "metadata": {
    "id": "identifiant-stable-du-quiz",
    "module": "Nom du module",
    "subjectId": "identifiant-de-la-matiere",
    "chapterId": "identifiant-du-chapitre"
  },
  "questions": [
    {
      "question": "Quelle option est correcte ?",
      "theme": "Notions fondamentales",
      "level": "essentiel",
      "type": "single",
      "options": ["La première", "La deuxième"],
      "answer": 0,
      "explanation": "La première option est correcte."
    },
    {
      "question": "Choisissez toutes les bonnes réponses.",
      "level": "ultra-exhaustif",
      "type": "multi",
      "options": ["A", "B", "C"],
      "answer": [0, 2]
    }
  ]
}
```

Le champ `level` est obligatoire et accepte `essentiel`, `approfondi` ou `ultra-exhaustif`. Le choix du niveau se fait avant le quiz : `essentiel` inclut les questions essentielles, `approfondi` ajoute les questions approfondies, et `ultra-exhaustif` inclut toutes les questions. Chaque quiz doit avoir au moins une question essentielle. Le champ `type` peut être omis : une réponse correcte distincte implique `single`; plusieurs réponses correctes distinctes impliquent `multi`. Les champs `theme` et `explanation` sont facultatifs. Le thème s’affiche comme tag à côté du numéro de question; sans thème, seul le numéro est affiché. Les réponses multiples sont corrigées par correspondance exacte, sans crédit partiel.

Les propriétés supplémentaires au niveau du questionnaire ou d’une question sont rejetées.

Pour ajouter un quiz intégré, placez son fichier dans `data/quizzes/<subjectId>/<chapterId>/<quizId>.json`, ajoutez ou complétez le chapitre dans `data/catalogue.json`, puis ajoutez-y une référence comprenant `id`, `module` et `file`. Les identifiants sont maintenus indépendamment des noms affichés. Le chemin doit refléter les IDs de la matière, du chapitre et du quiz, par exemple `./quizzes/architecture-entreprise/ae-fondamentaux/ae-introductions.json`.

## Lancer localement

Les modules ES et `fetch` des fichiers JSON nécessitent une origine HTTP; ouvrir directement `index.html` avec `file://` ne suffit pas. Pour une prévisualisation locale, utilisez un serveur de fichiers statiques déjà disponible, par exemple :

```bash
python -m http.server 8000
```

Puis ouvrez `http://localhost:8000/`. Cette prévisualisation locale ne fait pas partie de l’application et n’est pas nécessaire au déploiement.

## Déploiement GitHub Pages

Le workflow `.github/workflows/deploy.yml` publie directement les fichiers du dépôt, sans installation ni compilation. Il s’exécute après un push sur `main` ou `master`, ou manuellement. Dans les paramètres du dépôt, configurez **Settings → Pages → Source → GitHub Actions**.

Les ressources utilisent des chemins relatifs afin de fonctionner sous le chemin de projet GitHub Pages, par exemple `/quizify/`. Les quiz intégrés sont chargés par `fetch` depuis le même site.

## Vérification manuelle

1. Parcourir les matières, chapitres et quiz disponibles.
2. Ajouter un chapitre et un quiz de test, vérifier la navigation et la concordance des métadonnées.
3. Ouvrir le quiz; tester une réponse simple et plusieurs réponses, puis vérifier score, correction et explications.
4. Tester un quiz ou une référence de catalogue invalide et vérifier que les autres éléments restent accessibles.
5. Relancer un quiz et vérifier que l’ordre des questions est mélangé à chaque lancement.
6. Relancer un quiz et vérifier que les propositions sont mélangées, restent stables en revenant sur une question et que la correction correspond toujours aux bonnes réponses.
7. Terminer un quiz ultra-exhaustif, vérifier que les pourcentages des trois niveaux sont calculés sur les questions de chacun, puis recharger la page et vérifier qu’ils sont conservés.
8. Vérifier le déploiement sous `/quizify/`, la mise en page mobile et l’accès au clavier.
9. Basculer entre les thèmes clair et sombre, puis recharger la page pour vérifier que le choix est conservé.
10. Vérifier la lisibilité et la sélection au clavier des trois niveaux de révision, en affichage large et mobile.
11. Rater quelques questions, terminer le quiz, puis choisir le même niveau : vérifier la révision des erreurs (réponses données, bonnes réponses et explications), la nouvelle tentative et la mise à jour des erreurs après celle-ci.

Le dépôt ne contient pas de test runner automatisé : l’application n’a pas de dépendance de développement.

## Licence

MIT. Voir [LICENSE](./LICENSE).
