package fr.uga.miage.l3.domain.models;


import fr.uga.miage.l3.enums.EtatCommande;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Commande {
    private Long id;
    private String reference;
    private LocalDateTime dateCommande;
    private Double montant;
    private EtatCommande etatCommande;
    private Client client;
}
