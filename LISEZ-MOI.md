# Mon intermittence : appli autonome

Appli web installable (Windows et Android) qui fonctionne sans connexion. Les prestas et les documents restent sur l'appareil. Ce dossier ne contient que le code : **ne mets jamais ta sauvegarde .zip dans ce dépôt**, il est public.

## Mettre en ligne sur GitHub Pages
1. Sur GitHub, crée un dépôt public, par exemple `mon-intermittence`.
2. « Add file » → « Upload files », puis glisse **tout le contenu** de ce dossier (pas le dossier lui-même). `index.html` doit être à la racine du dépôt. Valide avec « Commit changes ».
3. « Settings » → « Pages » → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`, « Save ».
4. Après une ou deux minutes, l'appli est à l'adresse `https://TON-NOM.github.io/mon-intermittence/`.

## Installer
- **Windows** (Chrome ou Edge) : ouvre l'adresse, puis Réglages → « Installer l'appli sur cet appareil », ou l'icône d'installation dans la barre d'adresse.
- **Android** (Chrome) : ouvre l'adresse, menu ⋮ → « Installer l'application ».

Ouvre l'appli une première fois avec du réseau. Ensuite elle s'ouvre sans.

## Reprendre ses données
1. Dans l'appli Claude : Réglages → « Sauvegarde complète » → « Tout exporter (.zip) ».
2. Dans l'appli autonome : « Importer ma sauvegarde ».
3. Pour le téléphone, utilise la synchronisation (ci-dessous), ou importe le même .zip.

## Synchroniser PC et téléphone
1. Sur https://console.firebase.google.com, crée un projet (formule gratuite Spark), puis une base **Firestore** (édition Standard, mode production, région en Europe).
2. Paramètres du projet → « Vos applications » → `</>` → copie le bloc `firebaseConfig`.
3. Dans l'appli, sur le PC : Réglages → Synchronisation → « Activer ». L'écran donne les règles à publier dans Firestore et la case où coller le bloc.
4. Scanne le QR code avec le téléphone.

Les données sont chiffrées sur l'appareil avant l'envoi et effacées de Firestore dès que l'autre appareil les a reçues. Le QR code contient la clé : ne le partage pas. L'appli se synchronise quand elle est ouverte, pas quand elle est fermée.

« Fusionner » garde la version la plus récente de chaque fiche ; on peut donc réimporter sans créer de doublons.

## Mettre à jour
Remplace les fichiers du dépôt par les nouveaux. Au lancement suivant, l'appli affiche « Nouvelle version prête ». Les données ne sont pas touchées.

## Bon à savoir
- Effacer « les données de navigation » pour ce site efface aussi les prestas : garde une sauvegarde.
- Une personne à qui tu prêtes le lien a sa propre appli, vide et séparée de la tienne.

## Fichiers
- `js/lecture.js` : lecture locale des PDF (cases Unédic, AEM en texte, relevés France Travail)
- `js/controle.js` : lecture des bulletins, modèles appris, comparaison avec les AEM
- `js/local.js` : stockage sur l'appareil et import
- `js/sync.js` : synchro chiffrée, facultative
- `js/appli.js` : l'appli
- `sw.js` : fonctionnement hors ligne
- `vendor/` : pdf.js (Apache 2.0) , JSZip (MIT) et qrcode-generator (MIT)
