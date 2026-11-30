# IntraMuros

Recevez dans Gladys les **alertes**, les **actualités** et l'**agenda** que votre mairie publie sur [IntraMuros](https://www.appli-intramuros.fr/).

> Intégration **non officielle**, sans lien avec IntraMuros. Elle lit les flux publics de votre commune, ceux qu'affiche le widget officiel sur les sites des mairies : pas de compte, pas de clé d'API. Le service peut les modifier sans prévenir.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **IntraMuros** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

1. Ouvrez l'onglet **Configuration** de l'intégration.
2. Dans l'action **Trouver ma commune**, saisissez le nom de votre commune et lancez-la : la liste des communes IntraMuros correspondantes s'affiche avec leur `city_id` et leur `agglo_id`.
3. Recopiez le `city_id` dans **Identifiant de la commune**. Facultatif : recopiez l'`agglo_id` pour ajouter les actualités de votre intercommunalité.
4. Choisissez un **nom d'affichage** (ex. « Mairie de Saint-Malo ») et l'**intervalle de rafraîchissement** (30 minutes par défaut, de 5 minutes à 24 heures).
5. Enregistrez, puis cliquez sur **Tester la connexion** : l'intégration indique le nombre d'actualités, d'alertes et d'événements à venir.

## Utilisation

L'intégration crée un appareil **commune**, à ajouter depuis l'onglet **Découverte**. Il porte trois textes, mis à jour à chaque lecture :

- **Dernière actualité** : le titre de la dernière publication de la mairie ;
- **Dernière alerte** : le titre de la dernière alerte (une actualité envoyée sur une catégorie d'alerte : travaux, coupure d'eau, météo…) ;
- **Prochain événement** : la date et le titre du prochain événement de l'agenda.

## Scènes et tableaux de bord

**Déclencheurs de scène** (filtrables par commune) :

- **Nouvelle actualité de la mairie** : chaque nouvelle publication, alertes comprises. Variables : titre, texte, date de publication, auteur, catégorie d'alerte, lien, « est une alerte ».
- **Nouvelle alerte de la mairie** : seulement les alertes. Variables : titre, texte, date de publication, catégorie d'alerte, lien.
- **Nouvel événement à l'agenda** : un événement à venir ajouté à l'agenda. Variables : titre, texte, dates de début et de fin, adresse, lien.

À la première lecture d'une commune, l'intégration mémorise les publications existantes sans déclencher de scène : seules les publications suivantes déclenchent. Cinq déclenchements au plus par type et par lecture.

Exemple : « Quand une nouvelle alerte de la mairie arrive, m'envoyer un message : {{titre}} ».

**Actions de scène** :

- **Rafraîchir IntraMuros** : lit les flux tout de suite ; renvoie le nombre d'actualités, d'alertes et d'événements à venir. Elle ne déclenche aucune scène : les nouveautés le feront à la lecture planifiée suivante.
- **Lire le dernier élément** : la dernière actualité, la dernière alerte ou le prochain événement (titre, texte, date, lien), à réutiliser dans les actions suivantes, par exemple pour se faire lire l'agenda le matin.

**Widgets de tableau de bord** :

- **Actualités de la mairie** : les dernières actualités, alertes signalées, avec le nombre d'alertes, l'heure de mise à jour et un bouton **Actualiser**. Réglage « Alertes seulement » par widget.
- **Agenda de la commune** : les prochains événements, avec la date du prochain et un bouton **Actualiser**.

## Confidentialité

L'intégration n'envoie à IntraMuros que les identifiants de commune et d'intercommunalité. Elle mémorise seulement, dans son volume `/data`, les identifiants des publications déjà vues.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-intramuros/issues).
