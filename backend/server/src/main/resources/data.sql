-- 1. Création de 3 Adresses
INSERT INTO adresse_entity (rue, ville, latitude, longitude) VALUES ('12 Boulevard Gambetta', 'Grenoble', 45.188, 5.724);
INSERT INTO adresse_entity (rue, ville, latitude, longitude) VALUES ('5 Avenue du Vercors', 'Fontaine', 45.195, 5.680);
INSERT INTO adresse_entity (rue, ville, latitude, longitude) VALUES ('10 Chemin de la Dhuy', 'Meylan', 45.215, 5.770);

-- 2. Création de 3 Clients (Liés aux adresses 1, 2 et 3)
-- Attention : Vérifie dans ta base si la clé étrangère s'appelle adresse_id ou adresse_entity_id
INSERT INTO client_entity (nom, email, adresse_id) VALUES ('Alice', 'alice@miage.fr', 1);
INSERT INTO client_entity (nom, email, adresse_id) VALUES ('Bob', 'bob@miage.fr', 2);
INSERT INTO client_entity (nom, email, adresse_id) VALUES ('Charlie', 'charlie@miage.fr', 3);

-- 3. Création de 3 Commandes (Liées aux clients)
-- Attention : Vérifie dans ta base si la clé étrangère s'appelle client_id ou client_entity_id
INSERT INTO commande_entity (reference, montant, etat_commande, date_commande, client_id) VALUES ('CMD-001', 150.0, 'OUVERTE', CURRENT_TIMESTAMP, 1);
INSERT INTO commande_entity (reference, montant, etat_commande, date_commande, client_id) VALUES ('CMD-002', 80.5, 'OUVERTE', CURRENT_TIMESTAMP, 2);
INSERT INTO commande_entity (reference, montant, etat_commande, date_commande, client_id) VALUES ('CMD-003', 420.0, 'OUVERTE', CURRENT_TIMESTAMP, 3);