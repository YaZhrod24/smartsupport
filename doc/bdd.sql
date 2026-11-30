CREATE DATABASE IF NOT EXISTS SmartSupport;
USE SmartSupport;

CREATE TABLE PRODUIT(
   id_produit INT,
   description VARCHAR(50),
   version VARCHAR(50),
   PRIMARY KEY(id_produit)
);

CREATE TABLE CLIENT(
   id_client INT,
   nom_entreprise VARCHAR(50),
   email VARCHAR(50),
   tel VARCHAR(50),
   PRIMARY KEY(id_client)
);

CREATE TABLE TECHNICIEN(
   id_technicien INT,
   nom VARCHAR(50),
   prenom VARCHAR(50),
   email VARCHAR(50),
   PRIMARY KEY(id_technicien)
);

CREATE TABLE CAT_DEMANDE(
   id_cat INT,
   libelle VARCHAR(50),
   PRIMARY KEY(id_cat)
);

CREATE TABLE TICKET(
   id_ticket INT,
   titre VARCHAR(50),
   description VARCHAR(50),
   statut VARCHAR(50),
   priorite VARCHAR(50),
   date_creation DATETIME,
   date_cloture DATETIME,
   id_cat INT NOT NULL,
   id_technicien INT NOT NULL,
   id_client INT NOT NULL,
   id_produit INT NOT NULL,
   PRIMARY KEY(id_ticket),
   FOREIGN KEY(id_cat) REFERENCES CAT_DEMANDE(id_cat),
   FOREIGN KEY(id_technicien) REFERENCES TECHNICIEN(id_technicien),
   FOREIGN KEY(id_client) REFERENCES CLIENT(id_client),
   FOREIGN KEY(id_produit) REFERENCES PRODUIT(id_produit)
);

CREATE TABLE MESSAGE(
   id_message INT,
   contenue VARCHAR(50),
   date_envoie DATETIME,
   id_ticket INT NOT NULL,
   id_technicien INT NOT NULL,
   id_client INT NOT NULL,
   PRIMARY KEY(id_message),
   FOREIGN KEY(id_ticket) REFERENCES TICKET(id_ticket),
   FOREIGN KEY(id_technicien) REFERENCES TECHNICIEN(id_technicien),
   FOREIGN KEY(id_client) REFERENCES CLIENT(id_client)
);
