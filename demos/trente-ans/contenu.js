// Contenu de la démo : Sam, ses souvenirs et ses réponses sont inventés. [français, anglais]
export const EXEMPLES = false;

// La première réponse de chaque liste est la bonne, le site mélange l'ordre à chaque partie.
export const SEUIL = 8;
// Question bonus, posée avant le quiz : 1 point en plus
export const AVANT = [
  { q: ['Quand Sam est-il né ?', 'When was Sam born?'],
    r: [['Deux semaines après la date prévue', 'Two weeks after the due date'], ['Pile à l’heure', 'Right on time'], ['Un 29 février, une fois tous les quatre ans', 'On 29 February, once every four years'], ['J’attends la notification', 'I’m waiting for the notification']],
    mot: ['Il compte rattraper ce retard avant ses 40 ans.', 'He plans to catch up before he turns 40.'] },
];
export const FACILE = [
  { q: ['Quel est le plat préféré de Sam ?', 'What is Sam’s favourite dish?'],
    r: [['Les lasagnes', 'Lasagne'], ['Les sushis', 'Sushi'], ['Le bord des pizzas des autres', 'The crusts of other people’s pizzas'], ['Les glaçons, bien cuits', 'Ice cubes, well done']],
    mot: ['Froides, au petit déjeuner, debout.', 'Cold, for breakfast, standing up.'] },
  { q: ['Comment s’appelle le levain de Sam ?', 'What is Sam’s sourdough starter called?'],
    r: [['Gérard', 'Gerard'], ['Il n’a pas de nom', 'It has no name'], ['Maître Levain', 'Doughbi-Wan'], ['Sam, et Sam s’appelle Gérard', 'Sam, and Sam is called Gerard']],
    mot: ['Il se nourrit deux fois par jour. Gérard aussi.', 'He eats twice a day. So does Gerard.'] },
  { q: ['Quel métier Sam voulait-il faire enfant ?', 'What did young Sam want to be?'],
    r: [['Conducteur de chasse-neige', 'A snowplough driver'], ['Pompier', 'A firefighter'], ['Retraité', 'Retired'], ['Grille-pain, mais à son compte', 'A toaster, but self-employed']],
    mot: ['Il a grandi au bord de la mer.', 'He grew up by the sea.'] },
  { q: ['Quel est son vrai talent caché ?', 'What is his real hidden talent?'],
    r: [['Rattraper des cacahuètes avec la bouche', 'Catching peanuts in his mouth'], ['Jongler avec cinq balles', 'Juggling five balls'], ['Plier un drap-housse', 'Folding a fitted sheet'], ['Parler couramment le pigeon', 'Speaking fluent pigeon']],
    mot: ['Il y a un mini-jeu pour le vérifier.', 'There is a mini-game to prove it.'] },
  { q: ['De quel instrument joue Sam ?', 'Which instrument does Sam play?'],
    r: [['Du triangle', 'The triangle'], ['De la guitare', 'The guitar'], ['Du silence, mais fort', 'Silence, but loudly'], ['Du micro-ondes', 'The microwave']],
    mot: ['Un seul concert, une seule note. Mais juste.', 'One gig, one note. The right one, though.'] },
  { q: ['En trottinette autour de la Suisse, combien de temps tient-il ?', 'Touring Switzerland by scooter, how long does he last?'],
    r: [['Un week-end', 'One weekend'], ['Trois semaines', 'Three weeks'], ['Le temps de mettre le casque', 'Long enough to put his helmet on'], ['Il roule encore, ne lui dites rien', 'He is still going, don’t tell him']],
    mot: ['La facture de téléphone, elle, a fait le tour complet.', 'His phone bill did the full tour.'] },
  { q: ['Comment Sam est-il arrivé au sommet de la montagne ?', 'How did Sam reach the top of the mountain?'],
    r: [['En téléphérique', 'By cable car'], ['À pied', 'On foot'], ['À pied, depuis le téléphérique', 'On foot, from the cable car'], ['La montagne est descendue', 'The mountain came down']],
    mot: ['Le drapeau, il l’a porté lui-même.', 'He did carry the flag himself.'] },
  { q: ['Que perd-il à chaque déménagement ?', 'What does he lose every time he moves house?'],
    r: [['Les vis du lit', 'The bed screws'], ['Ses clés', 'His keys'], ['Un ami, au quatrième étage', 'A friend, on the fourth floor'], ['L’appartement', 'The flat']],
    mot: ['Trois lits, zéro vis.', 'Three beds, no screws.'] },
  { q: ['Qui commande à la maison ?', 'Who is in charge at home?'],
    r: [['Le chat', 'The cat'], ['Sam', 'Sam'], ['Gérard', 'Gerard'], ['Le voisin du dessous, au balai', 'The neighbour downstairs, with a broom']],
    mot: ['Une cerise de la maison en apporte la preuve.', 'One of the cherries in the house proves it.'] },
  { q: ['Enfin, son pire défaut ?', 'Finally, his worst flaw?'],
    r: [['Il raconte la fin des films', 'He gives away film endings'], ['Il est têtu', 'He is stubborn'], ['Il est trop modeste', 'He is too modest'], ['Certains soirs, il est une chaise', 'Some evenings, he is a chair']],
    mot: ['À la fin, c’est le bateau qui coule.', 'In the end, the ship sinks.'] },
];
export const DUR = [
  { q: ['Quel est le premier mot de Sam ?', 'What was Sam’s first word?'],
    r: [['Non', 'No'], ['Maman', 'Mum'], ['Encore', 'More'], ['Anticonstitutionnellement', 'Antidisestablishmentarianism']],
    mot: ['Il n’a pas changé d’avis depuis.', 'He has not changed his mind since.'] },
  { q: ['En quelle année son équipe gagne-t-elle le tournoi du village ?', 'In which year does his team win the village tournament?'],
    r: [['2006', '2006'], ['2004', '2004'], ['2008', '2008'], ['L’an prochain, promis', 'Next year, he promises']],
    mot: ['C’est écrit dans le couloir.', 'It’s written in the hallway.'] },
  { q: ['À quel poste jouait-il ce jour-là ?', 'What position did he play that day?'],
    r: [['Remplaçant', 'Substitute'], ['Gardien', 'Goalkeeper'], ['Ailier', 'Winger'], ['Poteau gauche', 'Left goalpost']],
    mot: ['Le meilleur banc du tournoi.', 'The best bench of the tournament.'] },
  { q: ['Comment s’appelait son groupe ?', 'What was his band called?'],
    r: [['Les Chaussettes Seules', 'The Odd Socks'], ['Les Volets Clos', 'The Closed Shutters'], ['Triangle Rouge', 'Red Triangle'], ['Les Beatles, mais de Bretagne', 'The Beatles, but local']],
    mot: ['Séparés après un concert. Divergences de pointure.', 'Split after one gig. Differences over sizing.'] },
  { q: ['Combien lui coûte le téléphone en Suisse ?', 'How much was the Swiss phone bill?'],
    r: [['110 €', '€110'], ['45 €', '€45'], ['230 €', '€230'], ['Une trottinette', 'One scooter']],
    mot: ['On la retrouve dans le mini-jeu, à éviter.', 'It turns up in the mini-game. Avoid it.'] },
  { q: ['En quelle année naît Gérard ?', 'In which year was Gerard born?'],
    r: [['2020', '2020'], ['2018', '2018'], ['2022', '2022'], ['Avant la farine', 'Before flour']],
    mot: ['Une année où l’on avait le temps.', 'A year when people had time.'] },
  { q: ['Quelle chanson l’envoie sur la piste de danse ?', 'Which song sends him to the dance floor?'],
    r: [['Celle qui passe', 'Whichever one is on'], ['Un slow', 'A slow one'], ['Une valse', 'A waltz'], ['La musique d’attente des impôts', 'The tax office hold music']],
    mot: ['Il n’est pas difficile.', 'He is not picky.'] },
  { q: ['Combien de cartons pour son dernier déménagement ?', 'How many boxes for his last move?'],
    r: [['41', '41'], ['28', '28'], ['63', '63'], ['Un seul, très grand', 'Just one, very large']],
    mot: ['Dont 12 marqués « divers ».', '12 of them labelled “misc”.'] },
  { q: ['Quelle est la plus grande peur de Sam ?', 'What is Sam’s greatest fear?'],
    r: [['Les appels sans SMS avant', 'Calls without a text first'], ['Les araignées', 'Spiders'], ['L’altitude', 'Heights'], ['Que Gérard apprenne à parler', 'That Gerard learns to talk']],
    mot: ['Il a laissé sonner pour réfléchir.', 'He let it ring while he thought about it.'] },
  { q: ['Que cherche Sam avec sa longue-vue ?', 'What is Sam looking for with his spyglass?'],
    r: [['La suite', 'What comes next'], ['La terre', 'Land'], ['Le chat', 'The cat'], ['Les vis du lit', 'The bed screws']],
    mot: ['Et, si possible, les vis.', 'And the screws, if possible.'] },
];

