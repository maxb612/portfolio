# Portfolio

Six applis à essayer dans le navigateur. Les écrans et le code sont ceux des vraies applis, toutes les données sont inventées.

| Appli | Ce qu’elle fait |
| --- | --- |
| MyMoney | Transforme un tableur de comptes en tableau de bord |
| MyYear | Raconte une vie notée heure par heure |
| Delegation | Montre en direct quelle IA travaille et sur quoi |
| RuckLab | Marque un match de rugby au clavier et calcule les statistiques |
| XV Vision | Tire un récit et des moments forts d’une vidéo de match |
| Third-Half | Réunit l’actualité du rugby par sujet |

RuckLab, XV Vision et Third-Half forment une seule appli, Ovalyse.

## Comment marchent les démos

Le site est statique, sans installation. Dans chaque dossier de `demos/`, un fichier `demo.js` remplace le serveur de l’appli et fournit les fausses données. Rien n’est envoyé, et ce que l’on saisit reste dans la page. Le match de rugby est un schéma animé, sans images réelles.

Pour l’ouvrir sur un ordinateur : `python3 -m http.server`, puis http://localhost:8000. Ce petit serveur ne permet pas d’avancer dans la vidéo du match, le site en ligne si.