export const FRISE = [
  { an: 1997, t: ['Sam arrive avec deux semaines de retard. Une habitude est née.', 'Sam arrives two weeks late. A habit is born.'] },
  { an: 1998, t: ['Premier mot : « non ».', 'First word: “no”.'] },
  { an: 2001, photo: 'photos/ecole.svg', alt: ['Dessin : Sam enfant, très sérieux, sur sa photo d’école', 'Drawing: young Sam, very serious, in his school photo'], t: ['Photo d’école. On lui avait demandé de sourire.', 'School photo. He had been asked to smile.'] },
  { an: 2006, photo: 'photos/foot.svg', alt: ['Dessin : Sam lève les bras derrière le banc des remplaçants', 'Drawing: Sam with his arms up behind the substitutes’ bench'], t: ['Son équipe gagne le tournoi du village. Sam a très bien tenu le banc.', 'His team wins the village tournament. Sam held the bench beautifully.'] },
  { an: 2012, t: ['Premier et dernier concert des Chaussettes Seules, avec Sam au triangle.', 'First and last gig of The Odd Socks, with Sam on triangle.'] },
  { an: 2018, photo: 'photos/trottinette.svg', alt: ['Dessin : Sam en trottinette devant les montagnes, un énorme sac sur le dos', 'Drawing: Sam on a scooter in front of the mountains with a huge backpack'], t: ['Grand tour de Suisse en trottinette. Bilan : un week-end et 110 € de téléphone.', 'The grand scooter tour of Switzerland. Final tally: one weekend and a €110 phone bill.'] },
  { an: 2020, photo: 'photos/pain.svg', alt: ['Dessin : Sam serre un pain qui sourit', 'Drawing: Sam hugging a smiling loaf of bread'], t: ['Naissance de Gérard, son levain. Ils vont bien tous les deux.', 'Gerard the sourdough starter is born. Both are doing well.'] },
  { an: 2022, photo: 'photos/sommet.svg', alt: ['Dessin : Sam au sommet avec un drapeau, un téléphérique derrière lui', 'Drawing: Sam at a summit with a flag, a cable car behind him'], t: ['Sam atteint enfin un sommet. Merci le téléphérique.', 'Sam finally reaches a summit. Thank you, cable car.'] },
  { an: 2024, photo: 'photos/cartons.svg', alt: ['Dessin : Sam inquiet, une vis à la main, au milieu des cartons', 'Drawing: a worried Sam holding one screw among moving boxes'], t: ['41 cartons, un lit, et la vis qui restait.', '41 boxes, one bed, and one screw left over.'] },
  { an: 2026, photo: 'photos/aurore.svg', alt: ['Dessin : Sam bouche bée sous une aurore boréale', 'Drawing: Sam open-mouthed under the northern lights'], t: ['Une aurore boréale. Pour une fois, il ne raconte pas la fin.', 'The northern lights. For once, he doesn’t give away the ending.'] },
  { an: 2027, photo: 'photos/longuevue.svg', alt: ['Dessin : Sam regarde la mer dans une longue-vue', 'Drawing: Sam looking out to sea through a spyglass'], t: ['30 ans. Tu es ici. Sam, lui, cherche déjà la suite.', '30. You are here. Sam is already looking for what comes next.'] },
];

// Dessins cachés derrière les cerises de la maison. x, y : place dans le décor (scenes.js)
export const CACHEES = [
  { id: 'cactus', x: 727, y: 584, alt: ['Dessin : Sam prend un cactus dans ses bras', 'Drawing: Sam hugging a cactus'], t: ['Un câlin, c’est surtout une question de confiance.', 'A hug is mostly a matter of trust.'] },
  { id: 'chat', x: 124, y: 566, alt: ['Dessin : un chat noir couché sur la tête de Sam', 'Drawing: a black cat lying on Sam’s head'], t: ['Le chat a choisi sa place. Sam sert de meuble.', 'The cat has picked its spot. Sam is furniture.'] },
  { id: 'reveil', x: 648, y: 284, alt: ['Dessin : Sam décoiffé devant un miroir', 'Drawing: Sam with wild hair in front of a mirror'], t: ['Coiffé par la nuit.', 'Hair by: the night.'] },
  { id: 'parapluie', x: 586, y: 112, alt: ['Dessin : il pleut sous le parapluie de Sam', 'Drawing: it is raining under Sam’s umbrella'], t: ['Le parapluie marche très bien. Dans l’autre sens.', 'The umbrella works perfectly. The other way round.'] },
  { id: 'casserole', x: 478, y: 464, alt: ['Dessin : Sam, une casserole sur la tête et une cuillère à la main', 'Drawing: Sam with a saucepan on his head and a spoon in his hand'], t: ['Le chef est prêt. La cuisine, moins.', 'The chef is ready. The kitchen, less so.'] },
  { id: 'sandwich', x: 225, y: 746, alt: ['Dessin : Sam devant un sandwich plus large que lui', 'Drawing: Sam behind a sandwich wider than he is'], t: ['Un petit creux.', 'Just a little snack.'] },
  { id: 'glace', x: 594, y: 226, alt: ['Dessin : la glace de Sam est tombée sur sa tête', 'Drawing: Sam’s ice cream has landed on his head'], t: ['La glace est à l’abri du chien. C’était le plan.', 'The ice cream is safe from the dog. That was the plan.'] },
];
export const BONUS = { id: 'danse', alt: ['Dessin : Sam danse sous une boule à facettes', 'Drawing: Sam dancing under a disco ball'], t: ['7 cerises sur 7 ! Sam te dédie cette danse. Rendez-vous sur la piste.', '7 cherries out of 7! Sam dedicates this dance to you. See you on the dance floor.'] };
